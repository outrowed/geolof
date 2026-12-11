import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Input, Select } from "../components/Control";
import { Field } from "../components/Field";
import { ReportCard } from "../components/ReportCard";
import surface from "../components/Surface.module.css";
import type {
    CategoryView,
    OwnedReportSummary,
    Pagination,
    ReportStatus,
    ReportType,
} from "../lib/api";
import {
    ApiError,
    fetchCategories,
    fetchOwnedReports,
    fetchReports,
    ssoLoginHref,
} from "../lib/api";
import type { SelectOption } from "../lib/options";
import { REPORT_TYPES, toCategoryOptions } from "../lib/options";

import styles from "./ReportListPage.module.css";

interface Filters {
    q: string;
    type: ReportType | "";
    category: string;
    area: string;
    status: "" | ReportStatus;
}

const initialFilters: Filters = {
    q: "",
    type: "",
    category: "",
    area: "",
    status: "",
};

const PAGE_SIZE = 12;

/* Filters live in the URL so a filtered directory can be linked and survives a
 * reload. The owner view keeps its state local because its route is private. */
function filtersFromParams(params: URLSearchParams): Filters {
    const type = params.get("type");
    const status = params.get("status");

    return {
        q: params.get("q") ?? "",
        type: type === "LOST" || type === "FOUND" ? type : "",
        category: params.get("category") ?? "",
        area: params.get("area") ?? "",
        status:
            status === "ACTIVE" ||
            status === "COMPLETED" ||
            status === "RETRACTED"
                ? status
                : "",
    };
}

function paramsFromFilters(filters: Filters): URLSearchParams {
    const params = new URLSearchParams();

    if (filters.q) params.set("q", filters.q);
    if (filters.type) params.set("type", filters.type);
    if (filters.category) params.set("category", filters.category);
    if (filters.area) params.set("area", filters.area);
    if (filters.status) params.set("status", filters.status);

    return params;
}

