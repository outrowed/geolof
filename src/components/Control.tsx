import type { ComponentProps } from "react";
import styles from "./Control.module.css";

export function Input({ className, ...props }: ComponentProps<"input">) {
    return (
        <input
            {...props}
            className={[styles.control, className].filter(Boolean).join(" ")}
        />
    );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
    return (
        <select
            {...props}
            className={[styles.control, className].filter(Boolean).join(" ")}
        />
    );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
    return (
        <textarea
            {...props}
            className={[styles.control, className].filter(Boolean).join(" ")}
        />
    );
}
