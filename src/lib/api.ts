import type { MapPoint } from "./map-links";

/* Typed access to the report API.
 * Every request funnels through `request`, so error handling and the JSON
 * envelope stay in one place. */

const API_BASE_URL: string =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1";

export type ReportType = "LOST" | "FOUND";
export type ReportStatus = "ACTIVE" | "COMPLETED" | "RETRACTED";

export type ContactMethod = "EMAIL" | "PHONE" | "WHATSAPP";

export interface CategoryView {
    id: string;
    slug: string;
    name: string;
}

export interface LocationView {
    id: string;
    slug: string;
    name: string;
}

export interface ReportSummary {
    id: string;
    reportType: ReportType;
    status: Exclude<ReportStatus, "RETRACTED">;
    itemName: string;
    category: CategoryView;
    location: LocationView | null;
    locationArea: string;
    locationDetail: string | null;
    latitude: number | null;
    longitude: number | null;
    imageUrl: string | null;
    createdAt: string;
}

export interface PublicContact {
    method: ContactMethod;
    value: string;
}

export interface ReportDetail extends ReportSummary {
    categoryOther: string | null;
    description: string;
    occurredAt: string | null;
    publicContact: PublicContact | null;
}

export interface OwnedReportSummary extends Omit<ReportSummary, "status"> {
    status: ReportStatus;
}

export interface ManagedReport extends Omit<ReportDetail, "status"> {
    status: ReportStatus;
    retractionReason: string | null;
}

export interface Pagination {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface ReportPage<T = ReportSummary> {
    data: T[];
    pagination: Pagination;
}

export interface ReportFilters {
    q?: string;
    type?: ReportType | "";
    category?: string;
    area?: string;
    hasCoordinates?: boolean;
    status?: "ACTIVE" | "COMPLETED";
    page?: number;
    limit?: number;
}

type OwnedReportFilters = Omit<ReportFilters, "status"> & {
    status?: ReportStatus;
};

export interface CreateReportInput {
    reportType: ReportType;
    itemName: string;
    categoryId: string;
    categoryOther: string | null;
    description: string;
    locationArea: string;
    locationDetail: string | null;
    latitude: number | null;
    longitude: number | null;
    occurredAt: string | null;
    contact: PublicContact;
}

export type UpdateReportInput = CreateReportInput;

interface ApiErrorBody {
    error?: {
        code?: string;
        message?: string;
        details?: Array<{ field: string; message: string }>;
    };
}

/** An API failure carrying the server's code and per-field details. */
export class ApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details: Array<{ field: string; message: string }>;

    constructor(
        status: number,
        code: string,
        message: string,
        details: Array<{ field: string; message: string }> = [],
    ) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;

    try {
        response = await fetch(`${API_BASE_URL}${path}`, init);
    } catch {
        throw new ApiError(
            0,
            "NETWORK_ERROR",
            "Tidak dapat menghubungi server. Periksa koneksimu.",
        );
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
        const body = (payload ?? {}) as ApiErrorBody;
        const error = body.error ?? {};

        throw new ApiError(
            response.status,
            error.code ?? "UNKNOWN_ERROR",
            error.message ?? "Permintaan gagal.",
            error.details ?? [],
        );
    }

    return payload as T;
}

function buildQuery(filters: OwnedReportFilters): string {
    const params = new URLSearchParams();

    if (filters.q) {
        params.set("q", filters.q);
    }

    if (filters.type) {
        params.set("type", filters.type);
    }

    if (filters.category) {
        params.set("category", filters.category);
    }

    if (filters.area) {
        params.set("area", filters.area);
    }

    if (filters.hasCoordinates) {
        params.set("hasCoordinates", "true");
    }

    if (filters.status) {
        params.set("status", filters.status);
    }

    params.set("page", String(filters.page ?? 1));
    params.set("limit", String(filters.limit ?? 12));

    return params.toString();
}

export async function fetchReports(
    filters: ReportFilters = {},
    signal?: AbortSignal,
): Promise<ReportPage> {
    const payload = await request<ReportPage>(
        `/reports?${buildQuery(filters)}`,
        { signal },
    );

    return {
        data: payload.data ?? [],
        pagination: payload.pagination,
    };
}