export function ReportListPage({ ownerOnly = false }: { ownerOnly?: boolean }) {
    const [reports, setReports] = useState<OwnedReportSummary[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const [errorMessage, setErrorMessage] = useState("");
    const [sessionExpired, setSessionExpired] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const [filters, setFilters] = useState<Filters>(() =>
        ownerOnly ? initialFilters : filtersFromParams(searchParams),
    );
    const [categories, setCategories] = useState<CategoryView[]>([]);

    useEffect(() => {
        document.title = ownerOnly
            ? "Laporan saya · Geolof"
            : "Laporan · Geolof";
    }, [ownerOnly]);

    // Reference data drives the filter options, so it always matches the API.
    useEffect(() => {
        const controller = new AbortController();

        fetchCategories(controller.signal)
            .then((nextCategories) => {
                setCategories(nextCategories);
            })
            .catch(() => {
                // The listing still works without filter options.
            });

        return () => controller.abort();
    }, []);

    // Debounce typing so each keystroke does not hit the API.
    const [query, setQuery] = useState(() => filtersFromParams(searchParams).q);

    // Mirror the public filters into the URL so links and reloads keep them.
    useEffect(() => {
        if (ownerOnly) return;
        setSearchParams(paramsFromFilters(filters), { replace: true });
    }, [filters, ownerOnly, setSearchParams]);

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
                const requestFilters = {
                    q: filters.q,
                    type: filters.type,
                    category: filters.category,
                    area: filters.area,
                    page,
                    limit: PAGE_SIZE,
                } as const;
                const result = ownerOnly
                    ? await fetchOwnedReports(
                          {
                              ...requestFilters,
                              status: filters.status || undefined,
                          },
                          signal,
                      )
                    : await fetchReports(
                          {
                              ...requestFilters,
                              status:
                                  filters.status === "COMPLETED"
                                      ? "COMPLETED"
                                      : undefined,
                          },
                          signal,
                      );
                if (signal.aborted) return;

                setSessionExpired(false);
                setReports(result.data);
                setPagination(result.pagination);
                setStatus("ready");
            } catch (error: unknown) {
                if (signal.aborted) {
                    return;
                }

                const expired =
                    ownerOnly &&
                    error instanceof ApiError &&
                    error.status === 401;
                setSessionExpired(expired);
                setReports([]);
                setPagination(null);
                setErrorMessage(
                    expired
                        ? "Sesi berakhir. Masuk kembali untuk melihat laporanmu."
                        : error instanceof ApiError
                          ? error.message
                          : "Gagal memuat laporan.",
                );
                setStatus("error");
            }
        },
        [filters, page, ownerOnly],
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
                            <p className={styles.eyebrow}>
                                {ownerOnly ? "Akun Geolof" : "Direktori kampus"}
                            </p>
                            <h1>
                                {ownerOnly ? "Laporan saya" : "Semua laporan"}
                            </h1>
                            <p className={styles.heroSub}>
                                {ownerOnly
                                    ? "Lihat dan kelola laporan barang hilang dan temuan yang kamu buat."
                                    : "Telusuri laporan barang hilang dan temuan di seluruh Universitas Indonesia."}
                            </p>
                            <div className={styles.heroActions}>
                                <Button
                                    as={Link}
                                    to={ownerOnly ? "/new" : "/new?type=LOST"}
                                    variant={ownerOnly ? "light" : "red"}
                                >
                                    {ownerOnly
                                        ? "Buat laporan"
                                        : "Laporkan barang hilang"}
                                </Button>
                                <Button
                                    as={Link}
                                    to={ownerOnly ? "/account" : "/map"}
                                    variant="light"
                                >
                                    {ownerOnly
                                        ? "Kembali ke akun"
                                        : "Lihat peta"}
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
                <search
                    className={`${surface.surface} ${styles.filters}`}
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

                    <Field
                        name="filter-status"
                        label="Status"
                        hint={
                            ownerOnly
                                ? undefined
                                : "Laporan yang ditandai selesai disembunyikan dari tampilan default."
                        }
                    >
                        <Select
                            id="filter-status"
                            value={filters.status}
                            onChange={(event) =>
                                updateFilter("status", event.target.value)
                            }
                        >
                            <option value="">
                                {ownerOnly ? "Semua status" : "Aktif"}
                            </option>
                            {ownerOnly ? (
                                <option value="ACTIVE">Aktif</option>
                            ) : null}
                            <option value="COMPLETED">Selesai</option>
                            {ownerOnly ? (
                                <option value="RETRACTED">Ditarik</option>
                            ) : null}
                        </Select>
                    </Field>

                    <Field name="filter-area" label="Area">
                        <Input
                            id="filter-area"
                            type="text"
                            value={filters.area}
                            placeholder="mis. Gedung A, jalan, fakultas"
                            onChange={(event) =>
                                updateFilter("area", event.target.value)
                            }
                        />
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
                        {sessionExpired ? (
                            <Button
                                as="a"
                                href={ssoLoginHref("my-reports")}
                                variant="blue"
                            >
                                Masuk dengan SSO UI
                            </Button>
                        ) : (
                            <Button variant="blue" onClick={retry}>
                                Coba lagi
                            </Button>
                        )}
                    </div>
                ) : null}

                {status !== "error" && reports.length > 0 ? (
                    <ul className={styles.grid}>
                        {reports.map((report) => (
                            <li key={report.id} className={styles.gridItem}>
                                <ReportCard
                                    report={report}
                                    fromMyReports={ownerOnly}
                                />
                            </li>
                        ))}
                    </ul>
                ) : null}

                {status === "ready" && reports.length === 0 ? (
                    <div className={`${surface.surface} ${styles.empty}`}>
                        <h2>
                            {ownerOnly && !hasFilters
                                ? "Belum ada laporan"
                                : "Tidak ada laporan yang cocok"}
                        </h2>
                        <p>
                            {ownerOnly && !hasFilters
                                ? "Laporan yang kamu buat akan muncul di sini."
                                : "Coba kata kunci lain atau hapus filter. Jika barang belum terdaftar, kamu bisa membuat laporan."}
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
