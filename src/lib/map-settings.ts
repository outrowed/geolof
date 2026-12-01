import type { MapRef } from "react-map-gl/maplibre";

export const mapHome = { longitude: 106.8285, latitude: -6.3645, zoom: 14.6 };

export function showCampus(map: MapRef) {
    map.jumpTo({
        center: [mapHome.longitude, mapHome.latitude],
        zoom: mapHome.zoom,
        bearing: 0,
        pitch: 0,
    });
}