export async function fetchOwnedReports(
    filters: OwnedReportFilters = {},
    signal?: AbortSignal,
): Promise<ReportPage<OwnedReportSummary>> {
    return request(`/account/reports?${buildQuery(filters)}`, { signal });
}

export async function fetchMapReports(
    signal?: AbortSignal,
): Promise<ReportSummary[]> {
    const first = await fetchReports(
        { hasCoordinates: true, page: 1, limit: 50 },
        signal,
    );
    const reports = [...first.data];

    for (let page = 2; page <= first.pagination.totalPages; page += 1) {
        const next = await fetchReports(
            { hasCoordinates: true, page, limit: 50 },
            signal,
        );
        reports.push(...next.data);
    }

    return reports;
}

export async function fetchReport(
    id: string,
    signal?: AbortSignal,
): Promise<ReportDetail> {
    const payload = await request<{ data: ReportDetail }>(`/reports/${id}`, {
        signal,
    });

    return payload.data;
}

export async function fetchManagedReport(
    id: string,
    signal?: AbortSignal,
): Promise<ManagedReport> {
    const payload = await request<{ data: ManagedReport }>(
        `/reports/${encodeURIComponent(id)}/manage`,
        { signal },
    );
    return payload.data;
}

export async function updateReport(
    id: string,
    input: UpdateReportInput,
    photo?: File | null,
): Promise<ManagedReport> {
    let body: BodyInit;
    let headers: HeadersInit | undefined;
    if (photo) {
        const form = new FormData();
        form.set("data", JSON.stringify(input));
        form.set("photo", photo, photo.name);
        body = form;
    } else {
        body = JSON.stringify(input);
        headers = { "Content-Type": "application/json" };
    }
    const payload = await request<{ data: ManagedReport }>(
        `/reports/${encodeURIComponent(id)}`,
        { method: "PATCH", headers, body },
    );
    return payload.data;
}

export async function updateReportStatus(
    id: string,
    status: ReportStatus,
    reason?: string,
): Promise<ManagedReport> {
    const payload = await request<{ data: ManagedReport }>(
        `/reports/${encodeURIComponent(id)}/status`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
                status === "RETRACTED" ? { status, reason } : { status },
            ),
        },
    );
    return payload.data;
}

export async function fetchCategories(
    signal?: AbortSignal,
): Promise<CategoryView[]> {
    const payload = await request<{ data: CategoryView[] }>("/categories", {
        signal,
    });

    return payload.data;
}

export async function fetchLocations(
    signal?: AbortSignal,
): Promise<LocationView[]> {
    const payload = await request<{ data: LocationView[] }>("/locations", {
        signal,
    });

    return payload.data;
}

export async function createReport(
    input: CreateReportInput,
    photo?: File | null,
): Promise<ReportDetail> {
    /* A photo has to travel as multipart, so the JSON moves into a `data`
     * field and the file rides alongside it. Without a photo the plain JSON
     * body is smaller and stays the default. */
    if (photo) {
        const body = new FormData();

        body.set("data", JSON.stringify(input));
        body.set("photo", photo, photo.name);

        const uploaded = await request<{ data: ReportDetail }>("/reports", {
            method: "POST",
            body,
        });

        return uploaded.data;
    }

    const payload = await request<{ data: ReportDetail }>("/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
    });

    return payload.data;
}

export interface Account {
    id: string;
    displayName: string | null;
}

export function ssoLoginHref(
    next: "account" | "my-reports" | "report" | "found" = "account",
    point?: MapPoint | null,
) {
    const params = new URLSearchParams({ next });
    if ((next === "report" || next === "found") && point) {
        params.set("lng", point.longitude.toFixed(6));
        params.set("lat", point.latitude.toFixed(6));
    }
    return `${API_BASE_URL}/auth/login?${params}`;
}

export async function fetchAccount(
    signal?: AbortSignal,
): Promise<Account | null> {
    const payload = await request<{ data: Account | null }>("/auth/me", {
        signal,
    });
    return payload.data;
}

export function ssoLogoutHref() {
    return `${API_BASE_URL}/auth/logout`;
}
