import { useEffect, useRef, useState } from "react";
import { type MapRef, Marker } from "react-map-gl/maplibre";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { CampusNavigation } from "../components/CampusNavigation";
import { GeoMap } from "../components/GeoMap";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import type { ReportSummary } from "../lib/api";
import { fetchMapReports } from "../lib/api";
import { campusName } from "../lib/campus-places";
import { formatDate } from "../lib/dates";
import { mapLink, osmLink, pointFromSearch } from "../lib/map-links";
import { mapHome, showCampus, showLandmark } from "../lib/map-settings";
import { reportTypeLabel } from "../lib/options";
import styles from "./MapPage.module.css";

export function MapPage() {
    const [params] = useSearchParams();
    const linked = pointFromSearch(params);
    const requestedId = params.get("report");
    const [reports, setReports] = useState<ReportSummary[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(requestedId);
    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        "loading",
    );
    const [request, setRequest] = useState(() => new AbortController());
    const [map, setMap] = useState<MapRef | null>(null);
    const lastButton = useRef<HTMLButtonElement | null>(null);
    const selected =
        reports.find(
            (report) =>
                report.id === selectedId &&
                report.latitude !== null &&
                report.longitude !== null,
        ) ?? null;
    const selectedPoint =
        selected && selected.latitude !== null && selected.longitude !== null
            ? { latitude: selected.latitude, longitude: selected.longitude }
            : null;
    const active = selectedPoint ?? linked;
    const initialView = linked ? { ...linked, zoom: 17 } : mapHome;

    useEffect(() => {
        document.title = "Peta · Geolof";
    }, []);

    useEffect(() => {
        setStatus("loading");

        fetchMapReports(request.signal)
            .then((nextReports) => {
                if (request.signal.aborted) return;
                setReports(nextReports);
                setStatus("ready");
            })
            .catch(() => {
                if (!request.signal.aborted) setStatus("error");
            });

        return () => request.abort();
    }, [request]);

    return (
        <div className={styles.map}>
            <div className={styles.viewer}>
                <GeoMap
                    key={params.toString()}
                    initialView={initialView}
                    onReady={setMap}
                >
                    {reports.map((report) =>
                        report.latitude !== null &&
                        report.longitude !== null ? (
                            <Marker
                                key={report.id}
                                longitude={report.longitude}
                                latitude={report.latitude}
                                anchor="bottom"
                            >
                                <button
                                    className={styles.pin}
                                    type="button"
                                    aria-label={`Pin: ${report.itemName}`}
                                    aria-pressed={selected?.id === report.id}
                                    onClick={(event) => {
                                        lastButton.current =
                                            event.currentTarget;
                                        setSelectedId(report.id);
                                    }}
                                >
                                    <span aria-hidden="true">!</span>
                                </button>
                            </Marker>
                        ) : null,
                    )}
                    {linked && !selected ? (
                        <Marker
                            longitude={linked.longitude}
                            latitude={linked.latitude}
                            anchor="bottom"
                        >
                            <span className={styles.pin} aria-hidden="true">
                                •
                            </span>
                        </Marker>
                    ) : null}
                </GeoMap>
            </div>
            <section className={`${surface.surface} ${styles.panel}`}>
                <h1>Peta barang hilang</h1>
                <p>{campusName}</p>
                <p>
                    {status === "loading"
                        ? "Memuat laporan…"
                        : status === "error"
                          ? "Laporan tidak dapat dimuat."
                          : `${reports.length} laporan memiliki titik lokasi.`}
                </p>
                {status === "error" ? (
                    <Notice role="alert" tone="danger">
                        Periksa koneksi lalu coba lagi.
                    </Notice>
                ) : null}
                <div className={styles.actions}>
                    <Button as={Link} to="/reports" size="sm" variant="ghost">
                        Daftar laporan
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        disabled={!map}
                        onClick={() => {
                            if (map) showCampus(map);
                        }}
                    >
                        Kembali ke kampus
                    </Button>
                    {status === "error" ? (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setRequest(new AbortController())}
                        >
                            Coba lagi
                        </Button>
                    ) : null}
                </div>
                <CampusNavigation
                    disabled={!map}
                    onPlace={(point) => {
                        if (map) showLandmark(map, point);
                    }}
                />
            </section>
            {active ? (
                <section
                    className={`${surface.surface} ${styles.details}`}
                    aria-labelledby="selected-location"
                >
                    <h2 id="selected-location">
                        {selected?.itemName ?? "Lokasi dari tautan"}
                    </h2>
                    {selected ? (
                        <>
                            <p>
                                {selected.locationArea}
                                {selected.locationDetail
                                    ? ` · ${selected.locationDetail}`
                                    : ""}
                            </p>
                            <p>
                                {reportTypeLabel(selected.reportType)} ·{" "}
                                {formatDate(selected.createdAt)}
                            </p>
                        </>
                    ) : null}
                    <p>
                        {active.latitude.toFixed(6)},{" "}
                        {active.longitude.toFixed(6)}
                    </p>
                    <div className={styles.actions}>
                        {selected ? (
                            <Button
                                as={Link}
                                to={`/report/${encodeURIComponent(selected.id)}`}
                                size="sm"
                                variant="blue"
                            >
                                Lihat laporan
                            </Button>
                        ) : null}
                        <Button
                            as="a"
                            href={osmLink(active)}
                            size="sm"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Buka di OpenStreetMap
                        </Button>
                        {selected && !linked ? (
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setSelectedId(null);
                                    lastButton.current?.focus();
                                }}
                            >
                                Tutup
                            </Button>
                        ) : null}
                    </div>
                    <label className={styles.share}>
                        Tautan lokasi (bukan isi laporan)
                        <input
                            readOnly
                            value={
                                new URL(mapLink(active), window.location.origin)
                                    .href
                            }
                            onFocus={(event) => event.currentTarget.select()}
                        />
                    </label>
                </section>
            ) : null}
        </div>
    );
}
