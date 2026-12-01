import { campusPlaces } from "../lib/campus-places";
import type { MapPoint } from "../lib/pinned-reports";
import styles from "./CampusNavigation.module.css";
import { Select } from "./Control";
import { Field } from "./Field";

export function CampusNavigation({
    onPlace,
    disabled,
}: {
    onPlace: (point: MapPoint) => void;
    disabled: boolean;
}) {
    return (
        <Field
            label="Tempat di kampus"
            name="campus-place"
            className={styles.field}
        >
            <Select
                value=""
                disabled={disabled}
                onChange={(event) => {
                    const selected = campusPlaces.find(
                        (place) => place.id === event.target.value,
                    );
                    if (selected) onPlace(selected);
                }}
            >
                <option value="">Pilih tempat untuk memperbesar peta</option>
                {campusPlaces.map(({ id, name }) => (
                    <option key={id} value={id}>
                        {name}
                    </option>
                ))}
            </Select>
        </Field>
    );
}
