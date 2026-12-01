export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Camera = Point & { scale: number };

export const mapImageSize: Size = { width: 1200, height: 900 };

function cover({ width, height }: Size) {
    return (
        Math.max(width / mapImageSize.width, height / mapImageSize.height) || 1
    );
}

function axis(offset: number, frame: number, image: number) {
    return Math.min(0, Math.max(frame - image, offset));
}

function constrain(view: Camera, frame: Size): Camera {
    return {
        scale: view.scale,
        x: axis(view.x, frame.width, mapImageSize.width * view.scale),
        y: axis(view.y, frame.height, mapImageSize.height * view.scale),
    };
}

export function fitMap(frame: Size): Camera {
    const scale = cover(frame);
    return constrain(
        {
            scale,
            x: (frame.width - mapImageSize.width * scale) / 2,
            y: (frame.height - mapImageSize.height * scale) / 2,
        },
        frame,
    );
}

export function panMap(view: Camera, frame: Size, delta: Point): Camera {
    return constrain(
        { ...view, x: view.x + delta.x, y: view.y + delta.y },
        frame,
    );
}

export function zoomMap(
    view: Camera,
    frame: Size,
    factor: number,
    from: Point,
    to = from,
): Camera {
    const min = cover(frame);
    const scale = Math.min(min * 4, Math.max(min, view.scale * factor));
    const ratio = scale / view.scale;
    return constrain(
        {
            scale,
            x: to.x - (from.x - view.x) * ratio,
            y: to.y - (from.y - view.y) * ratio,
        },
        frame,
    );
}
