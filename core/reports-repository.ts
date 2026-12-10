import type { Category, Location, Prisma } from "@prisma/client";
import { prisma } from "./db.js";
import {
    toCategoryList,
    toLocationList,
    toManagedReport,
    toReportDetail,
    toReportSummary,
} from "./presenters.js";
import type {
    CategoryView,
    LocationView,
    ManagedReportView,
    OwnedReportSummaryView,
    ReportDetailView,
    ReportPageView,
} from "./types.js";
import type {
    CreateReportInput,
    ListOwnedReportsQuery,
    ListReportsQuery,
    UpdateReportStatusInput,
} from "./validation.js";

const reportInclude = {
    category: true,
    location: true,
} satisfies Prisma.ReportInclude;

const reportDetailInclude = {
    ...reportInclude,
    contact: true,
} satisfies Prisma.ReportInclude;

export function findCategories(): Promise<CategoryView[]> {
    return prisma.category
        .findMany({ orderBy: { name: "asc" } })
        .then(toCategoryList);
}

export function findLocations(): Promise<LocationView[]> {
    return prisma.location
        .findMany({ orderBy: { name: "asc" } })
        .then(toLocationList);
}

function buildReportFilter({
    q,
    type,
    category,
    area,
    location,
    hasCoordinates,
}: ListOwnedReportsQuery): Prisma.ReportWhereInput {
    return {
        ...(type ? { reportType: type } : {}),
        ...(q ? { itemName: { contains: q, mode: "insensitive" } } : {}),
        ...(category ? { category: { slug: category } } : {}),
        ...(area
            ? { locationArea: { contains: area, mode: "insensitive" } }
            : {}),
        ...(location ? { location: { slug: location } } : {}),
        ...(hasCoordinates
            ? { latitude: { not: null }, longitude: { not: null } }
            : {}),
    };
}

export function findReportPage(
    query: ListReportsQuery,
): Promise<ReportPageView> {
    const where = {
        ...buildReportFilter(query),
        status: query.status ?? "ACTIVE",
    };
    return readReportPage(query, where, toReportSummary);
}

export function findOwnedReportPage(
    query: ListOwnedReportsQuery,
    ownerId: string,
): Promise<ReportPageView<OwnedReportSummaryView>> {
    const where = {
        ...buildReportFilter(query),
        ownerId,
        ...(query.status ? { status: query.status } : {}),
    };
    return readReportPage(query, where, (report) => ({
        ...toReportSummary(report),
        status: report.status,
    }));
}

async function readReportPage<T>(
    { page, limit }: Pick<ListReportsQuery, "page" | "limit">,
    where: Prisma.ReportWhereInput,
    present: (
        report: Prisma.ReportGetPayload<{ include: typeof reportInclude }>,
    ) => T,
): Promise<ReportPageView<T>> {
    const [totalItems, reports] = await prisma.$transaction([
        prisma.report.count({ where }),
        prisma.report.findMany({
            where,
            include: reportInclude,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    return {
        data: reports.map(present),
        pagination: {
            page,
            limit,
            totalItems,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
        },
    };
}

export function findReportById(id: string): Promise<ReportDetailView | null> {
    return prisma.report
        .findFirst({
            where: { id, status: { not: "RETRACTED" } },
            include: reportDetailInclude,
        })
        .then((report) => (report ? toReportDetail(report) : null));
}

export async function findOwnedReport(
    id: string,
    ownerId: string,
): Promise<ManagedReportView | null> {
    const report = await prisma.report.findFirst({
        where: { id, ownerId },
        include: reportDetailInclude,
    });

    return report ? toManagedReport(report) : null;
}

export async function updateOwnedReport(
    id: string,
    ownerId: string,
    input: CreateReportInput,
    imageKey?: string,
): Promise<{
    report: ManagedReportView;
    previousImageKey: string | null;
} | null> {
    return prisma.$transaction(async (tx) => {
        // Serialize replacements so concurrent edits remove only the file they superseded.
        const [existing] = await tx.$queryRaw<
            Array<{ imageKey: string | null }>
        >`
        SELECT image_key AS "imageKey" FROM reports
        WHERE id = ${id}::uuid AND owner_id = ${ownerId}::uuid FOR UPDATE
    `;
        if (!existing) return null;

        const report = await tx.report.update({
            where: { id, ownerId },
            data: {
                reportType: input.reportType,
                itemName: input.itemName,
                categoryId: input.categoryId,
                ...(input.categoryOther !== undefined
                    ? { categoryOther: input.categoryOther ?? null }
                    : {}),
                description: input.description,
                ...(input.locationArea !== undefined
                    ? { locationArea: input.locationArea }
                    : {}),
                ...(input.locationId !== undefined
                    ? { locationId: input.locationId }
                    : {}),
                ...(input.locationDetail !== undefined
                    ? { locationDetail: input.locationDetail }
                    : {}),
                ...(input.latitude !== undefined
                    ? { latitude: input.latitude }
                    : {}),
                ...(input.longitude !== undefined
                    ? { longitude: input.longitude }
                    : {}),
                ...(input.occurredAt !== undefined
                    ? {
                          occurredAt: input.occurredAt
                              ? new Date(input.occurredAt)
                              : null,
                      }
                    : {}),
                ...(imageKey
                    ? { imageKey, imageUrl: null, imagePublicId: null }
                    : {}),
                contact: {
                    upsert: {
                        create: {
                            method: input.contact.method,
                            value: input.contact.value,
                        },
                        update: {
                            method: input.contact.method,
                            value: input.contact.value,
                        },
                    },
                },
            },
            include: reportDetailInclude,
        });

        return {
            report: toManagedReport(report),
            previousImageKey: existing.imageKey,
        };
    });
}

export async function updateOwnedReportStatus(
    id: string,
    ownerId: string,
    input: UpdateReportStatusInput,
): Promise<ManagedReportView | null> {
    const existing = await prisma.report.findFirst({ where: { id, ownerId } });

    if (!existing) return null;

    const report = await prisma.report.update({
        where: { id, ownerId },
        data: {
            status: input.status,
            retractionReason:
                input.status === "RETRACTED" ? input.reason : null,
        },
        include: reportDetailInclude,
    });

    return toManagedReport(report);
}

export function findCategoryById(id: string): Promise<Category | null> {
    return prisma.category.findUnique({ where: { id } });
}

export function findLocationById(id: string): Promise<Location | null> {
    return prisma.location.findUnique({ where: { id } });
}

export async function createReport(
    input: CreateReportInput,
    ownerId: string,
    imageKey: string | null = null,
): Promise<ReportDetailView> {
    const report = await prisma.report.create({
        data: {
            ownerId,
            reportType: input.reportType,
            itemName: input.itemName,
            categoryId: input.categoryId,
            categoryOther: input.categoryOther ?? null,
            description: input.description,
            locationArea: input.locationArea,
            locationId: input.locationId ?? null,
            locationDetail: input.locationDetail ?? null,
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
            occurredAt: input.occurredAt ? new Date(input.occurredAt) : null,
            imageKey,
            contact: {
                create: {
                    method: input.contact.method,
                    value: input.contact.value,
                },
            },
        },
        include: reportDetailInclude,
    });

    return toReportDetail(report);
}

export function countReports(): Promise<number> {
    return prisma.report.count();
}

export function findReportPhoto(id: string, imageKey: string) {
    return prisma.report.findUnique({
        where: { id, imageKey },
        select: { status: true, ownerId: true },
    });
}

export async function isPhotoReferenced(imageKey: string) {
    return Boolean(
        await prisma.report.findUnique({
            where: { imageKey },
            select: { id: true },
        }),
    );
}
