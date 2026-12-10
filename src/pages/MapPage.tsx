import { useCallback, useEffect, useRef, useState } from "react";
import { type MapRef, Marker } from "react-map-gl/maplibre";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { GeoMap } from "../components/GeoMap";
import { MapCategoryIcon } from "../components/MapCategoryIcon";
import { MapContextMenu } from "../components/MapContextMenu";
import { MapOverlay, type ScreenPoint } from "../components/MapOverlay";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import type { ReportSummary } from "../lib/api";
import { fetchMapReports } from "../lib/api";
import { campusName } from "../lib/campus-places";
import { formatTimestamp } from "../lib/dates";
import {
    type MapPoint,
    mapLink,
    osmLink,
    pointFromSearch,
} from "../lib/map-links";
import { mapHome, showCampus } from "../lib/map-settings";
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
    const requestRef = useRef<AbortController | null>(null);
    const mapElement = useRef<HTMLDivElement>(null);
    const [anchor, setAnchor] = useState<ScreenPoint | null>(null);
    const [map, setMap] = useState<MapRef | null>(null);
    const [menu, setMenu] = useState<{
        point: MapPoint;
        anchor: ScreenPoint;
    } | null>(null);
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

    const load = useCallback(() => {
        requestRef.current?.abort();
        const request = new AbortController();
        requestRef.current = request;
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
    }, []);

    useEffect(() => {
        load();
        return () => requestRef.current?.abort();
    }, [load]);

    const details = active ? (
        <>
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
                        <time dateTime={selected.createdAt}>
                            {formatTimestamp(selected.createdAt)}
                        </time>
                    </p>
                </>
            ) : null}
            <p>
                {active.latitude.toFixed(6)}, {active.longitude.toFixed(6)}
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
            </div>
            <label className={styles.share}>
                Tautan lokasi (bukan isi laporan)
                <input
                    readOnly
                    value={
                        new URL(mapLink(active), window.location.origin).href
                    }
                    onFocus={(event) => event.currentTarget.select()}
                />
            </label>
        </>
    ) : null;

    useEffect(() => {
        if (!map) return;
        const canvas = map.getCanvas();
        function openMenu(event: KeyboardEvent) {
            if (
                event.key !== "ContextMenu" &&
                !(event.shiftKey && event.key === "F10")
            )
                return;
            event.preventDefault();
            if (!map) return;
            const { clientWidth, clientHeight } = map.getContainer();
            const anchor = { x: clientWidth / 2, y: clientHeight / 2 };
            const point = map.unproject([anchor.x, anchor.y]).wrap();
            setSelectedId(null);
            setMenu({
                point: { longitude: point.lng, latitude: point.lat },
                anchor,
            });
        }
        canvas.addEventListener("keydown", openMenu);
        return () => canvas.removeEventListener("keydown", openMenu);
    }, [map]);

    return (
        <div className={styles.map} ref={mapElement}>
            <div className={styles.viewer}>
                <GeoMap
                    key={params.toString()}
                    initialView={initialView}
                    onReady={setMap}
                    onMoveStart={() => {
                        setSelectedId(null);
                        setAnchor(null);
                        setMenu(null);
                    }}
                    onContextPick={(point, anchor) => {
                        setSelectedId(null);
                        setMenu({ point, anchor });
                    }}
                >
                    {menu ? (
                        <Marker
                            longitude={menu.point.longitude}
                            latitude={menu.point.latitude}
                            style={{ pointerEvents: "none", zIndex: 2 }}
                        >
                            <span
                                className={styles.contextPoint}
                                data-map-point="context"
                                aria-hidden="true"
                            />
                        </Marker>
                    ) : null}
                    {linked && !selected ? (
                        <Marker
                            longitude={linked.longitude}
                            latitude={linked.latitude}
                            style={{ pointerEvents: "none" }}
                        >
                            <span
                                className={styles.referencePoint}
                                data-map-point="reference"
                                aria-hidden="true"
                            />
                        </Marker>
                    ) : null}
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
                                    data-type={report.reportType}
                                    aria-pressed={selected?.id === report.id}
                                    onClick={(event) => {
                                        const pin =
                                            event.currentTarget.getBoundingClientRect();
                                        const viewport =
                                            mapElement.current?.getBoundingClientRect();
                                        if (!viewport) return;
                                        setMenu(null);
                                        setAnchor({
                                            x:
                                                pin.left +
                                                pin.width / 2 -
                                                viewport.left,
                                            y: pin.top - viewport.top,
                                        });
                                        lastButton.current =
                                            event.currentTarget;
                                        setSelectedId(report.id);
                                    }}
                                >
                                    <MapCategoryIcon
                                        category={report.category.slug}
                                    />
                                </button>
                            </Marker>
                        ) : null,
                    )}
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
                        <Button size="sm" variant="ghost" onClick={load}>
                            Coba lagi
                        </Button>
                    ) : null}
                </div>
            </section>
            <p className={styles.mapHint}>
                Klik kanan / tekan lama · Shift+F10
            </p>
            {menu ? (
                <MapContextMenu
                    point={menu.point}
                    anchor={menu.anchor}
                    onDismiss={(restoreFocus) => {
                        setMenu(null);
                        if (restoreFocus)
                            map?.getCanvas().focus({ preventScroll: true });
                    }}
                />
            ) : null}
            {active && !menu ? (
                selected && anchor ? (
                    <MapOverlay
                        anchor={anchor}
                        label={selected.itemName}
                        onDismiss={(restoreFocus) => {
                            setSelectedId(null);
                            setAnchor(null);
                            if (restoreFocus) lastButton.current?.focus();
                        }}
                    >
                        <div className={styles.popupContent}>{details}</div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setSelectedId(null);
                                setAnchor(null);
                                lastButton.current?.focus();
                            }}
                        >
                            Tutup
                        </Button>
                    </MapOverlay>
                ) : (
                    <section
                        className={`${surface.surface} ${styles.details}`}
                        aria-labelledby="selected-location"
                    >
                        {details}
                    </section>
                )
            ) : null}
        </div>
    );
}
