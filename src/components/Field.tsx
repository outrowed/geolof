import {
    type AriaAttributes,
    cloneElement,
    type ReactElement,
    useId,
} from "react";
import styles from "./Field.module.css";
import { Notice } from "./Notice";

interface FieldProps {
    label: string;
    name: string;
    required?: boolean;
    optionalLabel?: string;
    hint?: string;
    error?: string;
    className?: string;
    children: ReactElement<AriaAttributes & { id?: string }>;
}

export function Field({
    label,
    name,
    required = false,
    optionalLabel,
    hint,
    error,
    className,
    children,
}: FieldProps) {
    const id = useId();
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const describedBy = [
        children.props["aria-describedby"],
        hint && hintId,
        error && errorId,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div className={[styles.field, className].filter(Boolean).join(" ")}>
            <label htmlFor={name} className={styles.label}>
                {label}
                {required ? (
                    <span aria-hidden="true" className={styles.required}>
                        {" "}
                        *
                    </span>
                ) : null}
                {optionalLabel ? (
                    <span className={styles.optional}> ({optionalLabel})</span>
                ) : null}
            </label>
            {cloneElement(children, {
                id: name,
                "aria-describedby": describedBy || undefined,
                "aria-invalid": error ? true : children.props["aria-invalid"],
                "aria-required": required
                    ? true
                    : children.props["aria-required"],
            })}
            {hint ? (
                <p id={hintId} className={styles.hint}>
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={errorId} className={styles.error}>
                    {error}
                </p>
            ) : null}
        </div>
    );
}

export function FieldErrors({
    errors,
}: {
    errors?: Record<string, string | undefined>;
}) {
    const entries = Object.entries(errors ?? {}).filter(
        ([, message]) => message,
    );
    if (entries.length === 0) {
        return null;
    }

    return (
        <Notice tone="danger" role="alert">
            <ul className={styles.summary}>
                {entries.map(([field, message]) => (
                    <li key={field}>{message}</li>
                ))}
            </ul>
        </Notice>
    );
}
