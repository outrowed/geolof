import type { ComponentPropsWithoutRef } from "react";
import styles from "./Surface.module.css";

type NoticeProps = ComponentPropsWithoutRef<"div"> & {
    tone?: "info" | "danger";
};

export function Notice({ tone = "info", className, ...props }: NoticeProps) {
    return (
        <div
            {...props}
            className={[
                styles.notice,
                tone === "danger" && styles.danger,
                className,
            ]
                .filter(Boolean)
                .join(" ")}
        />
    );
}
