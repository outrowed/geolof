import { expect, it } from "vitest";
import {
    coordinates,
    mapLink,
    pointFromSearch,
} from "../../src/lib/pinned-reports";

it("validates both coordinates, including zero and malformed or out-of-range inputs", () => {
    expect(coordinates("0", "0")).toEqual({ longitude: 0, latitude: 0 });
    for (const [longitude, latitude] of [
        [null, "0"],
        ["0", " "],
        ["181", "0"],
        ["0", "90"],
        ["NaN", "0"],
        ["Infinity", "0"],
    ]) {
        expect(coordinates(longitude ?? null, latitude ?? null)).toBeNull();
    }
});

it("round trips an OpenStreetMap position through a coordinate-only URL", () => {
    const point = { longitude: 106.831111, latitude: -6.365809 };
    expect(
        pointFromSearch(
            new URL(mapLink(point), "https://example.com").searchParams,
        ),
    ).toEqual(point);
});
