import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { MAX_PHOTO_BYTES, type PhotoExtension } from "./uploads.js";

const keyPattern =
    /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}\.(jpg|png|webp)$/u;

const contentTypes = new Map([
    ["jpg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
]);

export function isPhotoKey(key: string) {
    return keyPattern.test(key);
}

function isMissing(error: unknown) {
    return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export function createPhotoStore(directory: string) {
    const root = resolve(directory);

    function filePath(key: string) {
        if (!isPhotoKey(key)) throw new Error("Invalid report photo key.");
        return join(root, key);
    }

    async function remove(key: string) {
        try {
            await unlink(filePath(key));
        } catch (error: unknown) {
            if (!isMissing(error)) throw error;
        }
    }

    return {
        async write(bytes: Buffer, extension: PhotoExtension) {
            const key = `${randomUUID()}.${extension}`;
            await mkdir(root, { recursive: true, mode: 0o750 });
            const file = await open(filePath(key), "wx", 0o640);
            try {
                try {
                    await file.writeFile(bytes);
                } finally {
                    await file.close();
                }
            } catch (error: unknown) {
                await remove(key).catch((cleanupError: unknown) => {
                    console.error(
                        "Failed to clean up partial report photo",
                        cleanupError,
                    );
                });
                throw error;
            }
            return key;
        },
        async read(key: string) {
            const extension = keyPattern.exec(key)?.[1];
            const type = extension ? contentTypes.get(extension) : undefined;
            if (!type) return null;
            try {
                const file = await open(
                    filePath(key),
                    constants.O_RDONLY |
                        (constants.O_NOFOLLOW ?? 0) |
                        constants.O_NONBLOCK,
                );
                try {
                    const stat = await file.stat();
                    if (
                        !stat.isFile() ||
                        stat.size === 0 ||
                        stat.size > MAX_PHOTO_BYTES
                    )
                        return null;
                    return { type, bytes: await file.readFile() };
                } finally {
                    await file.close();
                }
            } catch (error: unknown) {
                if (
                    isMissing(error) ||
                    (error instanceof Error &&
                        "code" in error &&
                        error.code === "ELOOP")
                )
                    return null;
                throw error;
            }
        },
        remove,
    };
}

export type PhotoStore = ReturnType<typeof createPhotoStore>;
