import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../core/app";
import { prisma } from "../../core/db";
import {
    createTestSession,
    testOrigin,
    withTestSession,
} from "./session-fixture";

let server: Server;
let baseUrl: string;
let session: Awaited<ReturnType<typeof createTestSession>> | undefined;

function listen(): Promise<string> {
    return new Promise((resolve) => {
        server = createApp({ publicOrigin: testOrigin }).listen(
            0,
            "127.0.0.1",
            () => {
                const { port } = server.address() as AddressInfo;

                resolve(`http://127.0.0.1:${port}/api/v1`);
            },
        );
    });
}

/* Response bodies are narrowed here to the shapes this suite asserts on. */
interface TestCategory {
    id: string;
    slug: string;
    name: string;
}

interface TestReport {
    id: string;
    reportType: "LOST" | "FOUND";
    status?: "ACTIVE" | "COMPLETED" | "RETRACTED";
    itemName: string;
    category: TestCategory;
    location: TestCategory;
    locationArea: string;
    locationDetail: string | null;
    latitude: number | null;
    longitude: number | null;
    imageUrl: string | null;
    createdAt: string;
    description?: string;
    publicContact?: { method: string; value: string };
    categoryOther?: string | null;
    retractionReason?: string | null;
}

interface TestPagination {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

interface TestErrorBody {
    error: { code: string; message: string };
}

/* A list response: a page of reports plus its pagination metadata. */
interface TestListBody {
    data: TestReport[];
    pagination: TestPagination;
}

/* A single-record response, as returned by the detail and create endpoints. */
interface TestDetailBody {
    data: TestReport;
}

interface TestReferenceBody {
    data: TestCategory[];
}

async function request<T>(
    path: string,
    options?: RequestInit,
): Promise<{ status: number; body: T }> {
    const response = await fetch(
        `${baseUrl}${path}`,
        session ? withTestSession(options, session) : options,
    );

    return { status: response.status, body: (await response.json()) as T };
}

/* Reports created by this suite; removed in teardown so a run leaves the
 * shared database as it found it. */
const createdReportIds: string[] = [];

beforeAll(async () => {
    baseUrl = await listen();
    session = await createTestSession();
});

afterAll(async () => {
    if (createdReportIds.length > 0) {
        await prisma.report.deleteMany({
            where: { id: { in: createdReportIds } },
        });
    }

    await new Promise<void>((resolve) => {
        server.close(() => resolve());
    });
    await session?.cleanup();
    await prisma.$disconnect();
});

describe("GET /reports", () => {
    it("returns seeded reports newest first with pagination metadata", async () => {
        const { status, body } = await request<TestListBody>(
            "/reports?limit=5&page=1",
        );

        expect(status).toBe(200);
        expect(body.data).toHaveLength(5);
        expect(body.pagination).toMatchObject({
            page: 1,
            limit: 5,
            totalItems: expect.any(Number),
            hasPreviousPage: false,
        });

        const createdAt = body.data.map(
            (report: TestReport) => report.createdAt,
        );
        const sorted = [...createdAt].sort().reverse();

        expect(createdAt).toEqual(sorted);
    });

    it("omits detail-only fields from list items", async () => {
        const { body } = await request<TestListBody>("/reports?limit=1");
        const [report] = body.data;

        expect(report).not.toHaveProperty("description");
        expect(report).not.toHaveProperty("publicContact");
        expect(report).not.toHaveProperty("categoryOther");
        expect(report).not.toHaveProperty("imagePublicId");
    });

    it("filters by report type", async () => {
        const { body } = await request<TestListBody>(
            "/reports?type=FOUND&limit=50",
        );

        expect(body.data.length).toBeGreaterThan(0);
        expect(
            body.data.every(
                (report: TestReport) => report.reportType === "FOUND",
            ),
        ).toBe(true);
    });

    it("filters by category slug", async () => {
        const { body } = await request<TestListBody>(
            "/reports?category=electronics&limit=50",
        );

        expect(body.data.length).toBeGreaterThan(0);
        expect(
            body.data.every(
                (report: TestReport) => report.category.slug === "electronics",
            ),
        ).toBe(true);
    });

    it("filters by a legacy location slug", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const { body: locations } =
            await request<TestReferenceBody>("/locations");
        const category = categories.data.find((item) => item.slug === "bottle");
        const location = locations.data.find(
            (item) => item.slug === "fasilkom-library",
        );

        if (!category || !location) {
            throw new Error(
                "Seed data is missing the expected reference rows.",
            );
        }

        const created = await request<TestDetailBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Botol di lokasi legacy",
                categoryId: category.id,
                description: "Laporan dengan baris lokasi lama.",
                locationId: location.id,
                contact: { method: "EMAIL", value: "lokasi@example.com" },
            }),
        });
        expect(created.status).toBe(201);
        createdReportIds.push(created.body.data.id);

        const { body } = await request<TestListBody>(
            `/reports?location=${location.slug}&limit=50`,
        );

        expect(
            body.data.some((report) => report.id === created.body.data.id),
        ).toBe(true);
        expect(
            body.data.every(
                (report) => report.location?.slug === location.slug,
            ),
        ).toBe(true);
    });

    it("searches item names case-insensitively", async () => {
        const { body } = await request<TestListBody>("/reports?q=TUMBLER");

        expect(body.data.length).toBeGreaterThan(0);
        expect(
            body.data.every((report: TestReport) =>
                report.itemName.toLowerCase().includes("tumbler"),
            ),
        ).toBe(true);
    });

    it("rejects an invalid type filter", async () => {
        const { status, body } = await request<TestErrorBody>(
            "/reports?type=MISSING",
        );

        expect(status).toBe(400);
        expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects page zero", async () => {
        const { status } = await request<TestErrorBody>("/reports?page=0");

        expect(status).toBe(400);
    });

    it("rejects retracted status as a public filter", async () => {
        const { status } = await request<TestErrorBody>(
            "/reports?status=RETRACTED",
        );
        expect(status).toBe(400);
    });
});

