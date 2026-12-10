import {
    randomToken,
    SESSION_LIFETIME_MS,
    tokenDigest,
} from "../../core/auth-store";
import { prisma } from "../../core/db";

export const testOrigin = "http://localhost:5273";

export async function createTestSession() {
    const token = randomToken();
    const user = await prisma.user.create({
        data: {
            sessions: {
                create: {
                    tokenHash: tokenDigest(token),
                    expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
                },
            },
        },
    });
    return {
        cookie: `geolof_session=${token}`,
        cleanup: () => prisma.user.delete({ where: { id: user.id } }),
    };
}

export function withTestSession(
    options: RequestInit | undefined,
    session: Awaited<ReturnType<typeof createTestSession>>,
) {
    const headers = new Headers(options?.headers);
    headers.set("Cookie", session.cookie);
    if (options?.method && ["POST", "PATCH"].includes(options.method)) {
        headers.set("Origin", testOrigin);
    }
    return { ...options, headers };
}
