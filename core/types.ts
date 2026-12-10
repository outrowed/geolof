import type { Category, Location, Report, ReportContact } from "@prisma/client";

/** A report row with its reference relations loaded. */
export type ReportWithRelations = Report & {
    category: Category;
    location: Location | null;
};

/** A report row with every relation the detail view needs. */
export type ReportWithContact = ReportWithRelations & {
    contact: ReportContact | null;
};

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

export interface PublicContact {
    method: ReportContact["method"];
    value: string;
}

export interface ReportSummaryView {
    id: string;
    reportType: Report["reportType"];
    status: "ACTIVE" | "COMPLETED";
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

export interface ReportDetailView extends ReportSummaryView {
    categoryOther: string | null;
    description: string;
    occurredAt: string | null;
    publicContact: PublicContact | null;
}

export interface ManagedReportView extends Omit<ReportDetailView, "status"> {
    status: Report["status"];
    retractionReason: string | null;
}

export interface OwnedReportSummaryView
    extends Omit<ReportSummaryView, "status"> {
    status: Report["status"];
}

export interface PaginationView {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface ReportPageView<T = ReportSummaryView> {
    data: T[];
    pagination: PaginationView;
}

/** Shape returned for every failed request. */
export interface ApiErrorBody {
    error: {
        code: string;
        message: string;
        details?: FieldIssue[];
    };
}

export interface FieldIssue {
    field: string;
    message: string;
}
