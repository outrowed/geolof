import { Link } from "react-router-dom";
import { type MapPoint, reportAtPoint } from "../lib/map-links";
import styles from "./MapContextMenu.module.css";
import { MapOverlay, type ScreenPoint } from "./MapOverlay";

export function MapContextMenu({
    point,
    anchor,
    onDismiss,
}: {
    point: MapPoint;
    anchor: ScreenPoint;
    onDismiss: (restoreFocus: boolean) => void;
}) {
    return (
        <MapOverlay
            anchor={anchor}
            label="Aksi peta"
            className={styles.menu}
            onDismiss={onDismiss}
        >
            <header className={styles.header}>
                <h2>Titik dipilih</h2>
                <p>
                    {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
                </p>
            </header>
            <Link className={styles.item} to={reportAtPoint(point)}>
                <span className={styles.icon} aria-hidden="true">
                    +
                </span>
                Laporkan barang hilang di sini
                <span aria-hidden="true">↗</span>
            </Link>
        </MapOverlay>
    );
}
