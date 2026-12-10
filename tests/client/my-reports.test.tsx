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

function renderMyReports(signedIn: boolean) {
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
        const path = String(input);
        let payload: unknown = { data: [] };
        if (path.endsWith("/auth/me"))
            payload = {
                data: signedIn ? { id: "owner", displayName: "Pemilik" } : null,
            };
        if (path.endsWith("/reports/report-a"))
            return Response.json({}, { status: 404 });
        if (path.endsWith("/reports/report-a/manage"))
            return Response.json({
                data: {
                    id: "report-a",
                    reportType: "FOUND",
                    status: "RETRACTED",
                    itemName: "Botol saya",
                    category: { id: "bottle", name: "Botol", slug: "bottle" },
                    locationArea: "Fasilkom",
                    imageUrl: null,
                    createdAt: "2026-12-09T20:15:00Z",
                    retractionReason: "Fixture",
                },
            });
        if (path.includes("/account/reports?")) {
            payload = {
                data: [
                    {
                        id: "report-a",
                        reportType: "FOUND",
                        status: "RETRACTED",
                        itemName: "Botol saya",
                        category: {
                            id: "bottle",
                            name: "Botol",
                            slug: "bottle",
                        },
                        locationArea: "Fasilkom",
                        locationDetail: null,
                        imageUrl: null,
                        createdAt: "2026-12-09T20:15:00Z",
                    },
                ],
                pagination: {
                    page: 1,
                    limit: 12,
                    totalItems: 1,
                    totalPages: 1,
                    hasNextPage: false,
                    hasPreviousPage: false,
                },
            };
        }
        return Response.json(payload);
    });
    vi.stubGlobal("fetch", fetch);
    render(
        <MemoryRouter initialEntries={["/account/reports"]}>
            <App />
        </MemoryRouter>,
    );
    return fetch;
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("asks guests to sign in without requesting private reports", async () => {
    const fetch = renderMyReports(false);
    const signIn = await screen.findByRole("link", {
        name: "Masuk dengan SSO UI",
    });
    expect(signIn.getAttribute("href")).toBe(
        "/api/v1/auth/login?next=my-reports",
    );
    expect(
        fetch.mock.calls.every(
            ([url]) => !String(url).includes("/account/reports?"),
        ),
    ).toBe(true);
});

it("shows private report cards and sends the status filter to the owner endpoint", async () => {
    const fetch = renderMyReports(true);
    const card = await screen.findByRole("link", { name: /Botol saya/ });
    expect(card.getAttribute("href")).toBe("/report/report-a");
    expect(card.textContent).toContain("Ditarik");
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), {
        target: { value: "RETRACTED" },
    });
    await waitFor(() =>
        expect(
            fetch.mock.calls.some(
                ([url]) =>
                    String(url).includes("/account/reports?") &&
                    String(url).includes("status=RETRACTED"),
            ),
        ).toBe(true),
    );
});

it("returns owner-only report details to My Reports rather than the public directory", async () => {
    renderMyReports(true);
    fireEvent.click(await screen.findByRole("link", { name: /Botol saya/ }));
    await screen.findByRole("heading", { name: "Botol saya" });
    const back = screen.getByRole("link", { name: /Kembali ke laporan saya/ });
    expect(back.getAttribute("href")).toBe("/account/reports");
    fireEvent.click(back);
    expect(
        await screen.findByRole("heading", { name: "Laporan saya" }),
    ).toBeTruthy();
});
