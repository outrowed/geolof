// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";

const fetchAccount = vi.fn();

vi.mock("../../src/lib/api", async () => {
    const actual =
        await vi.importActual<typeof import("../../src/lib/api")>(
            "../../src/lib/api",
        );
    return {
        ...actual,
        fetchAccount: (...args: unknown[]) => fetchAccount(...args),
    };
});

beforeEach(() => {
    fetchAccount.mockReset();
});
afterEach(cleanup);

function renderPage(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>,
    );
}

describe("SSO account UI", () => {
    it("offers SSO UI sign-in without exposing a password form", async () => {
        fetchAccount.mockResolvedValue(null);
        renderPage("/account");
        expect(
            await screen.findByRole("heading", { name: "Akun Geolof" }),
        ).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Masuk dengan SSO UI" })
                .getAttribute("href"),
        ).toBe("/api/v1/auth/login?next=account");
        expect(screen.queryByLabelText(/password/i)).toBeNull();
    });

    it("shows the signed-in account and links logout through SSO UI", async () => {
        fetchAccount.mockResolvedValue({
            id: "user-1",
            displayName: "Alice Example",
        });
        renderPage("/account");
        expect(await screen.findByText(/Alice Example/)).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Keluar dari SSO UI" })
                .getAttribute("href"),
        ).toBe("/api/v1/auth/logout");
    });

    it("confirms the SSO logout on return", async () => {
        fetchAccount.mockResolvedValue(null);
        renderPage("/account?loggedout=1");
        expect(
            await screen.findByText(
                "Anda sudah keluar dari Geolof dan SSO UI.",
            ),
        ).toBeTruthy();
    });

    it("keeps the public report form behind SSO UI", async () => {
        fetchAccount.mockResolvedValue(null);
        renderPage("/new?type=LOST");
        expect(
            await screen.findByRole("heading", { name: "Buat laporan publik" }),
        ).toBeTruthy();
        expect(
            screen
                .getByRole("link", { name: "Masuk dengan SSO UI" })
                .getAttribute("href"),
        ).toBe("/api/v1/auth/login?next=report");
        expect(
            screen.queryByRole("button", { name: "Kirim laporan" }),
        ).toBeNull();
    });
});

it("preserves the map coordinates in the sign-in link", async () => {
    fetchAccount.mockResolvedValue(null);
    renderPage("/new?type=LOST&lng=106.8287&lat=-6.3645");
    expect(
        (
            await screen.findByRole("link", { name: "Masuk dengan SSO UI" })
        ).getAttribute("href"),
    ).toBe("/api/v1/auth/login?next=report&lng=106.828700&lat=-6.364500");
});
