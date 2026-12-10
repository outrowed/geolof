import { useState } from "react";
import { Link } from "react-router-dom";
import type { OwnedReportSummary } from "../lib/api";
import { formatTimestamp } from "../lib/dates";
import { Badge, MetadataBadge } from "./Badge";
import styles from "./ReportCard.module.css";
import surface from "./Surface.module.css";

interface ReportCardProps {
    report: OwnedReportSummary;
    fromMyReports?: boolean;
}

export function ReportCard({ report, fromMyReports = false }: ReportCardProps) {
    const [imageFailed, setImageFailed] = useState(false);
    const hasPhoto = Boolean(report.imageUrl) && !imageFailed;

    return (
        <Link
            to={`/report/${encodeURIComponent(report.id)}`}
            state={fromMyReports ? { fromMyReports: true } : undefined}
            className={`${surface.surface} ${styles.card}`}
        >
            {!hasPhoto ? (
                <span
                    aria-hidden="true"
                    className={styles.accent}
                    data-lost={report.reportType === "LOST" ? "" : undefined}
                />
            ) : null}
            {hasPhoto ? (
                <div className={styles.media}>
                    <img
                        src={report.imageUrl ?? ""}
                        alt={`Foto ${report.itemName}`}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImageFailed(true)}
                    />
                    <Badge type={report.reportType} className={styles.badge} />
                </div>
            ) : null}

            <div className={styles.body}>
                {hasPhoto ? null : <Badge type={report.reportType} />}

                <h3 className={styles.title}>{report.itemName}</h3>

                <div className={styles.meta}>
                    <span>
                        {report.locationArea}
                        {report.locationDetail
                            ? ` · ${report.locationDetail}`
                            : ""}
                    </span>
                    <time dateTime={report.createdAt}>
                        {formatTimestamp(report.createdAt)}
                    </time>
                </div>

                <div className={styles.metadata}>
                    <MetadataBadge>{report.category.name}</MetadataBadge>
                    {report.status === "COMPLETED" ? (
                        <MetadataBadge>Selesai</MetadataBadge>
                    ) : null}
                    {report.status === "RETRACTED" ? (
                        <MetadataBadge>Ditarik</MetadataBadge>
                    ) : null}
                </div>
            </div>
        </Link>
    );
}
