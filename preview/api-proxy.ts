import type { IncomingMessage, ServerResponse } from "node:http";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const requestHeaders = [
    "content-type",
    "content-length",
    "cookie",
    "origin",
] as const;
const responseHeaders = [
    "content-type",
    "content-length",
    "x-content-type-options",
    "location",
    "set-cookie",
    "cache-control",
    "referrer-policy",
] as const;

export function proxyApi(
    request: IncomingMessage,
    response: ServerResponse,
    apiTarget: URL,
) {
    const path = request.url ?? "";
    if (!/^\/api\/v1(?:[/?]|$)/u.test(path)) {
        response.writeHead(404).end();
        return;
    }
    const headers = Object.fromEntries(
        requestHeaders
            .map((key) => [key, request.headers[key]])
            .filter(([, value]) => value !== undefined),
    );
    const forward =
        apiTarget.protocol === "https:" ? httpsRequest : httpRequest;
    const upstream = forward(
        apiTarget,
        { path, method: request.method, headers },
        (result) => {
            const headers = Object.fromEntries(
                responseHeaders
                    .map((key) => [key, result.headers[key]])
                    .filter(([, value]) => value !== undefined),
            );
            response.writeHead(result.statusCode ?? 502, headers);
            result.on("error", () => response.destroy());
            result.pipe(response);
        },
    );
    upstream.on("error", () => {
        if (response.headersSent) {
            response.destroy();
            return;
        }
        response.writeHead(502, { "Content-Type": "application/json" });
        response.end(
            JSON.stringify({
                error: {
                    code: "UPSTREAM_UNAVAILABLE",
                    message: "The API is not reachable.",
                },
            }),
        );
    });
    response.on("close", () => upstream.destroy());
    request.on("error", () => upstream.destroy());
    request.pipe(upstream);
}
