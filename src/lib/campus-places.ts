import type { MapPoint } from "./pinned-reports";

export const campusName = "Kampus UI Depok";

// The viewing area adds a small margin around OSM way 401969868.
// It is a camera preset, not an official campus boundary.
export const campusBounds: [[number, number], [number, number]] = [
    [106.817, -6.377],
    [106.835, -6.344],
];

interface CampusPlace extends MapPoint {
    id: string;
    name: string;
    source: `way/${number}` | `relation/${number}`;
}

export const campusPlaces: CampusPlace[] = [
    {
        id: "fasilkom",
        name: "Fasilkom UI",
        longitude: 106.8287035,
        latitude: -6.3644771,
        source: "way/113537103",
    },
    {
        id: "library",
        name: "Perpustakaan Pusat UI",
        longitude: 106.8297692,
        latitude: -6.3652396,
        source: "way/297131484",
    },
    {
        id: "balairung",
        name: "Balairung UI",
        longitude: 106.8297045,
        latitude: -6.36804,
        source: "way/113545005",
    },
    {
        id: "mosque",
        name: "Masjid Ukhuwah Islamiyah",
        longitude: 106.8311305,
        latitude: -6.3658128,
        source: "relation/3945040",
    },
    {
        id: "station",
        name: "Stasiun Universitas Indonesia",
        longitude: 106.8317103,
        latitude: -6.3597867,
        source: "relation/17192535",
    },
];

export function inCampusView(point: MapPoint) {
    const [[west, south], [east, north]] = campusBounds;
    return (
        point.longitude >= west &&
        point.longitude <= east &&
        point.latitude >= south &&
        point.latitude <= north
    );
}
