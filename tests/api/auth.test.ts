import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../core/app";
import { parseCasIdentity } from "../../core/cas";
import { prisma } from "../../core/db";
import { testOrigin } from "./session-fixture";

const successXml = `<?xml version="1.0" encoding="UTF-8"?>
<cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
  <cas:authenticationSuccess>
    <cas:user>alice</cas:user>
    <cas:attributes><cas:nama>Alice Example</cas:nama></cas:attributes>
  </cas:authenticationSuccess>
</cas:serviceResponse>`;

const failureXml = `<?xml version="1.0" encoding="UTF-8"?>
<cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
  <cas:authenticationFailure code="INVALID_TICKET">Ticket is invalid.</cas:authenticationFailure>
</cas:serviceResponse>`;

let cas: Server;
let casBase: string;
let app: Server;
let apiBase: string;
let validatedService = "";
let validatedTicket = "";
let userId = "";
let reportId = "";

function cookies(headers: Headers) {
    return headers.getSetCookie?.() ?? [headers.get("set-cookie") ?? ""];
}

function cookie(headers: Headers, name: string) {
    const value = cookies(headers).find((item) => item.startsWith(`${name}=`));
    return value?.split(";")[0]?.slice(name.length + 1) ?? "";
}

function listen(server: Server): Promise<string> {
    return new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            resolve(`http://127.0.0.1:${port}`);
        });
    });
}

beforeAll(async () => {
    cas = createServer((request, response) => {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        const service = url.searchParams.get("service") ?? "";
        const ticket = url.searchParams.get("ticket") ?? "";
        validatedService = service;
        validatedTicket = ticket;
        response.writeHead(200, { "Content-Type": "application/xml" });
        response.end(ticket === "ticket-ok" ? successXml : failureXml);
    });
    casBase = `${await listen(cas)}/cas2`;
    const expressApp = createApp({ publicOrigin: testOrigin, casBase });
    app = await new Promise<Server>((resolve) => {
        const server = expressApp.listen(0, "127.0.0.1", () => resolve(server));
    });
    const address = app.address() as AddressInfo;
    apiBase = `http://127.0.0.1:${address.port}/api/v1`;
});

