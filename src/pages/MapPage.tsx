import {
    type KeyboardEvent,
    type PointerEvent,
    useEffect,
    useRef,
    useState,
} from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import surface from "../components/Surface.module.css";
import type { ReportType } from "../lib/api";
import {
    fitMap,
    mapImageSize,
    type Point,
    panMap,
    zoomMap,
} from "../lib/map-camera";
import styles from "./MapPage.module.css";
import { type MapPin, PINS } from "./map-pins";

const filters = [
    { value: "LOST", label: "Hilang" },
    { value: "FOUND", label: "Ditemukan" },
    { value: "ALL", label: "Semua" },
] as const;

function pinch(points: Point[]) {
    const [a, b] = points;
    if (!a || !b) return null;
    return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
}

function size(element: HTMLElement) {
    return { width: element.clientWidth, height: element.clientHeight };
}

export function MapPage() {
    const [filter, setFilter] = useState<ReportType | "ALL">("LOST");
    const [selected, setSelected] = useState<MapPin | null>(null);
    const [view, setView] = useState(() => fitMap(mapImageSize));
    const canvas = useRef<HTMLElement>(null);
    const lastPin = useRef<HTMLButtonElement>(null);
    const pointers = useRef(new Map<number, Point>());

    useEffect(() => {
        document.title = "Peta · Geolof";
        const element = canvas.current;
        if (!element) return;
        const resetCamera = () => setView(fitMap(size(element)));
        const wheel = (event: WheelEvent) => {
            if (event.deltaY === 0) return;
            event.preventDefault();
            const frame = size(element);
            const bounds = element.getBoundingClientRect();
            const point = {
                x: event.clientX - bounds.left,
                y: event.clientY - bounds.top,
            };
            setView((current) =>
                zoomMap(
                    current,
                    frame,
                    event.deltaY < 0 ? 1.15 : 1 / 1.15,
                    point,
                ),
            );
        };
        resetCamera();
        element.addEventListener("wheel", wheel, { passive: false });
        window.addEventListener("resize", resetCamera);
        return () => {
            element.removeEventListener("wheel", wheel);
            window.removeEventListener("resize", resetCamera);
        };
    }, []);

    function reset() {
        if (canvas.current) setView(fitMap(size(canvas.current)));
    }

    function zoom(factor: number) {
        if (!canvas.current) return;
        const frame = size(canvas.current);
        setView((current) =>
            zoomMap(current, frame, factor, {
                x: frame.width / 2,
                y: frame.height / 2,
            }),
        );
    }

    function start(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || pointers.current.size >= 2) return;
        pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });
        if (event.nativeEvent.isTrusted)
            event.currentTarget.setPointerCapture(event.pointerId);
    }

    function move(event: PointerEvent<HTMLElement>) {
        const previous = pointers.current.get(event.pointerId);
        if (!previous) return;
        const frame = size(event.currentTarget);
        const before = pinch([...pointers.current.values()]);
        const point = { x: event.clientX, y: event.clientY };
        pointers.current.set(event.pointerId, point);
        const after = pinch([...pointers.current.values()]);
        if (before && after) {
            const { left, top } = event.currentTarget.getBoundingClientRect();
            setView((current) =>
                zoomMap(
                    current,
                    frame,
                    before.distance ? after.distance / before.distance : 1,
                    { x: before.x - left, y: before.y - top },
                    { x: after.x - left, y: after.y - top },
                ),
            );
            return;
        }
        setView((current) =>
            panMap(current, frame, {
                x: point.x - previous.x,
                y: point.y - previous.y,
            }),
        );
    }

    function end(event: PointerEvent<HTMLElement>) {
        pointers.current.delete(event.pointerId);
    }

    function panWithKeys(event: KeyboardEvent<HTMLFieldSetElement>) {
        if (!canvas.current) return;
        const directions: Record<string, Point> = {
            ArrowLeft: { x: 48, y: 0 },
            ArrowRight: { x: -48, y: 0 },
            ArrowUp: { x: 0, y: 48 },
            ArrowDown: { x: 0, y: -48 },
        };
        const direction = directions[event.key];
        if (!direction) return;
        event.preventDefault();
        const frame = size(canvas.current);
        setView((current) => panMap(current, frame, direction));
    }

    const visible = PINS.filter(
        (pin) => filter === "ALL" || pin.type === filter,
    );
    const countLabel =
        filter === "LOST"
            ? "barang hilang"
            : filter === "FOUND"
              ? "barang ditemukan"
              : "laporan";

    return (
        <div className={styles.map}>
            <section
                className={`${surface.surface} ${styles.panel}`}
                aria-labelledby="map-title"
            >
                <h1 id="map-title">Peta barang hilang</h1>
                <p role="status">
                    {visible.length} {countLabel} di sekitar Fasilkom.
                </p>
                <fieldset className={styles.filters} aria-label="Jenis penanda">
                    {filters.map(({ value, label }) => (
                        <Button
                            key={value}
                            size="sm"
                            variant={filter === value ? "blue" : "ghost"}
                            aria-pressed={filter === value}
                            onClick={() => {
                                setFilter(value);
                                setSelected(null);
                            }}
                        >
                            {label}
                        </Button>
                    ))}
                </fieldset>
                <p id="map-help" className={styles.help}>
                    Geser peta, atau gunakan tombol panah pada kontrol peta.
                    Posisi penanda masih contoh.
                </p>
            </section>
            <section
                ref={canvas}
                aria-label="Peta interaktif"
                aria-describedby="map-help"
                className={styles.canvas}
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onLostPointerCapture={end}
            >
                <div
                    className={styles.imagePlane}
                    style={{
                        width: mapImageSize.width,
                        height: mapImageSize.height,
                        transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
                    }}
                >
                    <img
                        src="/campus-placeholder.svg"
                        alt="Ilustrasi skematis peta kampus"
                        width={mapImageSize.width}
                        height={mapImageSize.height}
                        draggable={false}
                    />
                </div>
                {visible.map((pin) => (
                    <button
                        key={pin.id}
                        type="button"
                        className={styles.pin}
                        data-type={pin.type}
                        style={{
                            left:
                                view.x +
                                (view.scale * mapImageSize.width * pin.x) / 100,
                            top:
                                view.y +
                                (view.scale * mapImageSize.height * pin.y) /
                                    100,
                        }}
                        aria-label={`${pin.name} di ${pin.location}`}
                        aria-pressed={selected?.id === pin.id}
                        onFocus={(event) => {
                            const element = canvas.current;
                            if (
                                !element ||
                                !event.currentTarget.matches(":focus-visible")
                            )
                                return;
                            const frame = element.getBoundingClientRect();
                            const bounds =
                                event.currentTarget.getBoundingClientRect();
                            if (
                                bounds.left >= frame.left &&
                                bounds.right <= frame.right &&
                                bounds.top >= frame.top &&
                                bounds.bottom <= frame.bottom
                            )
                                return;
                            const delta = {
                                x:
                                    frame.left +
                                    (frame.width - bounds.width) / 2 -
                                    bounds.left,
                                y:
                                    frame.top +
                                    (frame.height - bounds.height) / 2 -
                                    bounds.top,
                            };
                            setView((current) =>
                                panMap(current, size(element), delta),
                            );
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                            lastPin.current = event.currentTarget;
                            setSelected(pin);
                        }}
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z" />
                            <circle cx="12" cy="10" r="2.5" />
                        </svg>
                    </button>
                ))}
            </section>
            <fieldset
                className={`${surface.surface} ${styles.zoom}`}
                aria-label="Kontrol peta"
                aria-describedby="map-help"
                onKeyDown={panWithKeys}
            >
                <Button
                    size="sm"
                    variant="light"
                    aria-label="Perbesar peta"
                    onClick={() => zoom(1.25)}
                >
                    +
                </Button>
                <Button
                    size="sm"
                    variant="light"
                    aria-label="Perkecil peta"
                    onClick={() => zoom(1 / 1.25)}
                >
                    −
                </Button>
                <Button
                    size="sm"
                    variant="light"
                    aria-label="Reset peta"
                    onClick={reset}
                >
                    ↺
                </Button>
            </fieldset>
            {selected ? (
                <section
                    className={`${surface.surface} ${styles.details}`}
                    aria-labelledby="selected-pin"
                >
                    <div className={styles.detailHeader}>
                        <Badge type={selected.type} />
                        <Button
                            size="sm"
                            variant="light"
                            aria-label="Tutup detail"
                            onClick={() => {
                                setSelected(null);
                                lastPin.current?.focus();
                            }}
                        >
                            ×
                        </Button>
                    </div>
                    <h2 id="selected-pin">{selected.name}</h2>
                    <p>{selected.location}</p>
                    <Button as={Link} size="sm" to={`/report/${selected.id}`}>
                        Lihat laporan
                    </Button>
                </section>
            ) : null}
        </div>
    );
}
