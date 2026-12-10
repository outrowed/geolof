// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useEffect } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import { campusPlaces, inCampusView } from "../../src/lib/campus-places";

const camera = vi.hoisted(() => ({
    jumpTo: vi.fn(),
    getCanvas: () => document.querySelector<HTMLCanvasElement>("canvas"),
    getContainer: () => ({ clientWidth: 800, clientHeight: 600 }),
    unproject: vi.fn(() => ({ wrap: () => ({ lng: 106.83, lat: -6.36 }) })),
}));
vi.mock("../../src/lib/api", async (load) => ({
    ...(await load<typeof import("../../src/lib/api")>()),
    fetchMapReports: async () => [],
}));

vi.mock("../../src/components/GeoMap", () => ({
    GeoMap: ({
        children,
        initialView,
        onReady,
    }: {
        children: ReactNode;
        initialView: object;
        onReady?: (map: unknown) => void;
    }) => {
        useEffect(() => onReady?.(camera), [onReady]);
        return (
            <div
                data-testid="campus-map"
                data-view={JSON.stringify(initialView)}
            >
                <canvas tabIndex={0} />
                {children}
            </div>
        );
    },
}));
vi.mock("react-map-gl/maplibre", () => ({ Marker: () => null }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

function preview(url: string) {
    return render(
        <MemoryRouter initialEntries={[url]}>
            <App />
        </MemoryRouter>,
    );
}

it("resets the camera to the same campus view used on first load", () => {
    preview("/map");
    expect(
        JSON.parse(
            screen.getByTestId("campus-map").getAttribute("data-view") ?? "{}",
        ),
    ).toEqual({ longitude: 106.8285, latitude: -6.3645, zoom: 14.6 });
    expect(
        screen.queryByRole("combobox", { name: "Tempat di kampus" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke kampus" }));
    expect(camera.jumpTo).toHaveBeenCalledWith({
        center: [106.8285, -6.3645],
        zoom: 14.6,
        bearing: 0,
        pitch: 0,
    });
});

it("opens a shared point without overriding it with the campus preset", () => {
    preview("/map?lng=110.3&lat=-7.9");
    expect(
        JSON.parse(
            screen.getByTestId("campus-map").getAttribute("data-view") ?? "{}",
        ),
    ).toEqual({ longitude: 110.3, latitude: -7.9, zoom: 17 });
    expect(camera.jumpTo).not.toHaveBeenCalled();
});

it("places every sourced landmark inside the displayed campus area", () => {
    expect(campusPlaces).toHaveLength(5);
    expect(campusPlaces.every(inCampusView)).toBe(true);
    expect(inCampusView({ longitude: 106.845, latitude: -6.21 })).toBe(false);
});

it("opens the context menu with Shift+F10 without moving the camera", async () => {
    preview("/map");
    const canvas = camera.getCanvas();
    if (!canvas) throw new Error("Map canvas is missing");
    canvas.focus();
    fireEvent.keyDown(canvas, { key: "F10", shiftKey: true });
    expect(camera.unproject).toHaveBeenCalledWith([400, 300]);
    expect(camera.jumpTo).not.toHaveBeenCalled();
    expect(
        await screen.findByRole("dialog", { name: "Aksi peta" }),
    ).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(canvas);
});
