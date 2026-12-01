import { useEffect, useRef, useState } from "react";
import { type MapRef, Marker } from "react-map-gl/maplibre";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { CampusNavigation } from "../components/CampusNavigation";
import { GeoMap } from "../components/GeoMap";
import surface from "../components/Surface.module.css";
import { campusName } from "../lib/campus-places";
import { mapHome, showCampus, showLandmark } from "../lib/map-settings";
import {
    mapLink,
    osmLink,
    type PinnedReport,
    pointFromSearch,
    readPinnedReports,
} from "../lib/pinned-reports";
import styles from "./MapPage.module.css";

export function MapPage() {
    const [params] = useSearchParams();
    const linked = pointFromSearch(params);
    const reportId = params.get("report");
    const [reports] = useState(readPinnedReports);
    const [selected, setSelected] = useState<PinnedReport | null>(
        () => reports.find((report) => report.id === reportId) ?? null,
    );
    const [map, setMap] = useState<MapRef | null>(null);
    const lastButton = useRef<HTMLButtonElement | null>(null);
    const active = selected ?? linked;
    const initialView = linked ? { ...linked, zoom: 17 } : mapHome;

    useEffect(() => {
        document.title = "Peta · Geolof";
    }, []);

    return (
        <div className={styles.map}>
            <div className={styles.viewer}>
                <GeoMap
                    key={params.toString()}
                    initialView={initialView}
                    onReady={setMap}
                >
                    {reports.map((report) => (
                        <Marker
                            key={report.id}
                            longitude={report.longitude}
                            latitude={report.latitude}
                            anchor="bottom"
                        >
                            <button
                                className={styles.pin}
                                type="button"
                                aria-label={`Pin: ${report.title}`}
                                aria-pressed={selected?.id === report.id}
                                onClick={(event) => {
                                    lastButton.current = event.currentTarget;
                                    setSelected(report);
                                }}
                            >
                                <span aria-hidden="true">!</span>
                            </button>
                        </Marker>
                    ))}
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
                <p>{reports.length} laporan tersimpan di browser ini.</p>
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
                        {selected?.title ?? "Lokasi dari tautan"}
                    </h2>
                    {selected?.description ? (
                        <p>{selected.description}</p>
                    ) : null}
                    <p>
                        {active.latitude.toFixed(6)},{" "}
                        {active.longitude.toFixed(6)}
                    </p>
                    <div className={styles.actions}>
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
                                    setSelected(null);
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
