// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { HomePage } from "../../src/pages/HomePage";

function renderPage() {
    return render(
        <MemoryRouter>
            <HomePage />
        </MemoryRouter>,
    );
}

describe("HomePage", () => {
    afterEach(() => {
        cleanup();
    });

    it("introduces Geolof and links to the report pages", () => {
        renderPage();

        expect(screen.getByRole("heading", { name: "Geolof" })).toBeTruthy();
        expect(
            screen.getByText("Geospatial Lost and Found Service"),
        ).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Lihat laporan" })
                .getAttribute("href"),
        ).toBe("/reports");
        expect(
            screen
                .getByRole("link", { name: "Buat laporan" })
                .getAttribute("href"),
        ).toBe("/new");
        expect(document.title).toBe(
            "Geolof · Geospatial Lost and Found Service",
        );
    });
});
