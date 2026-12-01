// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import {
    mapLink,
    readPinnedReports,
    savePinnedReport,
} from "../../src/lib/pinned-reports";

vi.mock("react-map-gl/maplibre", () => ({
    Map: ({
        children,
        mapStyle,
        onClick,
    }: {
        children: ReactNode;
        mapStyle: string;
        onClick?: (event: object) => void;
    }) => (
        <div data-testid="map-renderer" data-style={mapStyle}>
            {onClick ? (
                <button
                    type="button"
                    onClick={() =>
                        onClick({
                            lngLat: {
                                wrap: () => ({ lng: 106.8287 }),
                                lat: -6.3645,
                            },
                        })
                    }
                >
                    Pilih titik uji
                </button>
            ) : null}
            {children}
        </div>
    ),
    Marker: ({
        children,
        longitude,
        latitude,
    }: {
        children?: ReactNode;
        longitude: number;
        latitude: number;
    }) => (
        <div data-testid="map-marker" data-lng={longitude} data-lat={latitude}>
            {children}
        </div>
    ),
    NavigationControl: () => null,
}));

afterEach(() => {
    cleanup();
    localStorage.clear();
});

function renderPath(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>,
    );
}

it("loads Liberty through the MapLibre renderer and displays linked credits", async () => {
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
    const navbar = within(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
    );
    expect(
        navbar.getByRole("link", { name: "Geolof" }).getAttribute("href"),
    ).toBe("/");
    expect(navbar.getByRole("link", { name: "Peta" })).toHaveProperty(
        "pathname",
        "/map",
    );
    expect(
        navbar.getByRole("link", { name: "Peta" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getByRole("link", { name: /OpenMapTiles/ })).toBeTruthy();
    expect(
        screen
            .getByRole("link", { name: /Laporkan barang hilang/ })
            .getAttribute("href"),
    ).toBe("/new/pin");
});

it("saves a picked point in the browser and reopens it directly on the map", async () => {
    renderPath("/new/pin");
    const submit = screen.getByRole("button", {
        name: "Simpan pin di browser",
    });
    fireEvent.click(submit);
    expect(screen.getByText("Isi nama barang.")).toBeTruthy();
    expect(readPinnedReports()).toEqual([]);
    fireEvent.change(screen.getByRole("textbox", { name: "Nama barang" }), {
        target: { value: "Dompet ungu" },
    });
    fireEvent.click(
        await screen.findByRole("button", { name: "Pilih titik uji" }),
    );
    expect(
        screen.getByRole<HTMLInputElement>("textbox", { name: "Lintang" })
            .value,
    ).toBe("-6.364500");
    fireEvent.click(submit);
    expect(
        await screen.findByRole("heading", { name: "Dompet ungu" }),
    ).toBeTruthy();
    expect(readPinnedReports()).toMatchObject([
        { title: "Dompet ungu", longitude: 106.8287, latitude: -6.3645 },
    ]);
    expect(
        await screen.findByRole("button", { name: "Pin: Dompet ungu" }),
    ).toBeTruthy();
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

it("opens a coordinate-only link without a locally stored report", async () => {
    renderPath(
        `${mapLink({ longitude: 106.831, latitude: -6.36 })}&report=unknown`,
    );
    expect(
        await screen.findByRole("heading", { name: "Lokasi dari tautan" }),
    ).toBeTruthy();
    expect(
        (await screen.findByTestId("map-marker")).getAttribute("data-lat"),
    ).toBe("-6.36");
});

it("shows error feedback rather than navigating when storage is blocked", async () => {
    renderPath("/new/pin");
    expect(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
    ).toBeTruthy();
    const write = vi
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(() => {
            throw new DOMException("Blocked", "SecurityError");
        });
    try {
        fireEvent.change(screen.getByRole("textbox", { name: "Nama barang" }), {
            target: { value: "Pulpen" },
        });
        fireEvent.click(
            await screen.findByRole("button", { name: "Pilih titik uji" }),
        );
        fireEvent.click(
            screen.getByRole("button", { name: "Simpan pin di browser" }),
        );
        expect(await screen.findByRole("alert")).toHaveProperty(
            "textContent",
            "Tidak dapat menyimpan laporan. Periksa izin penyimpanan browser.",
        );
    } finally {
        write.mockRestore();
    }
});

it("ignores corrupt local records and retains valid pins across reloads", async () => {
    localStorage.setItem("geolof.pinned-reports.v1", "{");
    expect(readPinnedReports()).toEqual([]);
    const entry = savePinnedReport({
        title: "Pulpen",
        description: "",
        longitude: 106.831,
        latitude: -6.36,
    });
    localStorage.setItem(
        "geolof.pinned-reports.v1",
        JSON.stringify([{ ...entry, longitude: 200 }, entry]),
    );
    expect(readPinnedReports()).toEqual([entry]);
    renderPath("/map");
    await waitFor(() =>
        expect(
            screen.getAllByRole("button", { name: "Pin: Pulpen" }),
        ).toHaveLength(1),
    );
});
