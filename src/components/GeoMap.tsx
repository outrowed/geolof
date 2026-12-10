import { lazy, type ReactNode, Suspense } from "react";
import type { MapProps, MapRef } from "react-map-gl/maplibre";
import type { MapPoint } from "../lib/map-links";
import type { ScreenPoint } from "./MapOverlay";
import { Notice } from "./Notice";

export interface GeoMapProps {
    initialView: NonNullable<MapProps["initialViewState"]>;
    onReady?: (map: MapRef | null) => void;
    onMoveStart?: () => void;
    onPick?: (point: MapPoint) => void;
    onContextPick?: (point: MapPoint, anchor: ScreenPoint) => void;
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
