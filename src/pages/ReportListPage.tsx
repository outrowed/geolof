import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Input, Select } from "../components/Control";
import { Field } from "../components/Field";
import { ReportCard } from "../components/ReportCard";
import surface from "../components/Surface.module.css";
import type {
    CategoryView,
    LocationView,
    Pagination,
    ReportSummary,
    ReportType,
} from "../lib/api";
import {
    ApiError,
    fetchCategories,
    fetchLocations,
    fetchReports,
} from "../lib/api";
import type { SelectOption } from "../lib/options";
import {
    REPORT_TYPES,
    toCategoryOptions,
    toLocationOptions,
} from "../lib/options";
import { mapLink, readPinnedReports } from "../lib/pinned-reports";
import styles from "./ReportListPage.module.css";

interface Filters {
    q: string;
    type: ReportType | "";
    category: string;
    location: string;
}

const initialFilters: Filters = {
    q: "",
    type: "",
    category: "",
    location: "",
};

const PAGE_SIZE = 12;

export function ReportListPage({ lostOnly = false }: { lostOnly?: boolean }) {
    const [pinnedReports] = useState(readPinnedReports);
    const [reports, setReports] = useState<ReportSummary[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const [errorMessage, setErrorMessage] = useState("");
    const [filters, setFilters] = useState<Filters>(initialFilters);
    const [categories, setCategories] = useState<CategoryView[]>([]);
    const [locations, setLocations] = useState<LocationView[]>([]);

    useEffect(() => {
        document.title = "Laporan · Geolof";
    }, []);

    // Reference data drives the filter options, so it always matches the API.
    useEffect(() => {
        const controller = new AbortController();

        Promise.all([
            fetchCategories(controller.signal),
            fetchLocations(controller.signal),
        ])
            .then(([nextCategories, nextLocations]) => {
                setCategories(nextCategories);
                setLocations(nextLocations);
            })
            .catch(() => {
                // The listing still works without filter options.
            });

        return () => controller.abort();
    }, []);

    // Debounce typing so each keystroke does not hit the API.
    const [query, setQuery] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setFilters((current) =>
                current.q === query ? current : { ...current, q: query },
            );
            setPage(1);
        }, 300);

        return () => clearTimeout(timer);
    }, [query]);

    /* Loads one page of results for the current filters and page. */
    const loadReports = useCallback(
        async (signal: AbortSignal) => {
            setStatus("loading");

            try {
                const result = await fetchReports(
                    {
                        q: filters.q,
                        type: lostOnly ? "LOST" : filters.type,
                        category: filters.category,
                        location: filters.location,
                        page,
                        limit: PAGE_SIZE,
                    },
                    signal,
                );

                setReports(result.data);
                setPagination(result.pagination);
                setStatus("ready");
            } catch (error: unknown) {
                if (signal.aborted) {
                    return;
                }

                setErrorMessage(
                    error instanceof ApiError
                        ? error.message
                        : "Gagal memuat laporan.",
                );
                setStatus("error");
            }
        },
        [filters, page, lostOnly],
    );

    useEffect(() => {
        const controller = new AbortController();

        void loadReports(controller.signal);

        return () => controller.abort();
    }, [loadReports]);

    const categoryOptions = useMemo(
        () => toCategoryOptions(categories),
        [categories],
    );
    const locationOptions = useMemo(
        () => toLocationOptions(locations),
        [locations],
    );

    /* The retry control re-issues the same request rather than changing state:
     * the filters and page are unchanged, so nothing would re-trigger the
     * effect above on its own. */
    const retry = useCallback(() => {
        void loadReports(new AbortController().signal);
    }, [loadReports]);

    const updateFilter = useCallback(
        (name: Exclude<keyof Filters, "q">, value: string) => {
            setFilters((current) => ({ ...current, [name]: value }));
            setPage(1);
        },
        [],
    );

    const resetFilters = useCallback(() => {
        setFilters(initialFilters);
        setQuery("");
        setPage(1);
    }, []);

    const hasFilters = Object.values(filters).some(Boolean);
    const totalItems = pagination?.totalItems ?? 0;
    const shownCount = reports.length;

    return (
        <>
            <section className={styles.hero}>
                <Container>
                    <div className={styles.heroInner}>
                        <div>
                            <p className={styles.eyebrow}>Direktori kampus</p>
                            <h1>
                                {lostOnly
                                    ? "Daftar barang hilang"
                                    : "Semua laporan"}
                            </h1>
                            <p className={styles.heroSub}>
                                {lostOnly
                                    ? "Telusuri barang yang dilaporkan hilang di Fasilkom UI."
                                    : "Telusuri laporan barang hilang dan temuan di Fasilkom UI."}
                            </p>
                            <div className={styles.heroActions}>
                                <Button as={Link} to="/new/pin" variant="red">
                                    Laporkan barang hilang
                                </Button>
                                <Button as={Link} to="/map" variant="light">
                                    Lihat peta
                                </Button>
                            </div>
                        </div>

                        <ul className={styles.stats}>
                            <li className={styles.stat}>
                                <span className={styles.statNum}>
                                    {totalItems}
                                </span>
                                <span className={styles.statLabel}>
                                    Total laporan
                                </span>
                            </li>
                            <li className={styles.stat}>
                                <span className={styles.statNum}>
                                    {shownCount}
                                </span>
                                <span className={styles.statLabel}>
                                    Di halaman ini
                                </span>
                            </li>
                        </ul>
                    </div>
                </Container>
            </section>

            <Container>
                {pinnedReports.length > 0 ? (
                    <section
                        className={`${surface.surface} ${styles.localReports}`}
                        aria-labelledby="local-report-heading"
                    >
                        <h2 id="local-report-heading">
                            Laporan berpin di browser ini
                        </h2>
                        <ul>
                            {pinnedReports.map((report) => (
                                <li key={report.id}>
                                    <Link
                                        to={`${mapLink(report)}&report=${encodeURIComponent(report.id)}`}
                                    >
                                        {report.title}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                ) : null}
                <search
                    className={`${surface.surface} ${styles.filters}${lostOnly ? ` ${styles.lostFilters}` : ""}`}
                    aria-label="Filter laporan"
                >
                    <Field
                        name="filter-search"
                        label="Cari nama barang"
                        className={styles.search}
                    >
                        <Input
                            id="filter-search"
                            type="search"
                            value={query}
                            placeholder="mis. dompet hitam, charger laptop…"
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </Field>

                    {!lostOnly ? (
                        <Field name="filter-type" label="Jenis laporan">
                            <Select
                                id="filter-type"
                                value={filters.type}
                                onChange={(event) =>
                                    updateFilter("type", event.target.value)
                                }
                            >
                                <option value="">Semua jenis</option>
                                {REPORT_TYPES.map((type) => (
                                    <option key={type.value} value={type.value}>
                                        {type.label}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    ) : null}

                    <Field name="filter-category" label="Kategori">
                        <Select
                            id="filter-category"
                            value={filters.category}
                            onChange={(event) =>
                                updateFilter("category", event.target.value)
                            }
                        >
                            <option value="">Semua kategori</option>
                            {categoryOptions.map((option: SelectOption) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </Select>
                    </Field>

                    <Field name="filter-location" label="Lokasi">
                        <Select
                            id="filter-location"
                            value={filters.location}
                            onChange={(event) =>
                                updateFilter("location", event.target.value)
                            }
                        >
                            <option value="">Semua lokasi</option>
                            {locationOptions.map((option: SelectOption) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </Select>
                    </Field>

                    <Button
                        variant="ghost"
                        size="sm"
                        className={styles.reset}
                        onClick={resetFilters}
                        disabled={!hasFilters}
                    >
                        Atur ulang
                    </Button>
                </search>

                <div className={styles.resultsBar}>
                    <p className={styles.resultCount} aria-live="polite">
                        {status === "loading"
                            ? "Memuat laporan…"
                            : `Menampilkan ${shownCount} dari ${totalItems} laporan`}
                    </p>
                </div>

                {status === "error" ? (
                    <div className={`${surface.surface} ${styles.empty}`}>
                        <h2>Gagal memuat laporan</h2>
                        <p role="alert">{errorMessage}</p>
                        <Button variant="blue" onClick={retry}>
                            Coba lagi
                        </Button>
                    </div>
                ) : null}

                {status !== "error" && reports.length > 0 ? (
                    <ul className={styles.grid}>
                        {reports.map((report) => (
                            <li key={report.id} className={styles.gridItem}>
                                <ReportCard report={report} />
                            </li>
                        ))}
                    </ul>
                ) : null}

                {status === "ready" && reports.length === 0 ? (
                    <div className={`${surface.surface} ${styles.empty}`}>
                        <h2>Tidak ada laporan yang cocok</h2>
                        <p>
                            Coba kata kunci lain atau hapus filter. Jika barang
                            belum terdaftar, kamu bisa membuat laporan.
                        </p>
                        <Button as={Link} to="/new" variant="blue">
                            Laporkan barang
                        </Button>
                    </div>
                ) : null}

                {pagination && pagination.totalPages > 1 ? (
                    <nav className={styles.paginationBar} aria-label="Paginasi">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={!pagination.hasPreviousPage}
                            onClick={() => setPage((current) => current - 1)}
                        >
                            Sebelumnya
                        </Button>
                        <span>
                            Halaman {pagination.page} dari{" "}
                            {pagination.totalPages}
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={!pagination.hasNextPage}
                            onClick={() => setPage((current) => current + 1)}
                        >
                            Berikutnya
                        </Button>
                    </nav>
                ) : null}
            </Container>
        </>
    );
}