describe("GET /reports/:id", () => {
    it("returns a full report detail", async () => {
        const { body: list } = await request<TestListBody>("/reports?limit=1");
        const [first] = list.data;

        if (!first) {
            throw new Error("Expected at least one report in the list.");
        }

        const { id } = first;

        const { status, body } = await request<TestDetailBody>(
            `/reports/${id}`,
        );

        expect(status).toBe(200);
        expect(body.data.id).toBe(id);
        expect(body.data).toHaveProperty("description");
        expect(body.data).toHaveProperty("publicContact");
        expect(body.data).not.toHaveProperty("imagePublicId");
    });

    it("returns 404 for an unknown report", async () => {
        const { status, body } = await request<TestErrorBody>(
            "/reports/10000000-0000-4000-8000-0000000000ff",
        );

        expect(status).toBe(404);
        expect(body.error.code).toBe("REPORT_NOT_FOUND");
    });

    it("returns 400 for a malformed id", async () => {
        const { status } = await request<TestErrorBody>("/reports/not-a-uuid");

        expect(status).toBe(400);
    });
});

describe("report lifecycle", () => {
    it("lets the owner manage, complete, and retract without public reason leakage", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const category = categories.data.find((item) => item.slug === "bottle");
        if (!category) throw new Error("Missing test fixtures.");
        const created = await request<TestDetailBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Lifecycle item",
                categoryId: category.id,
                description: "A lifecycle test report for an item.",
                locationArea: "Test campus area",
                latitude: -6.36,
                longitude: 106.82,
                contact: { method: "EMAIL", value: "owner@example.com" },
            }),
        });
        expect(created.status).toBe(201);
        const id = created.body.data.id;
        createdReportIds.push(id);
        const manage = await request<TestDetailBody>(`/reports/${id}/manage`);
        expect(manage.status).toBe(200);
        expect(manage.body.data.status).toBe("ACTIVE");

        const edited = await request<TestDetailBody>(`/reports/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Edited lifecycle item",
                categoryId: category.id,
                categoryOther: null,
                description: "An edited lifecycle test report for an item.",
                locationArea: "Edited campus area",
                contact: { method: "EMAIL", value: "edited@example.com" },
            }),
        });
        expect(edited.status).toBe(200);
        expect(edited.body.data.itemName).toBe("Edited lifecycle item");
        expect(edited.body.data.latitude).toBe(-6.36);
        expect(edited.body.data.longitude).toBe(106.82);
        expect(edited.body.data.publicContact?.value).toBe(
            "edited@example.com",
        );

        const completed = await request<TestDetailBody>(
            `/reports/${id}/status`,
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "COMPLETED" }),
            },
        );
        expect(completed.status).toBe(200);
        expect(completed.body.data.status).toBe("COMPLETED");
        expect(
            (await request<TestListBody>("/reports?limit=50")).body.data.some(
                (r) => r.id === id,
            ),
        ).toBe(false);
        expect(
            (
                await request<TestListBody>(
                    "/reports?status=COMPLETED&limit=50",
                )
            ).body.data.some((r) => r.id === id),
        ).toBe(true);
        expect((await request<TestDetailBody>(`/reports/${id}`)).status).toBe(
            200,
        );

        const reason = "Barang sudah ditemukan sendiri.";
        const retracted = await request<TestDetailBody>(
            `/reports/${id}/status`,
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "RETRACTED", reason }),
            },
        );
        expect(retracted.status).toBe(200);
        expect(retracted.body.data.retractionReason).toBe(reason);
        expect((await request<TestDetailBody>(`/reports/${id}`)).status).toBe(
            404,
        );
        const publicList = await request<TestListBody>("/reports?limit=50");
        expect(JSON.stringify(publicList.body)).not.toContain(reason);
    });

    it("denies another owner and requires a reason to retract", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const category = categories.data.find((item) => item.slug === "bottle");
        if (!category) throw new Error("Missing test category.");
        const created = await request<TestDetailBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "FOUND",
                itemName: "Private owner test",
                categoryId: category.id,
                description: "An ownership test report with enough detail.",
                locationArea: "Test area",
                contact: { method: "EMAIL", value: "owner@example.com" },
            }),
        });
        const id = created.body.data.id;
        createdReportIds.push(id);
        const other = await createTestSession();
        const foreign = await fetch(`${baseUrl}/reports/${id}/manage`, {
            headers: { Cookie: other.cookie },
        });
        expect(foreign.status).toBe(404);
        await other.cleanup();
        const invalid = await request<TestErrorBody>(`/reports/${id}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "RETRACTED" }),
        });
        expect(invalid.status).toBe(400);
        expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    });
});

