import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { CasIdentity } from "./cas.js";
import { prisma } from "./db.js";

export const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const provider = "ui-cas2";
const accountFields = {
    id: true,
    displayName: true,
    disabledAt: true,
} as const;

export const randomToken = () => randomBytes(32).toString("base64url");
export const tokenDigest = (token: string) =>
    createHash("sha256").update(token).digest("hex");

export async function findOrCreateAccount({
    subject,
    displayName,
}: CasIdentity) {
    const where = { provider_subject: { provider, subject } };
    const include = { user: { select: accountFields } } as const;
    const existing = await prisma.externalIdentity.findUnique({
        where,
        include,
    });
    if (existing) return existing.user;

    try {
        const identity = await prisma.externalIdentity.create({
            data: { provider, subject, user: { create: { displayName } } },
            include,
        });
        return identity.user;
    } catch (error) {
        if (
            !(error instanceof Prisma.PrismaClientKnownRequestError) ||
            error.code !== "P2002"
        )
            throw error;
        return (
            await prisma.externalIdentity.findUniqueOrThrow({ where, include })
        ).user;
    }
}

export async function issueSession(userId: string, previous: string | null) {
    const token = randomToken();
    const now = new Date();
    await prisma.$transaction([
        prisma.session.deleteMany({
            where: {
                OR: [
                    { userId, expiresAt: { lte: now } },
                    ...(previous ? [{ tokenHash: tokenDigest(previous) }] : []),
                ],
            },
        }),
        prisma.session.create({
            data: {
                tokenHash: tokenDigest(token),
                userId,
                expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
            },
        }),
    ]);
    return token;
}

export async function sessionAccount(token: string | null) {
    if (!token) return null;
    const session = await prisma.session.findFirst({
        where: {
            tokenHash: tokenDigest(token),
            expiresAt: { gt: new Date() },
            user: { disabledAt: null },
        },
        select: { user: { select: { id: true, displayName: true } } },
    });
    return session?.user ?? null;
}

export async function revokeSession(token: string | null) {
    if (token)
        await prisma.session.deleteMany({
            where: { tokenHash: tokenDigest(token) },
        });
}
