export interface MapPoint {
    longitude: number;
    latitude: number;
}

export interface PinnedReport extends MapPoint {
    id: string;
    title: string;
    description: string;
}

export const REPORT_TITLE_LIMIT = 100;
export const REPORT_DESCRIPTION_LIMIT = 500;
const STORAGE_KEY = "geolof.pinned-reports.v1";
const WEB_MERCATOR_LIMIT = 85.051128;
const DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export function coordinates(
    longitude: string | null,
    latitude: string | null,
): MapPoint | null {
    if (
        !longitude ||
        !latitude ||
        !DECIMAL.test(longitude.trim()) ||
        !DECIMAL.test(latitude.trim())
    )
        return null;
    const lng = Number(longitude);
    const lat = Number(latitude);
    if (
        !Number.isFinite(lng) ||
        !Number.isFinite(lat) ||
        Math.abs(lng) > 180 ||
        Math.abs(lat) > WEB_MERCATOR_LIMIT
    )
        return null;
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

function validReport(value: unknown): value is PinnedReport {
    if (!value || typeof value !== "object") return false;
    const report = value as Partial<PinnedReport>;
    return (
        typeof report.id === "string" &&
        typeof report.title === "string" &&
        report.title.trim().length > 0 &&
        report.title.length <= REPORT_TITLE_LIMIT &&
        typeof report.description === "string" &&
        report.description.length <= REPORT_DESCRIPTION_LIMIT &&
        typeof report.longitude === "number" &&
        typeof report.latitude === "number" &&
        Boolean(coordinates(String(report.longitude), String(report.latitude)))
    );
}

export function readPinnedReports(): PinnedReport[] {
    try {
        const data: unknown = JSON.parse(
            localStorage.getItem(STORAGE_KEY) ?? "[]",
        );
        return Array.isArray(data) ? data.filter(validReport) : [];
    } catch {
        return [];
    }
}

export function savePinnedReport(data: Omit<PinnedReport, "id">) {
    const report = { ...data, id: crypto.randomUUID() };
    if (!validReport(report)) throw new Error("Invalid pinned report");
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([report, ...readPinnedReports()]),
    );
    return report;
}
