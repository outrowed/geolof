import { SaxesParser } from "saxes";

export const UI_CAS_BASE = "https://sso.ui.ac.id/cas2";
const CAS_NAMESPACE = "http://www.yale.edu/tp/cas";
const MAX_RESPONSE_BYTES = 64 * 1024;
// First-time SSO authentication can take longer than a normal API request.
const VALIDATION_TIMEOUT_MS = 10 * 60 * 1000;

export interface CasIdentity {
    subject: string;
    displayName: string | null;
}

export function parseCasIdentity(xml: string): CasIdentity | null {
    const parser = new SaxesParser({ xmlns: true });
    const path: string[] = [];
    let invalid = false;
    let successes = 0;
    let failures = 0;
    let subjects = 0;
    let names = 0;
    let subject = "";
    let displayName = "";

    parser.on("error", () => {
        invalid = true;
    });
    parser.on("doctype", () => {
        invalid = true;
    });
    parser.on("opentag", (tag) => {
        path.push(tag.uri === CAS_NAMESPACE ? tag.local : "");
        const current = path.join("/");
        if (current === "serviceResponse/authenticationSuccess") successes++;
        if (current === "serviceResponse/authenticationFailure") failures++;
        if (current === "serviceResponse/authenticationSuccess/user")
            subjects++;
        if (current === "serviceResponse/authenticationSuccess/attributes/nama")
            names++;
        if (path.length > 3 && path[2] === "user") invalid = true;
    });
    parser.on("closetag", () => {
        path.pop();
    });
    function capture(value: string) {
        switch (path.join("/")) {
            case "serviceResponse/authenticationSuccess/user":
                subject += value;
                break;
            case "serviceResponse/authenticationSuccess/attributes/nama":
                displayName += value;
                break;
        }
    }
    parser.on("text", capture);
    parser.on("cdata", capture);
    parser.write(xml).close();
    subject = subject.trim();
    displayName = displayName.trim();
    if (
        invalid ||
        successes !== 1 ||
        failures ||
        subjects !== 1 ||
        !subject ||
        subject.length > 255 ||
        /\s/u.test(subject)
    )
        return null;
    return {
        subject,
        displayName:
            names === 1 && displayName && displayName.length <= 160
                ? displayName
                : null,
    };
}

export function casUrl(
    base: string,
    endpoint: "login" | "serviceValidate",
    service: string,
) {
    const url = new URL(`${base.replace(/\/+$/u, "")}/${endpoint}`);
    url.searchParams.set("service", service);
    return url;
}

export async function validateCasTicket(
    base: string,
    service: string,
    ticket: string,
) {
    const url = casUrl(base, "serviceValidate", service);
    url.searchParams.set("ticket", ticket);
    const response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(VALIDATION_TIMEOUT_MS),
    });
    if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw new Error("CAS validation unavailable");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const chunks: string[] = [];
    let size = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > MAX_RESPONSE_BYTES)
                throw new Error("CAS response exceeds size limit");
            chunks.push(decoder.decode(value, { stream: true }));
        }
        chunks.push(decoder.decode());
        return parseCasIdentity(chunks.join(""));
    } finally {
        await reader.cancel().catch(() => undefined);
    }
}
