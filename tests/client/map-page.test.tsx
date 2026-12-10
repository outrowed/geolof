// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react";
import type { CSSProperties, ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { placeOverlay } from "../../src/components/MapOverlay";
import { mapLink } from "../../src/lib/map-links";

const report = {
    id: "report-1",
    reportType: "LOST",
    itemName: "Dompet ungu",
    category: { id: "bag", slug: "bag", name: "Tas" },
    location: { id: "library", slug: "library", name: "Perpustakaan" },
    locationArea: "Perpustakaan",
    locationDetail: "Meja baca lantai 2",
    latitude: -6.3645,
    longitude: 106.8287,
    imageUrl: null,
    createdAt: "2026-12-10T03:00:00.000Z",
};

const emptyPage = {
    data: [] as Array<typeof report>,
    pagination: {
        page: 1,
        limit: 50,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
    },
};

const reportPage = {
    data: [report],
    pagination: {
        page: 1,
        limit: 50,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
    },
};

type MapPageResponse = {
    data: Array<typeof report>;
    pagination: typeof emptyPage.pagination;
};

function stubMapApi(page: MapPageResponse = emptyPage) {
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes("/reports?")) {
                return new Response(JSON.stringify(page), {
                    status: 200,
                    headers: { "Content-Type": "application/json" },
                });
            }
            return new Response(JSON.stringify({ data: null }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }),
    );
}

