import type { ReportType } from "../lib/api";

export interface MapPin {
    id: string;
    type: ReportType;
    name: string;
    location: string;
    x: number;
    y: number;
}

/* Placeholder coordinates until the reports API returns geospatial data. */
export const PINS: MapPin[] = [
    {
        id: "10000000-0000-4000-8000-000000000001",
        type: "LOST",
        name: "Charger laptop ASUS",
        location: "Gedung A · lantai 1",
        x: 33,
        y: 56,
    },
    {
        id: "10000000-0000-4000-8000-000000000003",
        type: "LOST",
        name: "Tumbler hitam",
        location: "Kantin Fakultas Teknik",
        x: 25,
        y: 81,
    },
    {
        id: "10000000-0000-4000-8000-000000000005",
        type: "LOST",
        name: "Ransel abu-abu",
        location: "Perpustakaan Fasilkom",
        x: 58,
        y: 77,
    },
    {
        id: "10000000-0000-4000-8000-000000000007",
        type: "LOST",
        name: "Flash drive SanDisk 32 GB",
        location: "Kantin Fasilkom",
        x: 27,
        y: 79,
    },
    {
        id: "10000000-0000-4000-8000-000000000009",
        type: "LOST",
        name: "Notebook Struktur Data",
        location: "Perpustakaan · lantai 2",
        x: 60,
        y: 75,
    },
    {
        id: "10000000-0000-4000-8000-000000000002",
        type: "FOUND",
        name: "KTM atas nama Budi Pratama",
        location: "Gedung A · lantai 2",
        x: 37,
        y: 52,
    },
    {
        id: "10000000-0000-4000-8000-000000000004",
        type: "FOUND",
        name: "Kunci motor Honda",
        location: "Gedung B · lobi",
        x: 62,
        y: 43,
    },
    {
        id: "10000000-0000-4000-8000-000000000006",
        type: "FOUND",
        name: "Payung lipat biru",
        location: "Halte UI arah Stasiun",
        x: 78,
        y: 66,
    },
    {
        id: "10000000-0000-4000-8000-000000000008",
        type: "FOUND",
        name: "Jaket himpunan biru tua",
        location: "Area parkir Fasilkom",
        x: 86,
        y: 60,
    },
];
