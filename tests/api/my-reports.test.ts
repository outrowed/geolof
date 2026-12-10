import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../../core/app";
import { prisma } from "../../core/db";
import {
    createTestSession,
    testOrigin,
    withTestSession,
} from "./session-fixture";

let app: Server;
let endpoint: string;
let owner: Awaited<ReturnType<typeof createTestSession>>;
let outsider: Awaited<ReturnType<typeof createTestSession>>;
const ids: string[] = [];

beforeAll(async () => {
    owner = await createTestSession();
    outsider = await createTestSession();
    app = await new Promise<Server>((resolve) => {
        const server = createApp({ publicOrigin: testOrigin }).listen(
            0,
            "127.0.0.1",
            () => resolve(server),
        );
    });
    endpoint = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api/v1`;
});

afterAll(async () => {
    if (ids.length)
        await prisma.report.deleteMany({ where: { id: { in: ids } } });
    if (owner) await owner.cleanup();
    if (outsider) await outsider.cleanup();
    if (app) await new Promise<void>((resolve) => app.close(() => resolve()));
    await prisma.$disconnect();
});

it("requires SSO and scopes every page and status filter to the current owner", async () => {
    const path = `${endpoint}/account/reports`;
    expect((await fetch(path)).status).toBe(401);

    const category = await prisma.category.findUniqueOrThrow({
        where: { slug: "bottle" },
    });
    async function publish(session: typeof owner, itemName: string) {
        const response = await fetch(
            `${endpoint}/reports`,
            withTestSession(
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        reportType: "FOUND",
                        itemName,
                        categoryId: category.id,
                        description: "Tertinggal di dalam gedung kampus.",
                        locationArea: "Fasilkom",
                        contact: {
                            method: "EMAIL",
                            value: "fixture@example.invalid",
                        },
                    }),
                },
                session,
            ),
        );
        expect(response.status).toBe(201);
        const { data } = (await response.json()) as { data: { id: string } };
        ids.push(data.id);
        return data.id;
    }

    const active = await publish(owner, "Botol Aktif");
    const retracted = await publish(owner, "Botol Ditarik");
    const other = await publish(outsider, "Botol Orang Lain");
    const patch = await fetch(
        `${endpoint}/reports/${retracted}/status`,
        withTestSession(
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "RETRACTED",
                    reason: "Alasan pribadi",
                }),
            },
            owner,
        ),
    );
    expect(patch.status).toBe(200);

    const response = await fetch(
        `${path}?limit=1`,
        withTestSession(undefined, owner),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const first = await response.json();
    expect(first.pagination).toMatchObject({
        totalItems: 2,
        totalPages: 2,
        hasNextPage: true,
    });
    const second = await (
        await fetch(`${path}?page=2&limit=1`, withTestSession(undefined, owner))
    ).json();
    expect([first.data[0].id, second.data[0].id]).toEqual(
        expect.arrayContaining([active, retracted]),
    );

    const filtered = await (
        await fetch(
            `${path}?status=RETRACTED`,
            withTestSession(undefined, owner),
        )
    ).json();
    expect(filtered.data).toMatchObject([
        { id: retracted, status: "RETRACTED" },
    ]);
    expect(filtered.data).toHaveLength(1);
    expect(filtered.data[0]).not.toHaveProperty("retractionReason");
    const otherPage = await (
        await fetch(path, withTestSession(undefined, outsider))
    ).json();
    expect(otherPage.data.map(({ id }: { id: string }) => id)).toEqual([other]);
});
