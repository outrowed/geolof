import type { MapPoint } from "./map-links";

/** Why the browser could not provide a position, in user-facing terms. */
export type GeolocationFailure =
    | "unsupported"
    | "denied"
    | "unavailable"
    | "timeout";

export const geolocationMessage: Record<GeolocationFailure, string> = {
    unsupported: "Browser ini tidak mendukung geolokasi.",
    denied: "Izin lokasi ditolak. Aktifkan izin lokasi untuk Geolof di pengaturan browser.",
    unavailable:
        "Lokasi tidak dapat ditentukan saat ini. Periksa GPS atau koneksi.",
    timeout: "Pencarian lokasi memakan waktu terlalu lama. Coba lagi.",
};

export class GeolocationError extends Error {
    readonly reason: GeolocationFailure;

    constructor(reason: GeolocationFailure) {
        super(geolocationMessage[reason]);
        this.name = "GeolocationError";
        this.reason = reason;
    }
}

export interface BrowserPosition extends MapPoint {
    /** Reported horizontal accuracy in metres. */
    accuracy: number;
}

function failureOf(error: GeolocationPositionError): GeolocationFailure {
    switch (error.code) {
        case error.PERMISSION_DENIED:
            return "denied";
        case error.POSITION_UNAVAILABLE:
            return "unavailable";
        case error.TIMEOUT:
            return "timeout";
        default:
            return "unavailable";
    }
}

/* Browsers resolve a position from GPS, Wi-Fi, cell towers, or IP depending on
 * the device and its permissions. Callers only receive coordinates or a
 * classified failure, never a partially filled result. */
export function requestPosition(
    options: PositionOptions = {},
): Promise<BrowserPosition> {
    const geolocation =
        typeof navigator === "undefined" ? undefined : navigator.geolocation;

    if (!geolocation) {
        return Promise.reject(new GeolocationError("unsupported"));
    }

    return new Promise((resolve, reject) => {
        geolocation.getCurrentPosition(
            (position) =>
                resolve({
                    longitude: position.coords.longitude,
                    latitude: position.coords.latitude,
                    accuracy: position.coords.accuracy,
                }),
            (error) => reject(new GeolocationError(failureOf(error))),
            {
                enableHighAccuracy: true,
                timeout: 10_000,
                maximumAge: 30_000,
                ...options,
            },
        );
    });
}