describe("POST /reports", () => {
    it("creates a report and returns 201", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const { body: locations } =
            await request<TestReferenceBody>("/locations");
        const category = categories.data.find((item) => item.slug === "bottle");
        const location = locations.data.find(
            (item) => item.slug === "fasilkom-library",
        );

        if (!category || !location) {
            throw new Error(
                "Seed data is missing the expected reference rows.",
            );
        }

        const { status, body } = await request<TestDetailBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Botol uji integrasi",
                categoryId: category.id,
                categoryOther: null,
                description: "Laporan yang dibuat oleh pengujian integrasi.",
                locationId: location.id,
                locationDetail: "Meja baca lantai 1",
                latitude: -6.3645,
                longitude: 106.8287,
                occurredAt: "2026-11-16T05:00:00.000Z",
                contact: { method: "EMAIL", value: "uji@example.com" },
            }),
        });

        expect(status).toBe(201);
        createdReportIds.push(body.data.id);
        expect(body.data.itemName).toBe("Botol uji integrasi");
        expect(body.data.latitude).toBe(-6.3645);
        expect(body.data.longitude).toBe(106.8287);
        expect(body.data.publicContact).toEqual({
            method: "EMAIL",
            value: "uji@example.com",
        });
        expect(body.data).not.toHaveProperty("imagePublicId");

        const mapped = await request<TestListBody>(
            "/reports?hasCoordinates=true&limit=50",
        );
        expect(
            mapped.body.data.some((report) => report.id === body.data.id),
        ).toBe(true);
    });

    it("requires latitude and longitude as a pair", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const { body: locations } =
            await request<TestReferenceBody>("/locations");
        const category = categories.data.find((item) => item.slug === "bottle");
        const location = locations.data.find(
            (item) => item.slug === "fasilkom-library",
        );

        if (!category || !location) {
            throw new Error(
                "Seed data is missing the expected reference rows.",
            );
        }

        const { status, body } = await request<TestErrorBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Koordinat tidak lengkap",
                categoryId: category.id,
                description: "Laporan yang hanya memiliki satu koordinat.",
                locationId: location.id,
                latitude: -6.36,
                contact: { method: "EMAIL", value: "uji@example.com" },
            }),
        });

        expect(status).toBe(400);
        expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("creates a report with a free-text area and sublocation", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const category = categories.data.find((item) => item.slug === "bottle");

        if (!category) {
            throw new Error("Seed data is missing the bottle category.");
        }

        const { status, body } = await request<TestDetailBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Botol area bebas",
                categoryId: category.id,
                description: "Laporan dengan area dan detail sublokasi.",
                locationArea: "Gedung A Fasilkom UI",
                locationDetail: "Kantin lantai 1, dekat lift",
                contact: { method: "EMAIL", value: "area@example.com" },
            }),
        });

        expect(status).toBe(201);
        createdReportIds.push(body.data.id);
        expect(body.data.locationArea).toBe("Gedung A Fasilkom UI");
        expect(body.data.locationDetail).toBe("Kantin lantai 1, dekat lift");

        const filtered = await request<TestListBody>(
            "/reports?area=Gedung%20A&limit=50",
        );
        expect(
            filtered.body.data.some((report) => report.id === body.data.id),
        ).toBe(true);
    });

    it("requires a location area when no legacy location is supplied", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const category = categories.data.find((item) => item.slug === "bottle");

        if (!category) {
            throw new Error("Seed data is missing the bottle category.");
        }

        const { status, body } = await request<TestErrorBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Tanpa area",
                categoryId: category.id,
                description: "Laporan tanpa area lokasi.",
                contact: { method: "EMAIL", value: "area@example.com" },
            }),
        });

        expect(status).toBe(400);
        expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("requires locationDetail when the location is other", async () => {
        const { body: categories } =
            await request<TestReferenceBody>("/categories");
        const { body: locations } =
            await request<TestReferenceBody>("/locations");
        const category = categories.data.find((item) => item.slug === "bottle");
        const otherLocation = locations.data.find(
            (item) => item.slug === "other",
        );

        if (!category || !otherLocation) {
            throw new Error(
                "Seed data is missing the expected reference rows.",
            );
        }

        const { status, body } = await request<TestErrorBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "FOUND",
                itemName: "Barang tanpa lokasi",
                categoryId: category.id,
                description: "Laporan tanpa detail lokasi kustom.",
                locationId: otherLocation.id,
                contact: { method: "PHONE", value: "+6281234567890" },
            }),
        });

        expect(status).toBe(400);
        expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("returns 404 when the category does not exist", async () => {
        const { body: locations } =
            await request<TestReferenceBody>("/locations");

        const { status, body } = await request<TestErrorBody>("/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reportType: "LOST",
                itemName: "Kategori hilang",
                categoryId: "00000000-0000-4000-8000-000000000000",
                description: "Kategori ini tidak ada di database.",
                locationId: locations.data[0]?.id ?? "",
                contact: { method: "EMAIL", value: "uji@example.com" },
            }),
        });

        expect(status).toBe(404);
        expect(body.error.code).toBe("CATEGORY_NOT_FOUND");
    });
});

describe("metadata endpoints", () => {
    it("lists categories with slugs", async () => {
        const { status, body } =
            await request<TestReferenceBody>("/categories");

        expect(status).toBe(200);
        expect(body.data.length).toBeGreaterThan(0);
        expect(body.data[0]).toHaveProperty("slug");
    });

    it("lists locations including other", async () => {
        const { status, body } = await request<TestReferenceBody>("/locations");

        expect(status).toBe(200);
        expect(
            body.data.some((item: TestCategory) => item.slug === "other"),
        ).toBe(true);
    });
});
