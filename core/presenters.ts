import type { Category, Location } from "@prisma/client";
import type {
    CategoryView,
    LocationView,
    ReportDetailView,
    ReportSummaryView,
    ReportWithContact,
    ReportWithRelations,
} from "./types.js";

function toCategory(category: Category): CategoryView {
    return {
        id: category.id,
        slug: category.slug,
        name: category.name,
    };
}

function toLocation(location: Location): LocationView {
    return {
        id: location.id,
        slug: location.slug,
        name: location.name,
    };
}

export function toReportSummary(
    report: ReportWithRelations,
): ReportSummaryView {
    return {
        id: report.id,
        reportType: report.reportType,
        status: report.status === "COMPLETED" ? "COMPLETED" : "ACTIVE",
        itemName: report.itemName,
        category: toCategory(report.category),
        location: report.location ? toLocation(report.location) : null,
        locationArea:
            report.locationArea ??
            report.location?.name ??
            "Lokasi tidak tersedia",
        locationDetail: report.locationDetail,
        latitude: report.latitude,
        longitude: report.longitude,
        imageUrl: report.imageKey
            ? `/api/v1/reports/${report.id}/photo/${report.imageKey}`
            : report.imageUrl,
        createdAt: report.createdAt.toISOString(),
    };
}

export function toReportDetail(report: ReportWithContact): ReportDetailView {
    return {
        ...toReportSummary(report),
        categoryOther: report.categoryOther,
        description: report.description,
        occurredAt: report.occurredAt ? report.occurredAt.toISOString() : null,
        publicContact: report.contact
            ? { method: report.contact.method, value: report.contact.value }
            : null,
    };
}

export function toManagedReport(report: ReportWithContact) {
    return {
        ...toReportDetail(report),
        status: report.status,
        retractionReason: report.retractionReason,
    };
}

export function toCategoryList(categories: Category[]): CategoryView[] {
    return categories.map(toCategory);
}

export function toLocationList(locations: Location[]): LocationView[] {
    return locations.map(toLocation);
}
