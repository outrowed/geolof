export interface MapPoint {
    longitude: number;
    latitude: number;
}

const WEB_MERCATOR_LIMIT = 85.051128;
const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/** Parse a decimal coordinate pair for the map camera and report picker. */
export function coordinates(
    longitude: string | null,
    latitude: string | null,
): MapPoint | null {
    if (
        !longitude ||
        !latitude ||
        !DECIMAL.test(longitude.trim()) ||
        !DECIMAL.test(latitude.trim())
    ) {
        return null;
    }

    const lng = Number(longitude);
    const lat = Number(latitude);

    if (
        !Number.isFinite(lng) ||
        !Number.isFinite(lat) ||
        Math.abs(lng) > 180 ||
        Math.abs(lat) > WEB_MERCATOR_LIMIT
    ) {
        return null;
    }

    return { longitude: lng, latitude: lat };
}

export function pointFromSearch(params: URLSearchParams) {
    return coordinates(params.get("lng"), params.get("lat"));
}

export function mapLink(point: MapPoint) {
    const params = new URLSearchParams({
        lng: point.longitude.toFixed(6),
        lat: point.latitude.toFixed(6),
    });

    return `/map?${params}`;
}

export function osmLink(point: MapPoint) {
    const lat = point.latitude.toFixed(6);
    const lng = point.longitude.toFixed(6);

    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

export function reportAtPoint(point: MapPoint) {
    const params = new URLSearchParams({
        type: "LOST",
        lng: point.longitude.toFixed(6),
        lat: point.latitude.toFixed(6),
    });
    return `/new?${params}`;
}
