import type { MapRef } from "react-map-gl/maplibre";
import { campusBounds } from "./campus-places";
import type { MapPoint } from "./pinned-reports";

const campusFit = { padding: 32, maxZoom: 16 };
export const mapHome = { bounds: campusBounds, fitBoundsOptions: campusFit };

export function showCampus(map: MapRef) {
    map.fitBounds(campusBounds, { ...campusFit, duration: 0 });
}

export function showLandmark(map: MapRef, point: MapPoint) {
    map.jumpTo({ center: [point.longitude, point.latitude], zoom: 17.5 });
}
