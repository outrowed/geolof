import { lazy, type ReactNode, Suspense } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import type { MapPoint } from "../lib/pinned-reports";
import { Notice } from "./Notice";

export interface MapView extends MapPoint {
    zoom: number;
}

export interface GeoMapProps {
    initialView: MapView;
    onReady?: (map: MapRef | null) => void;
    onPick?: (point: MapPoint) => void;
    children?: ReactNode;
    className?: string;
    embedded?: boolean;
}

const OpenFreeMap = lazy(() => import("./OpenFreeMap"));

export function GeoMap(props: GeoMapProps) {
    return (
        <Suspense fallback={<Notice role="status">Memuat peta…</Notice>}>
            <OpenFreeMap {...props} />
        </Suspense>
    );
}
