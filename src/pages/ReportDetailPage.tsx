import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Textarea } from "../components/Control";
import { Field } from "../components/Field";
import layout from "../components/Layout.module.css";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import type { ManagedReport, ReportDetail } from "../lib/api";
import {
    ApiError,
    fetchManagedReport,
    fetchReport,
    updateReportStatus,
} from "../lib/api";
import { contactHref } from "../lib/contact";
import { formatDate, formatTimestamp } from "../lib/dates";
import { mapLink } from "../lib/map-links";
import { contactOf, reportTypeLabel } from "../lib/options";
import styles from "./ReportDetailPage.module.css";

export function ReportDetailPage() {
    const { id } = useParams<{ id: string }>();
    return <ReportDetailView key={id} id={id} />;
}

function ReportDetailView({ id }: { id: string | undefined }) {
    const { state } = useLocation();
    const fromMyReports = state?.fromMyReports === true;
    const directory = fromMyReports ? "/account/reports" : "/reports";
    const backLabel = fromMyReports
        ? "Kembali ke laporan saya"
        : "Kembali ke semua laporan";
    const [report, setReport] = useState<ReportDetail | ManagedReport | null>(
        null,
    );
    const [managed, setManaged] = useState<ManagedReport | null>(null);
    const [reason, setReason] = useState("");
    const [actionError, setActionError] = useState("");
    const [savingStatus, setSavingStatus] = useState(false);
    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const [message, setMessage] = useState("");

    useEffect(() => {
        if (!id) {
            setStatus("error");
            setMessage("Tautan laporan tidak valid.");

            return;
        }

        const controller = new AbortController();

        setStatus("loading");

        fetchReport(id, controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return;
                setReport(result);
                setStatus("ready");
                void fetchManagedReport(id, controller.signal)
                    .then((owned) => {
                        if (!controller.signal.aborted) setManaged(owned);
                    })
                    .catch(() => {});
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                if (error instanceof ApiError && error.status === 404) {
                    void fetchManagedReport(id, controller.signal)
                        .then((owned) => {
                            if (controller.signal.aborted) return;
                            setManaged(owned);
                            setReport(owned);
                            setStatus("ready");
                        })
                        .catch(() => {
                            if (controller.signal.aborted) return;
                            setStatus("error");
                            setMessage(
                                "Laporan ini tidak ditemukan atau sudah dihapus.",
                            );
                        });
                    return;
                }
                setStatus("error");
                setMessage("Gagal memuat laporan. Coba lagi nanti.");
            });

        return () => controller.abort();
    }, [id]);

    useEffect(() => {
        document.title = report
            ? `${report.itemName} · Geolof`
            : "Laporan tidak ditemukan · Geolof";
    }, [report]);

    if (status === "loading") {
        return (
            <Container narrow>
                <Link to={directory} className={layout.backLink}>
                    ← {backLabel}
                </Link>
                <p className={styles.loading}>Memuat laporan…</p>
            </Container>
        );
    }

    if (status === "error" || !report) {
        return (
            <Container narrow>
                <Link to={directory} className={layout.backLink}>
                    ← {backLabel}
                </Link>

                <div className={`${surface.surface} ${styles.empty}`}>
                    <h2>Laporan tidak ditemukan</h2>
                    <p>{message}</p>
                    <Button as={Link} to={directory} variant="blue">
                        {fromMyReports
                            ? "Lihat laporan saya"
                            : "Lihat semua laporan"}
                    </Button>
                </div>
            </Container>
        );
    }

    const contact = contactOf(report.publicContact?.method);
    const action = report.publicContact
        ? contactHref(report.publicContact.method, report.publicContact.value)
        : "";

    async function setLifecycle(next: "ACTIVE" | "COMPLETED" | "RETRACTED") {
        if (!id || savingStatus) return;
        setActionError("");
        setSavingStatus(true);
        try {
            const updated = await updateReportStatus(
                id,
                next,
                next === "RETRACTED" ? reason : undefined,
            );
            setManaged(updated);
            setReport(updated);
            setReason("");
        } catch (error: unknown) {
            setActionError(
                error instanceof ApiError
                    ? error.message
                    : "Gagal mengubah status laporan.",
            );
        } finally {
            setSavingStatus(false);
        }
    }

    const info: Array<{ label: string; value: string }> = [
        { label: "Kategori", value: report.category.name },
        { label: "Area", value: report.locationArea },
    ];

    if (report.locationDetail) {
        info.push({
            label: "Detail ruangan / sublokasi",
            value: report.locationDetail,
        });
    }

    info.push({
        label: "Dilaporkan",
        value: formatTimestamp(report.createdAt),
    });

    if (report.occurredAt) {
        info.push({
            label:
                report.reportType === "LOST"
                    ? "Tanggal hilang"
                    : "Tanggal ditemukan",
            value: formatDate(report.occurredAt),
        });
    }

    return (
        <Container narrow>
            <Link to={directory} className={layout.backLink}>
                ← {backLabel}
            </Link>

            <article className={`${surface.surface} ${styles.card}`}>
                {report.imageUrl ? (
                    <div className={styles.media}>
                        <img
                            src={report.imageUrl}
                            alt={`Foto ${report.itemName}`}
                        />
                    </div>
                ) : null}

                <div className={styles.body}>
                    {report.status === "COMPLETED" ? (
                        <p role="status">Laporan ini telah ditandai selesai.</p>
                    ) : null}
                    {managed?.status === "RETRACTED" ? (
                        <p role="status">
                            Laporan ini ditarik. Alasan (hanya terlihat oleh
                            pemilik): {managed.retractionReason}
                        </p>
                    ) : null}
                    <div className={styles.head}>
                        <Badge type={report.reportType} />
                        <h1>{report.itemName}</h1>
                    </div>

                    <p className={styles.typeNote}>
                        {reportTypeLabel(report.reportType)}
                    </p>

                    {managed ? (
                        <section
                            className={styles.ownerPanel}
                            aria-labelledby="owner-heading"
                        >
                            <h2 id="owner-heading">Kelola laporan ini</h2>
                            <div className={styles.ownerActions}>
                                <Button
                                    as={Link}
                                    to={`/new?edit=${encodeURIComponent(managed.id)}`}
                                    state={
                                        fromMyReports
                                            ? { fromMyReports: true }
                                            : undefined
                                    }
                                >
                                    Edit laporan
                                </Button>
                                <Button
                                    variant="ghost"
                                    disabled={savingStatus}
                                    onClick={() =>
                                        void setLifecycle(
                                            managed.status === "ACTIVE"
                                                ? "COMPLETED"
                                                : "ACTIVE",
                                        )
                                    }
                                >
                                    {managed.status === "ACTIVE"
                                        ? "Tandai selesai"
                                        : managed.status === "COMPLETED"
                                          ? "Aktifkan kembali"
                                          : "Pulihkan laporan"}
                                </Button>
                            </div>
                            {managed.status !== "RETRACTED" ? (
                                <form
                                    className={styles.retraction}
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        if (reason.trim().length >= 3)
                                            void setLifecycle("RETRACTED");
                                    }}
                                >
                                    <Field
                                        name="retraction-reason"
                                        label="Alasan penarikan"
                                        required
                                        hint="Hanya kamu yang dapat melihat alasan ini."
                                    >
                                        <Textarea
                                            rows={3}
                                            value={reason}
                                            maxLength={500}
                                            minLength={3}
                                            required
                                            onChange={(event) =>
                                                setReason(event.target.value)
                                            }
                                        />
                                    </Field>
                                    <Button
                                        type="submit"
                                        variant="red"
                                        disabled={
                                            savingStatus ||
                                            reason.trim().length < 3
                                        }
                                    >
                                        Tarik laporan
                                    </Button>
                                </form>
                            ) : null}
                            {actionError ? (
                                <Notice role="alert" tone="danger">
                                    {actionError}
                                </Notice>
                            ) : null}
                        </section>
                    ) : null}

                    <dl className={styles.infoGrid}>
                        {info.map((item) => (
                            <div key={item.label} className={styles.info}>
                                <dt>{item.label}</dt>
                                <dd>{item.value}</dd>
                            </div>
                        ))}
                    </dl>

                    {typeof report.latitude === "number" &&
                    typeof report.longitude === "number" ? (
                        <p className={styles.mapLink}>
                            <Link
                                to={mapLink({
                                    longitude: report.longitude,
                                    latitude: report.latitude,
                                })}
                            >
                                Lihat titik lokasi di peta
                            </Link>
                        </p>
                    ) : null}

                    <h2 className={styles.sectionTitle}>Deskripsi</h2>
                    <p className={styles.description}>{report.description}</p>

                    {report.categoryOther ? (
                        <p className={styles.categoryOther}>
                            Kategori lain: {report.categoryOther}
                        </p>
                    ) : null}

                    <div className={styles.contactPanel}>
                        <div>
                            <div className={styles.contactLabel}>
                                Kontak via {contact.label}
                            </div>
                            <div className={styles.contactValue}>
                                {report.publicContact?.value ??
                                    "Tidak tersedia"}
                            </div>
                            <p className={styles.note}>
                                {report.reportType === "LOST"
                                    ? "Menemukan barang ini? Silakan hubungi pelapor."
                                    : "Apakah ini barangmu? Jelaskan detail yang hanya diketahui pemiliknya."}
                            </p>
                        </div>

                        {action ? (
                            <Button
                                as="a"
                                href={action}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="red"
                            >
                                Buka {contact.label}
                            </Button>
                        ) : null}
                    </div>
                </div>
            </article>
        </Container>
    );
}
