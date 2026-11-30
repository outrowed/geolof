import type { ReportType } from "../lib/api";
import styles from "./Badge.module.css";

interface BadgeProps {
    type: ReportType;
    className?: string;
}

export function Badge({ type, className = "" }: BadgeProps) {
    const isLost = type === "LOST";
    const classes = [
        styles.badge,
        isLost ? styles.lost : styles.found,
        className,
    ]
        .filter(Boolean)
        .join(" ");

    return <span className={classes}>{isLost ? "Hilang" : "Ditemukan"}</span>;
}

export function MetadataBadge({ children }: { children: string }) {
    return <span className={styles.metadata}>{children}</span>;
}
