import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";
import {
    type MapRef,
    Map as MapView,
    NavigationControl,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { Button } from "./Button";
import type { GeoMapProps } from "./GeoMap";
import { Notice } from "./Notice";
import styles from "./OpenFreeMap.module.css";

const styleUrl = "https://tiles.openfreemap.org/styles/liberty";

export default function OpenFreeMap({
    initialView,
    onReady,
    onMoveStart,
    onPick,
    onContextPick,
    children,
    className,
    embedded,
}: GeoMapProps) {
    const ref = useRef<MapRef>(null);
    const [phase, setPhase] = useState<"loading" | "ready" | "failed">(
        "loading",
    );
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (phase !== "loading") return;
        const timer = window.setTimeout(() => setPhase("failed"), 15000);
        return () => window.clearTimeout(timer);
    }, [phase]);

    return (
        <section
            aria-label="Peta interaktif"
            className={[styles.map, className].filter(Boolean).join(" ")}
        >
            {phase !== "failed" ? (
                <MapView
                    key={attempt}
                    ref={ref}
                    initialViewState={initialView}
                    mapStyle={styleUrl}
                    workerUrl={workerUrl}
                    attributionControl={false}
                    renderWorldCopies={false}
                    maxZoom={20}
                    dragRotate={false}
                    pitchWithRotate={false}
                    touchPitch={false}
                    doubleClickZoom={!onPick}
                    scrollZoom={!embedded}
                    cursor={onPick ? "crosshair" : "grab"}
                    onLoad={() => {
                        setPhase("ready");
                        onReady?.(ref.current);
                    }}
                    onError={(event) => {
                        if (!event.target) {
                            onReady?.(null);
                            setPhase("failed");
                        }
                    }}
                    onMoveStart={onMoveStart}
                    onContextMenu={
                        onContextPick
                            ? ({ lngLat, point, originalEvent }) => {
                                  originalEvent.preventDefault();
                                  onContextPick(
                                      {
                                          longitude: lngLat.wrap().lng,
                                          latitude: lngLat.lat,
                                      },
                                      { x: point.x, y: point.y },
                                  );
                              }
                            : undefined
                    }
                    onClick={
                        onPick
                            ? ({ lngLat }) =>
                                  onPick({
                                      longitude: lngLat.wrap().lng,
                                      latitude: lngLat.lat,
                                  })
                            : undefined
                    }
                >
                    <NavigationControl
                        position="bottom-right"
                        showCompass={false}
                    />
                    {children}
                </MapView>
            ) : null}
            {phase === "loading" ? (
                <Notice className={styles.status} role="status">
                    Memuat peta…
                </Notice>
            ) : null}
            {phase === "failed" ? (
                <Notice className={styles.status} tone="danger" role="alert">
                    Peta tidak dapat dimuat. Periksa koneksi dan dukungan WebGL.
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            setAttempt((value) => value + 1);
                            setPhase("loading");
                        }}
                    >
                        Coba lagi
                    </Button>
                </Notice>
            ) : null}
            <div className={styles.attribution}>
                <a href="https://openfreemap.org/">OpenFreeMap</a>
                <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
                <a href="https://www.openstreetmap.org/copyright">
                    © OpenStreetMap contributors
                </a>
            </div>
        </section>
    );
}
