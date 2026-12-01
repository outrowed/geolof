// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { App } from "../../src/App";

function preview() {
    render(
        <MemoryRouter>
            <App />
        </MemoryRouter>,
    );
    const canvas = screen.getByRole("region", { name: "Peta interaktif" });
    Object.defineProperties(canvas, {
        clientWidth: { value: 390 },
        clientHeight: { value: 844 },
    });
    const plane = screen.getByRole("img", {
        name: /Ilustrasi skematis peta kampus/,
    }).parentElement;
    if (!plane) throw new Error("Map image plane was not rendered");
    const zoomIn = screen.getByRole("button", { name: "Perbesar peta" });
    const reset = screen.getByRole("button", { name: "Reset peta" });
    fireEvent.click(reset);
    return { canvas, plane, zoomIn, reset };
}

afterEach(cleanup);

it("shows the campus map, category filters, and report navigation", () => {
    preview();
    expect(
        screen
            .getByRole("img", { name: /Ilustrasi skematis peta kampus/ })
            .getAttribute("src"),
    ).toBe("/campus-placeholder.svg");
    expect(
        screen.getByRole("link", { name: "Peta" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(
        screen.getByRole("link", { name: "Laporan" }).getAttribute("href"),
    ).toBe("/reports");
    const pin = screen.getByRole("button", { name: /Charger laptop ASUS/ });
    fireEvent.click(pin);
    expect(
        screen.getByRole("heading", { name: "Charger laptop ASUS" }),
    ).toBeTruthy();
    expect(
        screen
            .getByRole("link", { name: "Lihat laporan" })
            .getAttribute("href"),
    ).toBe("/report/10000000-0000-4000-8000-000000000001");
    fireEvent.click(screen.getByRole("button", { name: "Tutup detail" }));
    expect(document.activeElement).toBe(pin);
    fireEvent.click(screen.getByRole("button", { name: "Ditemukan" }));
    expect(
        screen.queryByRole("button", { name: /Charger laptop ASUS/ }),
    ).toBeNull();
    expect(
        screen.getByRole("button", { name: /Kunci motor Honda/ }),
    ).toBeTruthy();
});

it("pans after zooming and returns to its initial view on reset", () => {
    const { canvas, plane, zoomIn, reset } = preview();
    const initial = plane.style.transform;
    fireEvent.click(zoomIn);
    const zoomed = plane.style.transform;
    expect(zoomed).not.toBe(initial);
    fireEvent.keyDown(zoomIn, { key: "ArrowRight" });
    const afterKey = plane.style.transform;
    expect(afterKey).not.toBe(zoomed);
    fireEvent.pointerDown(canvas, {
        pointerId: 1,
        button: 0,
        clientX: 190,
        clientY: 400,
    });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 230, clientY: 420 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    expect(plane.style.transform).not.toBe(afterKey);
    fireEvent.click(reset);
    expect(plane.style.transform).toBe(initial);
});

it("zooms with the wheel and a two-finger pinch, then continues with one finger", () => {
    const { canvas, plane, reset } = preview();
    const initial = plane.style.transform;
    expect(
        fireEvent.wheel(canvas, { deltaY: -100, clientX: 195, clientY: 420 }),
    ).toBe(false);
    expect(plane.style.transform).not.toBe(initial);
    fireEvent.click(reset);
    fireEvent.pointerDown(canvas, {
        pointerId: 1,
        button: 0,
        pointerType: "touch",
        clientX: 145,
        clientY: 400,
    });
    fireEvent.pointerDown(canvas, {
        pointerId: 2,
        button: 0,
        pointerType: "touch",
        clientX: 245,
        clientY: 400,
    });
    fireEvent.pointerMove(canvas, {
        pointerId: 2,
        pointerType: "touch",
        clientX: 300,
        clientY: 445,
    });
    const pinched = plane.style.transform;
    expect(pinched).not.toBe(initial);
    fireEvent.pointerUp(canvas, { pointerId: 2 });
    fireEvent.pointerMove(canvas, {
        pointerId: 1,
        pointerType: "touch",
        clientX: 135,
        clientY: 420,
    });
    expect(plane.style.transform).not.toBe(pinched);
    fireEvent.pointerCancel(canvas, { pointerId: 1 });
    const cancelled = plane.style.transform;
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(plane.style.transform).toBe(cancelled);
});