vi.mock("react-map-gl/maplibre", () => ({
    Map: ({
        children,
        mapStyle,
        onContextMenu,
    }: {
        children: ReactNode;
        mapStyle: string;
        onContextMenu?: (event: object) => void;
    }) => (
        <div data-testid="map-renderer" data-style={mapStyle}>
            <button
                type="button"
                onContextMenu={(originalEvent) =>
                    onContextMenu?.({
                        originalEvent,
                        lngLat: {
                            wrap: () => ({ lng: 106.8287 }),
                            lat: -6.3645,
                        },
                        point: { x: 100, y: 100 },
                    })
                }
            >
                Permukaan peta uji
            </button>
            {children}
        </div>
    ),
    Marker: ({
        children,
        longitude,
        latitude,
        style,
    }: {
        children?: ReactNode;
        longitude: number;
        latitude: number;
        style?: CSSProperties;
    }) => (
        <div
            data-testid="map-marker"
            data-lng={longitude}
            data-lat={latitude}
            style={style}
        >
            {children}
        </div>
    ),
    NavigationControl: () => null,
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function renderPath(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>,
    );
}

it("loads API reports on the map and links a selected report to its detail", async () => {
    stubMapApi(reportPage);
    renderPath("/map");

    expect(
        (await screen.findByTestId("map-renderer")).getAttribute("data-style"),
    ).toBe("https://tiles.openfreemap.org/styles/liberty");
    expect(
        screen
            .getByRole("link", { name: /OpenStreetMap contributors/ })
            .getAttribute("href"),
    ).toBe("https://www.openstreetmap.org/copyright");
    expect(screen.getByRole("link", { name: "OpenFreeMap" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /OpenMapTiles/ })).toBeTruthy();
    const navbar = within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
    );
    expect(
        navbar.getByRole("link", { name: "Peta" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(
        screen
            .getByRole("link", { name: /Laporkan barang hilang/ })
            .getAttribute("href"),
    ).toBe("/new");

    const pin = await screen.findByRole("button", { name: "Pin: Dompet ungu" });
    expect(pin).toBeTruthy();
    fireEvent.click(pin);
    expect(
        screen.getByText(/10 Des 2026.*10[.:]00 WIB/).getAttribute("datetime"),
    ).toBe(report.createdAt);
    expect(
        await screen.findByRole("heading", { name: "Dompet ungu" }),
    ).toBeTruthy();
    expect(
        screen
            .getByRole("link", { name: "Lihat laporan" })
            .getAttribute("href"),
    ).toBe("/report/report-1");
    expect(
        screen
            .getByRole("link", { name: "Buka di OpenStreetMap" })
            .getAttribute("href"),
    ).toContain("?mlat=-6.364500&mlon=106.828700");
    expect(
        screen.getByLabelText<HTMLInputElement>(
            "Tautan lokasi (bukan isi laporan)",
        ).value,
    ).not.toMatch(/report=|Dompet/);
});

it("opens a coordinate-only link without an API report", async () => {
    stubMapApi();
    renderPath(mapLink({ longitude: 106.831, latitude: -6.36 }));
    expect(
        await screen.findByRole("heading", { name: "Lokasi dari tautan" }),
    ).toBeTruthy();
    expect(
        (await screen.findByTestId("map-marker")).getAttribute("data-lat"),
    ).toBe("-6.36");
});

it("shows a retry state when the map report request fails", async () => {
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
            throw new Error("network");
        }),
    );
    renderPath("/map");
    expect(await screen.findByRole("alert")).toHaveProperty(
        "textContent",
        "Periksa koneksi lalu coba lagi.",
    );
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
});

it("uses a category icon and the same fallback for unknown and other categories", async () => {
    stubMapApi({
        ...reportPage,
        data: [
            report,
            {
                ...report,
                id: "report-other",
                itemName: "Lainnya",
                category: { ...report.category, slug: "other" },
            },
            {
                ...report,
                id: "report-unknown",
                itemName: "Tidak dikenal",
                category: { ...report.category, slug: "new-category" },
            },
        ],
    });
    renderPath("/map");
    async function path(name: string) {
        const pin = await screen.findByRole("button", { name: `Pin: ${name}` });
        return pin.querySelector("svg path")?.getAttribute("d");
    }
    const fallback = await path("Lainnya");
    expect(fallback).toBeTruthy();
    expect(await path("Tidak dikenal")).toBe(fallback);
    expect(await path("Dompet ungu")).not.toBe(fallback);
});

it("offers a prefilled lost report where the visitor right-clicks", async () => {
    stubMapApi();
    renderPath("/map");
    fireEvent.contextMenu(
        await screen.findByRole("button", { name: "Permukaan peta uji" }),
    );
    expect(
        screen.queryByRole("button", { name: "Lapor di tengah peta" }),
    ).toBeNull();
    expect(screen.getByText(/Klik kanan.*Shift\+F10/)).toBeTruthy();
    expect(screen.getByTestId("map-marker").getAttribute("data-lng")).toBe(
        "106.8287",
    );
    expect(screen.getByTestId("map-marker").getAttribute("data-lat")).toBe(
        "-6.3645",
    );
    const panel = screen.getByRole("dialog", { name: "Aksi peta" });
    expect(
        within(panel).getByRole("heading", { name: "Titik dipilih" }),
    ).toBeTruthy();
    expect(
        within(panel)
            .getByRole("link", { name: "Laporkan barang hilang di sini" })
            .getAttribute("href"),
    ).toBe("/new?type=LOST&lng=106.828700&lat=-6.364500");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Aksi peta" })).toBeNull();
    expect(screen.queryByTestId("map-marker")).toBeNull();
});

it("dismisses a report popup on outside click or Escape and returns keyboard focus", async () => {
    stubMapApi(reportPage);
    renderPath("/map");
    const marker = await screen.findByRole("button", {
        name: "Pin: Dompet ungu",
    });
    fireEvent.click(marker);
    const getPopup = () =>
        screen.queryByRole("dialog", { name: "Dompet ungu" });
    expect(getPopup()).toBeTruthy();
    fireEvent.pointerDown(
        screen.getByRole("heading", { name: "Peta barang hilang" }),
    );
    expect(getPopup()).toBeNull();
    fireEvent.click(marker);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(getPopup()).toBeNull();
    expect(document.activeElement).toBe(marker);
});

it("keeps popup panels inside narrow map edges", () => {
    const panel = { width: 280, height: 150 };
    const bounds = { width: 320, height: 480 };
    expect(placeOverlay({ x: 2, y: 2 }, panel, bounds)).toEqual({
        left: 12,
        top: 12,
    });
    expect(placeOverlay({ x: 319, y: 477 }, panel, bounds)).toEqual({
        left: 28,
        top: 317,
    });
});

it("keeps a report clickable when a shared coordinate overlaps its pin", async () => {
    stubMapApi(reportPage);
    renderPath(mapLink(report));
    const pin = await screen.findByRole("button", { name: "Pin: Dompet ungu" });
    const reference = document.querySelector('[data-map-point="reference"]');
    expect(reference?.parentElement?.style.pointerEvents).toBe("none");
    fireEvent.click(pin);
    expect(screen.getByRole("dialog", { name: "Dompet ungu" })).toBeTruthy();
});
