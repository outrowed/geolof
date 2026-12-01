const iconPaths = new Map([
    ["electronics", "M4 5h16v11H4z M2 19h20"],
    ["id-card", "M3 5h18v14H3z M7 10h4m-4 4h4m4-4h3m-3 4h3"],
    ["bottle", "M10 3h4v4l3 4v10H7V11l3-4z M7 14h10"],
    ["keys", "M14 7a4 4 0 1 1-4 4l-7 7v3h3v-3h3l3-3a4 4 0 0 1 2-8Z M16 10h.01"],
    ["bag", "M5 8h14v13H5z M9 8V6a3 3 0 0 1 6 0v2 M8 14h8v4H8z"],
    ["clothing", "m8 4 4 2 4-2 5 4-3 4-2-1v9H8v-9l-2 1-3-4z"],
    ["stationery", "m4 16 12-12 4 4L8 20l-5 1z M13 7l4 4"],
]);
const fallback = "m3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4m-9 4v10";

export function MapCategoryIcon({ category }: { category: string }) {
    return (
        <svg
            aria-hidden="true"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={iconPaths.get(category) ?? fallback} />
        </svg>
    );
}
