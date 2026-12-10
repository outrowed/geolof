import type { CookieOptions, Request, RequestHandler } from "express";
import { Router } from "express";
import {
    findOrCreateAccount,
    issueSession,
    randomToken,
    revokeSession,
    SESSION_LIFETIME_MS,
    sessionAccount,
} from "./auth-store.js";
import { casUrl, UI_CAS_BASE, validateCasTicket } from "./cas.js";

export interface AuthOptions {
    publicOrigin: string;
    casBase?: string;
}

const FLOW_LIFETIME_MS = 10 * 60 * 1000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const CALLBACK = "/api/v1/auth/cas/callback";

type LoginDestination = "account" | "my-reports" | "report" | "found";

function isLoginDestination(value: unknown): value is LoginDestination {
    return (
        value === "account" ||
        value === "my-reports" ||
        value === "report" ||
        value === "found"
    );
}

function reportPoint(next: LoginDestination, lng: unknown, lat: unknown) {
    const decimal = /^-?\d{1,3}(?:\.\d{1,6})?$/u;
    if (
        (next !== "report" && next !== "found") ||
        typeof lng !== "string" ||
        typeof lat !== "string" ||
        !decimal.test(lng) ||
        !decimal.test(lat) ||
        Math.abs(Number(lng)) > 180 ||
        Math.abs(Number(lat)) > 85.051128
    )
        return null;
    return { lng, lat };
}

function cookieToken(request: Request, name: string) {
    const values = (request.get("cookie") ?? "")
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part.startsWith(`${name}=`));
    const token =
        values.length === 1 ? values[0]?.slice(name.length + 1) : undefined;
    return token && TOKEN.test(token) ? token : null;
}

export function createAuth({
    publicOrigin,
    casBase = UI_CAS_BASE,
}: AuthOptions) {
    if (!publicOrigin) {
        throw new Error(
            "AUTH_PUBLIC_ORIGIN must be set to the public HTTPS origin.",
        );
    }

    const url = new URL(publicOrigin);
    const secure = url.protocol === "https:";
    if (
        url.origin !== publicOrigin ||
        (!secure &&
            (url.protocol !== "http:" ||
                !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
                process.env.NODE_ENV === "production"))
    ) {
        throw new Error(
            "AUTH_PUBLIC_ORIGIN must be an HTTPS origin (HTTP loopback is development-only).",
        );
    }
    const sessionCookie = secure ? "__Host-geolof_session" : "geolof_session";
    const flowCookie = secure ? "__Host-geolof_cas" : "geolof_cas";
    const cookieOptions: CookieOptions = {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
    };
    const authRouter = Router();
    authRouter.use((_request, response, next) => {
        response.set({
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
        });
        next();
    });

    const requireOrigin: RequestHandler = (request, response, next) => {
        if (request.get("origin") !== publicOrigin) {
            response.status(403).json({
                error: {
                    code: "INVALID_ORIGIN",
                    message: "This action must originate from Geolof.",
                },
            });
            return;
        }
        next();
    };

    const accountForRequest = (request: Request) =>
        sessionAccount(cookieToken(request, sessionCookie));

    const requireAccount: RequestHandler = async (request, response, next) => {
        const account = await accountForRequest(request);
        if (!account) {
            response.status(401).json({
                error: {
                    code: "AUTH_REQUIRED",
                    message: "Masuk dengan SSO UI untuk mengirim laporan.",
                },
            });
            return;
        }
        response.locals.ownerId = account.id;
        next();
    };

    function serviceUrl(
        state: string,
        next: LoginDestination,
        point: ReturnType<typeof reportPoint>,
    ) {
        const service = new URL(CALLBACK, publicOrigin);
        service.searchParams.set("state", state);
        service.searchParams.set("next", next);
        if (point) {
            service.searchParams.set("lng", point.lng);
            service.searchParams.set("lat", point.lat);
        }
        return service.href;
    }

    authRouter.get("/login", (request, response) => {
        const state = randomToken();
        const next = isLoginDestination(request.query.next)
            ? request.query.next
            : "account";
        response.cookie(flowCookie, state, {
            ...cookieOptions,
            maxAge: FLOW_LIFETIME_MS,
        });
        response.redirect(
            casUrl(
                casBase,
                "login",
                serviceUrl(
                    state,
                    next,
                    reportPoint(next, request.query.lng, request.query.lat),
                ),
            ).href,
        );
    });

    authRouter.get("/cas/callback", async (request, response) => {
        const { state, ticket, next } = request.query;
        response.clearCookie(flowCookie, cookieOptions);
        if (
            typeof state !== "string" ||
            !TOKEN.test(state) ||
            cookieToken(request, flowCookie) !== state ||
            typeof ticket !== "string" ||
            !ticket ||
            ticket.length > 2048 ||
            !isLoginDestination(next)
        ) {
            response.redirect(303, "/account?error=expired");
            return;
        }

        const point = reportPoint(next, request.query.lng, request.query.lat);
        try {
            const identity = await validateCasTicket(
                casBase,
                serviceUrl(state, next, point),
                ticket,
            );
            const account = identity
                ? await findOrCreateAccount(identity)
                : null;
            if (!account || account.disabledAt) {
                response.redirect(303, "/account?error=denied");
                return;
            }
            const token = await issueSession(
                account.id,
                cookieToken(request, sessionCookie),
            );
            response.cookie(sessionCookie, token, {
                ...cookieOptions,
                maxAge: SESSION_LIFETIME_MS,
            });
            if (next === "account" || next === "my-reports") {
                response.redirect(
                    303,
                    next === "account" ? "/account" : "/account/reports",
                );
                return;
            }
            const destination = new URLSearchParams({
                type: next === "found" ? "FOUND" : "LOST",
            });
            if (point) {
                destination.set("lng", point.lng);
                destination.set("lat", point.lat);
            }
            response.redirect(303, `/new?${destination}`);
        } catch {
            response.redirect(303, "/account?error=unavailable");
        }
    });

    authRouter.get("/logout", async (request, response) => {
        await revokeSession(cookieToken(request, sessionCookie));
        response.clearCookie(sessionCookie, cookieOptions);
        const returnTo = new URL("/account?loggedout=1", publicOrigin);
        const logout = new URL(`${casBase.replace(/\/+$/u, "")}/logout`);
        logout.searchParams.set("url", returnTo.href);
        response.redirect(303, logout.href);
    });

    authRouter.get("/me", async (request, response) => {
        response.json({
            data: await accountForRequest(request),
        });
    });

    authRouter.post("/logout", requireOrigin, async (request, response) => {
        await revokeSession(cookieToken(request, sessionCookie));
        response.clearCookie(sessionCookie, cookieOptions);
        response.status(204).end();
    });

    return { authRouter, requireAccount, requireOrigin, accountForRequest };
}
