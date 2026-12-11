// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";

/* The retry control re-issues the request rather than changing state, so this
 * suite asserts the request count instead of the rendered status alone: a
 * button that silently does nothing would still leave the error message up. */
const fetchReports = vi.fn();

vi.mock("../../src/lib/api", async () => {
    const actual =
        await vi.importActual<typeof import("../../src/lib/api")>(
            "../../src/lib/api",
        );

    return {
        ...actual,
        fetchReports: (...args: unknown[]) => fetchReports(...args),
        fetchCategories: async () => [],
        fetchLocations: async () => [],
    };
});

const { ApiError } = await import("../../src/lib/api");
const { ReportListPage } = await import("../../src/pages/ReportListPage");

const emptyPage = {
    data: [],
    pagination: {
        page: 1,
        limit: 12,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
    },
};

function renderPage() {
    return render(
        <MemoryRouter>
            <ReportListPage />
        </MemoryRouter>,
    );
}

describe("ReportListPage", () => {
    beforeEach(() => {
        fetchReports.mockReset();
    });

    afterEach(() => {
        cleanup();
    });

    it("lists every report type and keeps the filters in the URL", async () => {
        fetchReports.mockResolvedValue(emptyPage);
        render(
            <MemoryRouter initialEntries={["/reports"]}>
                <App />
            </MemoryRouter>,
        );
        expect(
            await screen.findByRole("heading", { name: "Semua laporan" }),
        ).toBeTruthy();
        expect(screen.getByLabelText("Jenis laporan")).toBeTruthy();
        expect(screen.getByLabelText("Status")).toBeTruthy();
        const navbar = within(
            screen.getByRole("navigation", { name: "Navigasi utama" }),
        );
        expect(
            navbar
                .getByRole("link", { name: "Laporan" })
                .getAttribute("aria-current"),
        ).toBe("page");

        fireEvent.change(screen.getByLabelText("Jenis laporan"), {
            target: { value: "FOUND" },
        });
        await waitFor(() =>
            expect(fetchReports).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: "FOUND" }),
                expect.anything(),
            ),
        );

        fireEvent.change(screen.getByRole("searchbox"), {
            target: { value: "tas" },
        });
        await waitFor(() =>
            expect(fetchReports).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: "FOUND", q: "tas" }),
                expect.anything(),
            ),
        );

        fireEvent.click(screen.getByRole("button", { name: "Atur ulang" }));
        await waitFor(() =>
            expect(fetchReports).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: "", q: "" }),
                expect.anything(),
            ),
        );
    });

    it("starts from the filters in the URL", async () => {
        fetchReports.mockResolvedValue(emptyPage);
        render(
            <MemoryRouter initialEntries={["/reports?type=LOST&q=dompet"]}>
                <App />
            </MemoryRouter>,
        );
        expect(
            await screen.findByRole("heading", { name: "Semua laporan" }),
        ).toBeTruthy();
        expect(
            screen.getByLabelText<HTMLSelectElement>("Jenis laporan").value,
        ).toBe("LOST");
        expect(screen.getByRole("searchbox")).toHaveProperty("value", "dompet");
        await waitFor(() =>
            expect(fetchReports).toHaveBeenLastCalledWith(
                expect.objectContaining({ type: "LOST", q: "dompet" }),
                expect.anything(),
            ),
        );
    });

    it("re-issues the request when the failure is retried", async () => {
        fetchReports
            .mockRejectedValueOnce(
                new ApiError(
                    0,
                    "NETWORK_ERROR",
                    "Tidak dapat menghubungi server.",
                ),
            )
            .mockResolvedValueOnce(emptyPage);

        renderPage();

        const retry = await screen.findByRole("button", {
            name: "Coba lagi",
        });

        expect(fetchReports).toHaveBeenCalledTimes(1);

        retry.click();

        await waitFor(() => {
            expect(fetchReports).toHaveBeenCalledTimes(2);
        });

        // The second attempt succeeded, so the error screen is gone.
        await waitFor(() => {
            expect(screen.queryByText("Gagal memuat laporan")).toBeNull();
        });
    });

    it("keeps the error screen when the retry fails again", async () => {
        fetchReports.mockRejectedValue(
            new ApiError(0, "NETWORK_ERROR", "Tidak dapat menghubungi server."),
        );

        renderPage();

        const retry = await screen.findByRole("button", {
            name: "Coba lagi",
        });

        retry.click();

        await waitFor(() => {
            expect(fetchReports).toHaveBeenCalledTimes(2);
        });

        expect(screen.getByText("Gagal memuat laporan")).toBeTruthy();
    });
});
