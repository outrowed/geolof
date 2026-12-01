// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useEffect } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import {
    campusBounds,
    campusPlaces,
    inCampusView,
} from "../../src/lib/campus-places";

const camera = vi.hoisted(() => ({ fitBounds: vi.fn(), jumpTo: vi.fn() }));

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

it("fits the campus by default and jumps to the library before returning to campus", () => {
    preview("/map");
    expect(
        JSON.parse(
            screen.getByTestId("campus-map").getAttribute("data-view") ?? "{}",
        ),
    ).toEqual({ longitude: 106.8285, latitude: -6.3645, zoom: 14.6 });
    fireEvent.change(
        screen.getByRole("combobox", { name: "Tempat di kampus" }),
        { target: { value: "library" } },
    );
    expect(camera.jumpTo).toHaveBeenCalledWith({
        center: [106.8297692, -6.3652396],
        zoom: 17.5,
    });
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke kampus" }));
    expect(camera.fitBounds).toHaveBeenCalledWith(campusBounds, {
        padding: 32,
        maxZoom: 16,
        duration: 0,
    });
});

it("opens a shared point without overriding it with the campus preset", () => {
    preview("/map?lng=110.3&lat=-7.9");
    expect(
        JSON.parse(
            screen.getByTestId("campus-map").getAttribute("data-view") ?? "{}",
        ),
    ).toEqual({ longitude: 110.3, latitude: -7.9, zoom: 17 });
    expect(camera.fitBounds).not.toHaveBeenCalled();
});

it("does not select a report location when navigating to a landmark", () => {
    preview("/new/pin");
    fireEvent.change(
        screen.getByRole("combobox", { name: "Tempat di kampus" }),
        { target: { value: "station" } },
    );
    expect(camera.jumpTo).toHaveBeenCalledWith(
        expect.objectContaining({ center: [106.8317103, -6.3597867] }),
    );
    const latitude = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Lintang",
    });
    expect(latitude.value).toBe("");
    fireEvent.change(latitude, { target: { value: "-7.9" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Bujur" }), {
        target: { value: "110.3" },
    });
    expect(screen.getByText(/di luar tampilan kampus/)).toBeTruthy();
});

it("places every sourced landmark inside the displayed campus area", () => {
    expect(campusPlaces).toHaveLength(5);
    expect(campusPlaces.every(inCampusView)).toBe(true);
    expect(inCampusView({ longitude: 106.845, latitude: -6.21 })).toBe(false);
});
