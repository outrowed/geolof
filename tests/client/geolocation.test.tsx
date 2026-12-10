// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";

vi.mock("../../src/components/GeoMap", () => ({ GeoMap: () => null }));

const category = { id: "bag", slug: "bag", name: "Tas" };

function stubFormApi() {
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith("/auth/me"))
                return Response.json({ data: { id: "owner" } });
            if (url.endsWith("/categories"))
                return Response.json({ data: [category] });
            return Response.json({ data: [] });
        }),
    );
}

function setGeolocation(value: unknown) {
    Object.defineProperty(navigator, "geolocation", {
        value,
        configurable: true,
    });
}

function renderForm() {
    render(
        <MemoryRouter initialEntries={["/new?type=LOST"]}>
            <App />
        </MemoryRouter>,
    );
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete (navigator as { geolocation?: unknown }).geolocation;
});

it("prefills the pin from the browser position", async () => {
    stubFormApi();
    setGeolocation({
        getCurrentPosition: (ok: PositionCallback) =>
            ok({
                coords: {
                    longitude: 106.827389,
                    latitude: -6.370592,
                    accuracy: 18,
                } as GeolocationCoordinates,
            } as GeolocationPosition),
    });
    renderForm();
    fireEvent.click(
        await screen.findByRole("button", { name: "Gunakan lokasi saya" }),
    );
    await waitFor(() =>
        expect(screen.getByLabelText(/Lintang/)).toHaveProperty(
            "value",
            "-6.370592",
        ),
    );
    expect(screen.getByLabelText(/Bujur/)).toHaveProperty(
        "value",
        "106.827389",
    );
    expect(await screen.findByRole("status")).toHaveProperty(
        "textContent",
        expect.stringContaining("±18 m"),
    );
});

it("explains a denied permission instead of failing silently", async () => {
    stubFormApi();
    setGeolocation({
        getCurrentPosition: (
            _ok: PositionCallback,
            fail: PositionErrorCallback,
        ) =>
            fail({
                code: 1,
                PERMISSION_DENIED: 1,
                POSITION_UNAVAILABLE: 2,
                TIMEOUT: 3,
            } as GeolocationPositionError),
    });
    renderForm();
    fireEvent.click(
        await screen.findByRole("button", { name: "Gunakan lokasi saya" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
        "Izin lokasi ditolak",
    );
    expect(screen.getByLabelText(/Lintang/)).toHaveProperty("value", "");
});

it("handles browsers without a geolocation API", async () => {
    stubFormApi();
    setGeolocation(undefined);
    renderForm();
    fireEvent.click(
        await screen.findByRole("button", { name: "Gunakan lokasi saya" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
        "tidak mendukung geolokasi",
    );
});
