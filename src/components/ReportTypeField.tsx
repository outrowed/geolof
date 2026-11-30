import type { ReportType } from "../lib/api";
import { REPORT_TYPES } from "../lib/options";
import styles from "./ReportTypeField.module.css";

interface ReportTypeFieldProps {
    legend: string;
    name: string;
    value: ReportType;
    onChange: (value: ReportType) => void;
}

export function ReportTypeField({
    legend,
    name,
    value,
    onChange,
}: ReportTypeFieldProps) {
    return (
        <fieldset className={styles.group}>
            <legend>{legend}</legend>

            {REPORT_TYPES.map((type) => (
                <label
                    key={type.value}
                    className={`${styles.typeOption} ${
                        type.value === "LOST"
                            ? styles.typeLost
                            : styles.typeFound
                    }`}
                >
                    <input
                        type="radio"
                        name={name}
                        value={type.value}
                        checked={value === type.value}
                        onChange={() => onChange(type.value)}
                    />
                    <span>
                        <strong>
                            {type.value === "LOST"
                                ? "Saya kehilangan barang"
                                : "Saya menemukan barang"}
                        </strong>
                        <small>
                            {type.value === "LOST"
                                ? "Sedang mencari sesuatu yang saya hilangkan"
                                : "Saya menyimpan barang milik orang lain"}
                        </small>
                    </span>
                </label>
            ))}
        </fieldset>
    );
}
