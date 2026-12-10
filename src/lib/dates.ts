const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
});

export function todayIso(): string {
    return toIsoDate(new Date());
}

export function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

/** Format a calendar date (`YYYY-MM-DD`) or a full ISO timestamp. */
export function formatDate(value: string | null | undefined): string {
    if (!value) {
        return "";
    }

    // Timestamps carry a time component; only the date matters for display.
    if (String(value).includes("T")) {
        const parsed = new Date(value);

        if (Number.isNaN(parsed.getTime())) {
            return value;
        }

        return dateFormatter.format(parsed);
    }

    const parts = String(value).split("-");

    if (parts.length !== 3) {
        return value;
    }

    const [year, month, day] = parts.map(Number);

    if (!year || !month || !day) {
        return value;
    }

    return dateFormatter.format(new Date(year, month - 1, day));
}

const timestampFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
});

export function formatTimestamp(value: number | string | Date): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? ""
        : `${timestampFormatter.format(date)} WIB`;
}
