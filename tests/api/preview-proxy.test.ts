import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { proxyApi } from "../../preview/api-proxy";

let upstream: Server;
let proxy: Server;
let proxyBase: string;

function listen(server: Server): Promise<string> {
    return new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            resolve(`http://127.0.0.1:${port}`);
        });
    });
}

beforeAll(async () => {
    upstream = createServer((request, response) => {
        if (request.url?.startsWith("/api/v1/auth/login")) {
            response.writeHead(302, {
                Location: "https://sso.ui.ac.id/cas2/login?service=geolof",
                "Set-Cookie": "geolof_cas=state-token; Path=/; HttpOnly",
            });
            response.end();
            return;
        }
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ data: { status: "ok" } }));
    });
    const upstreamUrl = new URL(await listen(upstream));
    proxy = createServer((request, response) =>
        proxyApi(request, response, upstreamUrl),
    );
    proxyBase = await listen(proxy);
});

afterAll(async () => {
    await new Promise<void>((resolve) => proxy.close(() => resolve()));
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
});

describe("preview API proxy", () => {
    it("preserves CAS redirects and session cookies", async () => {
        const response = await fetch(`${proxyBase}/api/v1/auth/login`, {
            redirect: "manual",
        });
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toContain(
            "sso.ui.ac.id/cas2/login",
        );
        expect(response.headers.getSetCookie?.()).toContain(
            "geolof_cas=state-token; Path=/; HttpOnly",
        );
    });

    it("does not proxy non-API paths", async () => {
        const response = await fetch(`${proxyBase}/account`);
        expect(response.status).toBe(404);
    });
});
