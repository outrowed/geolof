import { expect, it } from "vitest";
import {
    fitMap,
    mapImageSize,
    panMap,
    zoomMap,
} from "../../src/lib/map-camera";

it("caps zoom and keeps the image covering portrait and landscape frames", () => {
    for (const frame of [
        { width: 390, height: 844 },
        { width: 1440, height: 900 },
    ]) {
        const fit = fitMap(frame);
        const center = { x: frame.width / 2, y: frame.height / 2 };
        const max = zoomMap(fit, frame, 20, center);
        expect(max.scale).toBeCloseTo(fit.scale * 4);
        const edge = panMap(max, frame, { x: -10000, y: -10000 });
        expect(edge.x + mapImageSize.width * edge.scale).toBeCloseTo(
            frame.width,
        );
        expect(edge.y + mapImageSize.height * edge.scale).toBeCloseTo(
            frame.height,
        );
        expect(zoomMap(edge, frame, 0.001, center).scale).toBeCloseTo(
            fit.scale,
        );
    }
});
