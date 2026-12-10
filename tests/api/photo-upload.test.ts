import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    symlink,
    unlink,
    writeFile,
} from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../../core/app";
import { prisma } from "../../core/db";
import { MAX_PHOTO_BYTES } from "../../core/uploads";
import {
    createTestSession,
    testOrigin,
    withTestSession,
} from "./session-fixture";

const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
    "base64",
);
const png2 = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=",
    "base64",
);

let temporary: string;
let root: string;
let origin: string;
let failureOrigin: string;
let owner: Awaited<ReturnType<typeof createTestSession>>;
let outsider: typeof owner;
let body: string;
const servers: Server[] = [];
const created: string[] = [];

function listen(directory: string): Promise<string> {
    return new Promise((resolve) => {
        const server = createApp(
            { publicOrigin: testOrigin },
            directory,
        ).listen(0, "127.0.0.1", () => {
            resolve(
                `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
            );
        });
        servers.push(server);
    });
}

function multipart(bytes: Buffer, type = "image/png", data = body): FormData {
    const form = new FormData();
    form.set("data", data);
    form.set(
        "photo",
        new Blob([new Uint8Array(bytes)], { type }),
        "untrusted-file.html",
    );
    return form;
}

async function publish(input: FormData | string) {
    const response = await fetch(
        `${origin}/api/v1/reports`,
        withTestSession(
            {
                method: "POST",
                body: input,
                headers:
                    typeof input === "string"
                        ? { "Content-Type": "application/json" }
                        : undefined,
            },
            owner,
        ),
    );
    expect(response.status).toBe(201);
    const { data } = (await response.json()) as {
        data: { id: string; imageUrl: string | null };
    };
    created.push(data.id);
    return data;
}

beforeAll(async () => {
    temporary = await mkdtemp(join(tmpdir(), "geolof-photos-"));
    root = join(temporary, "photos");
    const blocked = join(temporary, "blocked");
    await writeFile(blocked, "not a directory");
    origin = await listen(root);
    failureOrigin = await listen(blocked);
    owner = await createTestSession();
    outsider = await createTestSession();
    const category = await prisma.category.findUniqueOrThrow({
        where: { slug: "bottle" },
    });
    body = JSON.stringify({
        reportType: "LOST",
        itemName: "Botol dengan foto",
        categoryId: category.id,
        description: "Foto dari pengujian penyimpanan lokal.",
        locationArea: "Fasilkom",
        contact: { method: "EMAIL", value: "fixture@example.invalid" },
    });
});

afterAll(async () => {
    await Promise.all(
        servers.map(
            (server) =>
                new Promise<void>((resolve) => server.close(() => resolve())),
        ),
    );
    if (created.length)
        await prisma.report.deleteMany({ where: { id: { in: created } } });
    await owner?.cleanup();
    await outsider?.cleanup();
    await prisma.$disconnect();
    if (temporary) await rm(temporary, { recursive: true, force: true });
});

it("stores and serves the original photo bytes through its own report API", async () => {
    const report = await publish(multipart(png));
    const imageUrl = report.imageUrl ?? "";
    expect(imageUrl).toMatch(
        new RegExp(`^/api/v1/reports/${report.id}/photo/[a-f0-9-]+\\.png$`),
    );
    expect(report).not.toHaveProperty("imageKey");
    const key = basename(imageUrl);
    expect(await readFile(join(root, key))).toEqual(png);
    const response = await fetch(`${origin}${imageUrl}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(png);
    expect(
        (await fetch(`${origin}${imageUrl}`, { method: "HEAD" })).headers.get(
            "content-length",
        ),
    ).toBe(String(png.length));
    expect(
        (
            await fetch(
                `${origin}/api/v1/reports/${report.id}/photo/%2e%2e%2f.env`,
            )
        ).status,
    ).toBe(404);
});

it("rejects unsupported, falsely labelled, oversized and malformed uploads without writing a photo", async () => {
    await mkdir(root, { recursive: true });
    const original = (await readdir(root)).sort();
    const count = await prisma.report.count();
    for (const [input, status, code] of [
        [
            multipart(Buffer.from("GIF89a"), "image/gif"),
            415,
            "UNSUPPORTED_MEDIA_TYPE",
        ],
        [
            multipart(Buffer.from("<html>not an image</html>")),
            415,
            "UNSUPPORTED_MEDIA_TYPE",
        ],
        [multipart(Buffer.alloc(MAX_PHOTO_BYTES + 1)), 413, "FILE_TOO_LARGE"],
        [multipart(png, "image/png", "{not json"), 400, "VALIDATION_ERROR"],
    ] as const) {
        const response = await fetch(
            `${origin}/api/v1/reports`,
            withTestSession({ method: "POST", body: input }, owner),
        );
        expect(response.status).toBe(status);
        expect((await response.json()).error.code).toBe(code);
    }
    expect((await readdir(root)).sort()).toEqual(original);
    expect(await prisma.report.count()).toBe(count);
});

it("fails cleanly when the backend cannot write the filesystem", async () => {
    const count = await prisma.report.count();
    const response = await fetch(
        `${failureOrigin}/api/v1/reports`,
        withTestSession({ method: "POST", body: multipart(png) }, owner),
    );
    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe("IMAGE_UPLOAD_FAILED");
    expect(await prisma.report.count()).toBe(count);
});

it("replaces an owned photo, removes the superseded file and restricts retracted photos to the owner", async () => {
    const first = await publish(multipart(png));
    const path = `${origin}/api/v1/reports/${first.id}`;
    const wrongOwner = await fetch(
        path,
        withTestSession({ method: "PATCH", body: multipart(png2) }, outsider),
    );
    expect(wrongOwner.status).toBe(404);
    const failedEdit = await fetch(
        `${failureOrigin}/api/v1/reports/${first.id}`,
        withTestSession({ method: "PATCH", body: multipart(png2) }, owner),
    );
    expect(failedEdit.status).toBe(500);
    expect((await fetch(`${origin}${first.imageUrl}`)).status).toBe(200);
    const edited = await fetch(
        path,
        withTestSession({ method: "PATCH", body: multipart(png2) }, owner),
    );
    expect(edited.status).toBe(200);
    const { data: replacement } = await edited.json();
    expect(replacement.imageUrl).not.toBe(first.imageUrl);
    expect((await fetch(`${origin}${first.imageUrl}`)).status).toBe(404);
    expect(await readdir(root)).not.toContain(basename(first.imageUrl ?? ""));
    const updateStatus = (status: string, reason?: string) =>
        fetch(
            `${path}/status`,
            withTestSession(
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ status, reason }),
                },
                owner,
            ),
        );
    expect((await updateStatus("COMPLETED")).status).toBe(200);
    expect((await fetch(`${origin}${replacement.imageUrl}`)).status).toBe(200);
    expect((await updateStatus("RETRACTED", "Sudah ditemukan")).status).toBe(
        200,
    );
    for (const session of [undefined, outsider]) {
        expect(
            (
                await fetch(
                    `${origin}${replacement.imageUrl}`,
                    session && withTestSession(undefined, session),
                )
            ).status,
        ).toBe(404);
    }
    const ownerPhoto = await fetch(
        `${origin}${replacement.imageUrl}`,
        withTestSession(undefined, owner),
    );
    expect(ownerPhoto.status).toBe(200);
    expect(Buffer.from(await ownerPhoto.arrayBuffer())).toEqual(png2);
});

it("does not serve missing files, symlinks, or files that belong to a different report", async () => {
    const a = await publish(multipart(png));
    const b = await publish(multipart(png2));
    const aUrl = a.imageUrl ?? "";
    const aKey = basename(aUrl);
    const bUrl = b.imageUrl ?? "";
    expect(
        (await fetch(`${origin}${aUrl.replace(aKey, basename(bUrl))}`)).status,
    ).toBe(404);
    await unlink(join(root, aKey));
    expect((await fetch(`${origin}${aUrl}`)).status).toBe(404);
    if (process.platform !== "win32") {
        await symlink(join(root, basename(bUrl)), join(root, aKey));
        expect((await fetch(`${origin}${aUrl}`)).status).toBe(404);
    }
});

it("still accepts JSON reports without a photo", async () => {
    expect((await publish(body)).imageUrl).toBeNull();
});
