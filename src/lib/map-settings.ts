import type { MapRef } from "react-map-gl/maplibre";
import { campusBounds } from "./campus-places";
import type { MapPoint } from "./pinned-reports";

const campusFit = { padding: 32, maxZoom: 16 };
// react-map-gl ignores initialViewState.bounds, so start from the campus center.
export const mapHome = { longitude: 106.8285, latitude: -6.3645, zoom: 14.6 };

export function showCampus(map: MapRef) {
    map.fitBounds(campusBounds, { ...campusFit, duration: 0 });
}

export function showLandmark(map: MapRef, point: MapPoint) {
    map.jumpTo({ center: [point.longitude, point.latitude], zoom: 17.5 });
}
