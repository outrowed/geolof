// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../src/App";

vi.mock("../../src/components/GeoMap", () => ({ GeoMap: () => null }));

const category = { id: "bag", slug: "bag", name: "Tas" };
const report = {
    id: "report-1",
    status: "ACTIVE",
    reportType: "LOST",
    itemName: "Tas biru",
    category,
    categoryOther: null,
    description: "Tas biru tertinggal di kampus.",
    locationArea: "Fasilkom",
    latitude: null,
    longitude: null,
    imageUrl: null,
    createdAt: "2026-12-10T08:00:00Z",
    publicContact: { method: "EMAIL", value: "fixture@example.invalid" },
};

function renderEditor() {
    render(
        <StrictMode>
            <MemoryRouter initialEntries={["/new?edit=report-1"]}>
                <App />
            </MemoryRouter>
        </StrictMode>,
    );
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("ignores a cancelled Strict Mode request and prefills the loaded category", async () => {
    let cancelled = false;
    vi.stubGlobal(
        "fetch",
        vi.fn((url: string, options?: RequestInit) => {
            if (url.endsWith("/categories")) {
                if (cancelled)
                    return Promise.resolve(Response.json({ data: [category] }));
                return new Promise<Response>((_, reject) =>
                    options?.signal?.addEventListener(
                        "abort",
                        () => {
                            cancelled = true;
                            reject(new DOMException("Aborted", "AbortError"));
                        },
                        { once: true },
                    ),
                );
            }
            if (url.endsWith("/manage"))
                return Promise.resolve(Response.json({ data: report }));
            return Promise.resolve(Response.json({ data: { id: "owner" } }));
        }),
    );
    renderEditor();
    await waitFor(() =>
        expect(
            screen.getByRole("combobox", { name: /Kategori/ }),
        ).toHaveProperty("value", "bag"),
    );
    expect(cancelled).toBe(true);
    expect(screen.getByRole("textbox", { name: /Nama barang/ })).toHaveProperty(
        "value",
        "Tas biru",
    );
    expect(screen.queryByText(/Gagal memuat pilihan kategori/)).toBeNull();
});

it("offers an in-place retry for a genuine category failure", async () => {
    let ready = false;
    vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
            if (url.endsWith("/categories"))
                return ready
                    ? Response.json({ data: [category] })
                    : Response.json({}, { status: 503 });
            if (url.endsWith("/manage")) return Response.json({ data: report });
            return Response.json({ data: { id: "owner" } });
        }),
    );
    renderEditor();
    await screen.findByText(/Gagal memuat pilihan kategori/);
    expect(
        screen.getByRole("button", { name: "Simpan perubahan" }),
    ).toHaveProperty("disabled", true);
    ready = true;
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() =>
        expect(
            screen.getByRole("combobox", { name: /Kategori/ }),
        ).toHaveProperty("value", "bag"),
    );
    expect(
        screen.getByRole("button", { name: "Simpan perubahan" }),
    ).toHaveProperty("disabled", false);
});
