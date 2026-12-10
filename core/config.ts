import "dotenv/config";
import { resolve } from "node:path";

const DEFAULT_PORT = 3000;
const DEFAULT_FRONTEND_ORIGIN = "http://localhost:5173";

function parsePort(value: string | undefined): number {
    const port = Number(value ?? DEFAULT_PORT);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be an integer from 1 to 65535.");
    }

    return port;
}

function parseOrigins(value: string | undefined): string[] {
    return (value ?? DEFAULT_FRONTEND_ORIGIN)
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
}

export interface AppConfig {
    port: number;
    frontendOrigins: string[];
    databaseUrl: string;
    authPublicOrigin: string;
    casBase?: string;
    photoDirectory: string;
}

export const config: AppConfig = {
    port: parsePort(process.env.PORT),
    frontendOrigins: parseOrigins(process.env.FRONTEND_ORIGIN),
    databaseUrl: process.env.DATABASE_URL ?? "",
    authPublicOrigin:
        process.env.AUTH_PUBLIC_ORIGIN ??
        (process.env.NODE_ENV === "production" ? "" : "http://localhost:5273"),
    casBase: process.env.CAS_BASE,
    photoDirectory: resolve(
        process.env.REPORT_PHOTO_DIR?.trim() || "data/report-photos",
    ),
};
