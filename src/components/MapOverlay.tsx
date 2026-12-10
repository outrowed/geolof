import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import styles from "./MapOverlay.module.css";

export interface ScreenPoint {
    x: number;
    y: number;
}

export function placeOverlay(
    anchor: ScreenPoint,
    panel: { width: number; height: number },
    bounds: { width: number; height: number },
) {
    const margin = 12;
    const gap = 10;
    const clamp = (value: number, size: number, limit: number) =>
        Math.max(margin, Math.min(value, limit - margin - size));
    return {
        left: clamp(anchor.x - panel.width / 2, panel.width, bounds.width),
        top: clamp(
            anchor.y - gap - panel.height >= margin
                ? anchor.y - gap - panel.height
                : anchor.y + gap,
            panel.height,
            bounds.height,
        ),
    };
}

export function MapOverlay({
    anchor,
    label,
    onDismiss,
    children,
    className,
}: {
    anchor: ScreenPoint;
    label: string;
    onDismiss: (restoreFocus: boolean) => void;
    children: ReactNode;
    className?: string;
}) {
    const panel = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const element = panel.current;
        const parent = element?.parentElement;
        if (!element || !parent) return;
        function position() {
            if (!element || !parent) return;
            const { left, top } = placeOverlay(
                anchor,
                element.getBoundingClientRect(),
                parent.getBoundingClientRect(),
            );
            Object.assign(element.style, {
                left: `${left}px`,
                top: `${top}px`,
            });
        }
        position();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(position);
        observer.observe(parent);
        observer.observe(element);
        return () => observer.disconnect();
    }, [anchor]);

    useEffect(() => {
        panel.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        function outside(event: PointerEvent) {
            if (
                event.target instanceof Node &&
                !panel.current?.contains(event.target)
            )
                onDismiss(false);
        }
        function key(event: KeyboardEvent) {
            if (event.key === "Escape") onDismiss(true);
        }
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", key);
        return () => {
            document.removeEventListener("pointerdown", outside);
            document.removeEventListener("keydown", key);
        };
    }, [onDismiss]);

    return (
        <div
            className={[styles.overlay, className].filter(Boolean).join(" ")}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            ref={panel}
        >
            {children}
        </div>
    );
}
