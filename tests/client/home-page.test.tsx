// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App";

function renderPage(path = "/") {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>,
    );
}

describe("HomePage", () => {
    afterEach(() => {
        cleanup();
    });

    it("introduces the map-first service and links to its main flows", () => {
        renderPage();

        expect(screen.getByRole("heading", { name: "Geolof" })).toBeTruthy();
        expect(screen.getByText("Peta barang hilang kampus.")).toBeTruthy();
        expect(
            screen.queryByRole("navigation", { name: "Navigasi utama" }),
        ).toBeNull();
        expect(
            screen.queryByRole("region", { name: "Peta interaktif" }),
        ).toBeNull();
        expect(
            screen
                .getByRole("link", { name: "Buka peta" })
                .getAttribute("href"),
        ).toBe("/map");
        expect(
            screen
                .getByRole("link", { name: "Laporkan barang hilang" })
                .getAttribute("href"),
        ).toBe("/new?type=LOST");
        expect(
            screen
                .getByRole("link", { name: "Lihat daftar laporan" })
                .getAttribute("href"),
        ).toBe("/reports");
        expect(
            screen.getByRole("heading", {
                name: "Dari titik lokasi ke pemiliknya.",
            }),
        ).toBeTruthy();
        expect(
            screen.getByRole("heading", {
                name: "Satu kampus, banyak titik.",
            }),
        ).toBeTruthy();
        expect(document.title).toBe("Geolof · Peta barang hilang kampus");
    });
    it("stays on the homepage when the root URL has query parameters", () => {
        renderPage("/?lng=110.3&lat=-7.9&report=example");
        expect(screen.getByRole("heading", { name: "Geolof" })).toBeTruthy();
    });
});
