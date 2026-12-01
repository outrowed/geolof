// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { App } from "../../src/App";

afterEach(cleanup);

it("renders the live CSS Modules catalog and exercises its real controls", async () => {
    render(
        <MemoryRouter initialEntries={["/design"]}>
            <App />
        </MemoryRouter>,
    );
    expect(
        await screen.findByRole("heading", { name: "Geolof Design System" }),
    ).toBeTruthy();
    expect(
        screen.getByRole("navigation", { name: "Navigasi utama" }),
    ).toBeTruthy();

    const category = screen.getByRole("combobox", { name: "Kategori" });
    expect(category.getAttribute("aria-invalid")).toBe("true");
    expect(
        document.getElementById(category.getAttribute("aria-describedby") ?? "")
            ?.textContent,
    ).toBe("Pilih kategori barang.");

    const found = screen.getByRole<HTMLInputElement>("radio", {
        name: /Saya menemukan barang/,
    });
    fireEvent.click(found);
    expect(found.checked).toBe(true);

    fireEvent.click(
        screen.getByRole("button", { name: "Tampilkan notifikasi" }),
    );
    expect(screen.getByRole("status").textContent).toBe(
        "Contoh notifikasi Geolof.",
    );
});
