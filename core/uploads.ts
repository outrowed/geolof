import multer from "multer";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export type PhotoExtension = "jpg" | "png" | "webp";

export const uploadPhoto = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 1 },
});

type UploadedPhoto = { buffer: Buffer; mimetype: string };

const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");

/** Match the file header to the declared type; filenames are never trusted. */
export function photoExtension({
    buffer,
    mimetype,
}: UploadedPhoto): PhotoExtension | null {
    if (
        mimetype === "image/jpeg" &&
        buffer.length >= 4 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    )
        return "jpg";
    if (
        mimetype === "image/png" &&
        buffer.length >= 33 &&
        buffer.subarray(0, 8).equals(pngSignature) &&
        buffer.toString("ascii", 12, 16) === "IHDR"
    )
        return "png";
    if (
        mimetype === "image/webp" &&
        buffer.length >= 20 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP" &&
        ["VP8 ", "VP8L", "VP8X"].includes(buffer.toString("ascii", 12, 16))
    )
        return "webp";
    return null;
}

export function isFileTooLarge(error: unknown): boolean {
    return (
        error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
    );
}