afterAll(async () => {
    if (userId) await prisma.report.deleteMany({ where: { ownerId: userId } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    await new Promise<void>((resolve) => cas.close(() => resolve()));
    await new Promise<void>((resolve) => app.close(() => resolve()));
    await prisma.$disconnect();
});

describe("CAS identity parser", () => {
    it("reads only a successful, namespaced user response", () => {
        expect(parseCasIdentity(successXml)).toEqual({
            subject: "alice",
            displayName: "Alice Example",
        });
    });

    it("rejects failures, wrong namespaces, duplicate users, and doctypes", () => {
        expect(parseCasIdentity(failureXml)).toBeNull();
        expect(
            parseCasIdentity(
                successXml.replaceAll(
                    "http://www.yale.edu/tp/cas",
                    "urn:wrong",
                ),
            ),
        ).toBeNull();
        expect(
            parseCasIdentity(
                successXml.replace(
                    "</cas:authenticationSuccess>",
                    "<cas:user>mallory</cas:user></cas:authenticationSuccess>",
                ),
            ),
        ).toBeNull();
        expect(
            parseCasIdentity(
                `<!DOCTYPE x [<!ENTITY e "alice">]>${successXml.replace("alice", "&e;")}`,
            ),
        ).toBeNull();
    });
});

describe("SSO UI CAS2 sign-in", () => {
    it("returns a My Reports sign-in to the private directory without map parameters", async () => {
        const login = await fetch(
            `${apiBase}/auth/login?next=my-reports&lng=106.828700&lat=-6.364500`,
            { redirect: "manual" },
        );
        expect(login.status).toBe(302);
        const loginUrl = new URL(login.headers.get("location") ?? "");
        const service = new URL(loginUrl.searchParams.get("service") ?? "");
        expect(service.searchParams.get("next")).toBe("my-reports");
        expect(service.searchParams.has("lng")).toBe(false);
        expect(service.searchParams.has("lat")).toBe(false);

        service.searchParams.set("ticket", "ticket-ok");
        const flow = cookie(login.headers, "geolof_cas");
        const callback = await fetch(
            `${apiBase}/auth/cas/callback${service.search}`,
            {
                redirect: "manual",
                headers: { Cookie: `geolof_cas=${flow}` },
            },
        );
        expect(callback.status).toBe(303);
        expect(callback.headers.get("location")).toBe("/account/reports");
        const session = cookie(callback.headers, "geolof_session");
        const me = await fetch(`${apiBase}/auth/me`, {
            headers: { Cookie: `geolof_session=${session}` },
        });
        const account = (await me.json()) as { data: { id: string } };
        userId = account.data.id;
    });

    it("accepts any SSO UI account, creates one local account, and guards report publishing", async () => {
        const login = await fetch(
            `${apiBase}/auth/login?next=report&lng=106.828700&lat=-6.364500`,
            {
                redirect: "manual",
            },
        );
        expect(login.status).toBe(302);
        const loginUrl = new URL(login.headers.get("location") ?? "");
        expect(loginUrl.pathname).toBe("/cas2/login");
        const service = new URL(loginUrl.searchParams.get("service") ?? "");
        expect(service.origin).toBe(testOrigin);
        expect(service.pathname).toBe("/api/v1/auth/cas/callback");
        const state = service.searchParams.get("state") ?? "";
        expect(state).toHaveLength(43);
        const flow = cookie(login.headers, "geolof_cas");
        expect(flow).toBeTruthy();

        const callback = await fetch(
            `${apiBase}/auth/cas/callback?state=${state}&ticket=ticket-ok&next=report&lng=106.828700&lat=-6.364500`,
            {
                redirect: "manual",
                headers: { Cookie: `geolof_cas=${flow}` },
            },
        );
        expect(callback.status).toBe(303);
        expect(callback.headers.get("location")).toBe(
            "/new?type=LOST&lng=106.828700&lat=-6.364500",
        );
        expect(validatedTicket).toBe("ticket-ok");
        expect(validatedService).toBe(service.href);
        const session = cookie(callback.headers, "geolof_session");
        expect(session).toBeTruthy();

        const me = await fetch(`${apiBase}/auth/me`, {
            headers: { Cookie: `geolof_session=${session}` },
        });
        const account = (await me.json()) as {
            data: { id: string; displayName: string | null };
        };
        expect(account.data).toMatchObject({ displayName: "Alice Example" });
        userId = account.data.id;

        const categories = (await (
            await fetch(`${apiBase}/categories`)
        ).json()) as { data: Array<{ id: string; slug: string }> };
        const locations = (await (
            await fetch(`${apiBase}/locations`)
        ).json()) as { data: Array<{ id: string; slug: string }> };
        const category = categories.data.find((item) => item.slug === "bottle");
        const place = locations.data.find(
            (item) => item.slug === "fasilkom-library",
        );
        const body = JSON.stringify({
            reportType: "LOST",
            itemName: "Botol SSO",
            categoryId: category?.id,
            categoryOther: null,
            description: "Laporan dari pengujian akun SSO.",
            locationId: place?.id,
            locationDetail: "Meja baca",
            occurredAt: null,
            contact: { method: "EMAIL", value: "alice@example.com" },
        });
        const baseHeaders = {
            "Content-Type": "application/json",
            Origin: testOrigin,
        };
        const headers = { ...baseHeaders, Cookie: `geolof_session=${session}` };

        const unauthenticated = await fetch(`${apiBase}/reports`, {
            method: "POST",
            headers: baseHeaders,
            body,
        });
        expect(unauthenticated.status).toBe(401);

        const forbidden = await fetch(`${apiBase}/reports`, {
            method: "POST",
            headers: { ...headers, Origin: "https://evil.example" },
            body,
        });
        expect(forbidden.status).toBe(403);

        const created = await fetch(`${apiBase}/reports`, {
            method: "POST",
            headers,
            body,
        });
        expect(created.status).toBe(201);
        const createdBody = (await created.json()) as { data: { id: string } };
        reportId = createdBody.data.id;
        expect(
            (await prisma.report.findUnique({ where: { id: reportId } }))
                ?.ownerId,
        ).toBe(userId);

        const logout = await fetch(`${apiBase}/auth/logout`, {
            redirect: "manual",
            headers: {
                Cookie: `geolof_session=${session}`,
            },
        });
        expect(logout.status).toBe(303);
        const logoutUrl = new URL(logout.headers.get("location") ?? "");
        expect(logoutUrl.pathname).toBe("/cas2/logout");
        expect(new URL(logoutUrl.searchParams.get("url") ?? "").pathname).toBe(
            "/account",
        );
        expect(
            await (
                await fetch(`${apiBase}/auth/me`, {
                    headers: { Cookie: `geolof_session=${session}` },
                })
            ).json(),
        ).toEqual({ data: null });
    });

    it("rejects invalid state and failed tickets without creating a session", async () => {
        const missingState = await fetch(
            `${apiBase}/auth/cas/callback?state=missing&ticket=ticket-ok&next=report`,
            { redirect: "manual" },
        );
        expect(missingState.status).toBe(303);
        expect(missingState.headers.get("location")).toBe(
            "/account?error=expired",
        );

        const login = await fetch(`${apiBase}/auth/login?next=account`, {
            redirect: "manual",
        });
        const location = new URL(login.headers.get("location") ?? "");
        const service = new URL(location.searchParams.get("service") ?? "");
        const state = service.searchParams.get("state") ?? "";
        const flow = cookie(login.headers, "geolof_cas");
        const failed = await fetch(
            `${apiBase}/auth/cas/callback?state=${state}&ticket=bad&next=account`,
            {
                redirect: "manual",
                headers: { Cookie: `geolof_cas=${flow}` },
            },
        );
        expect(failed.status).toBe(303);
        expect(failed.headers.get("location")).toBe("/account?error=denied");
        expect(cookie(failed.headers, "geolof_session")).toBe("");
    });
});
