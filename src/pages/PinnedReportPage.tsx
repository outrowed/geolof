import { type FormEvent, useEffect, useState } from "react";
import { type MapRef, Marker } from "react-map-gl/maplibre";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { CampusNavigation } from "../components/CampusNavigation";
import { Container } from "../components/Container";
import { Input, Textarea } from "../components/Control";
import { Field } from "../components/Field";
import { GeoMap } from "../components/GeoMap";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import { campusName, inCampusView } from "../lib/campus-places";
import { mapHome, showLandmark } from "../lib/map-settings";
import {
    coordinates,
    mapLink,
    REPORT_DESCRIPTION_LIMIT,
    REPORT_TITLE_LIMIT,
    savePinnedReport,
} from "../lib/pinned-reports";
import styles from "./PinnedReportPage.module.css";

export function PinnedReportPage() {
    const navigate = useNavigate();
    const [map, setMap] = useState<MapRef | null>(null);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [lng, setLng] = useState("");
    const [lat, setLat] = useState("");
    const [attempted, setAttempted] = useState(false);
    const [storageError, setStorageError] = useState(false);
    const point = coordinates(lng, lat);

    useEffect(() => {
        document.title = "Pasang pin barang hilang · Geolof";
    }, []);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setAttempted(true);
        setStorageError(false);
        if (!title.trim() || !point) return;
        try {
            const report = savePinnedReport({
                ...point,
                title: title.trim(),
                description: description.trim(),
            });
            navigate(
                `${mapLink(report)}&report=${encodeURIComponent(report.id)}`,
            );
        } catch {
            setStorageError(true);
        }
    }

    return (
        <Container narrow>
            <h1>Pasang pin barang hilang</h1>
            <div className={styles.form}>
                <Notice>
                    Laporan berpin hanya disimpan di browser ini dan belum
                    terlihat oleh pengguna lain. Tautan lokasi bisa dibagikan
                    tanpa menyertakan isi laporan.
                </Notice>
                <form className={styles.form} onSubmit={submit} noValidate>
                    <Field
                        name="pinned-title"
                        label="Nama barang"
                        required
                        error={
                            attempted && !title.trim()
                                ? "Isi nama barang."
                                : undefined
                        }
                    >
                        <Input
                            value={title}
                            maxLength={REPORT_TITLE_LIMIT}
                            onChange={(event) => setTitle(event.target.value)}
                        />
                    </Field>
                    <Field
                        name="pinned-description"
                        label="Keterangan"
                        optionalLabel="opsional"
                    >
                        <Textarea
                            value={description}
                            maxLength={REPORT_DESCRIPTION_LIMIT}
                            onChange={(event) =>
                                setDescription(event.target.value)
                            }
                        />
                    </Field>
                    <fieldset
                        className={`${surface.surface} ${styles.location}`}
                    >
                        <legend>Lokasi terakhir</legend>
                        <p>
                            Mulai dari {campusName}. Pilih titik pada peta atau
                            ketik koordinat desimal.
                        </p>
                        <CampusNavigation
                            disabled={!map}
                            onPlace={(next) => {
                                if (map) showLandmark(map, next);
                            }}
                        />
                        <div className={styles.picker}>
                            <GeoMap
                                initialView={mapHome}
                                embedded
                                onReady={setMap}
                                onPick={(next) => {
                                    setLng(next.longitude.toFixed(6));
                                    setLat(next.latitude.toFixed(6));
                                }}
                            >
                                {point ? (
                                    <Marker
                                        longitude={point.longitude}
                                        latitude={point.latitude}
                                    />
                                ) : null}
                            </GeoMap>
                        </div>
                        <div className={styles.coordinates}>
                            <Field
                                name="pinned-lat"
                                label="Lintang"
                                required
                                error={
                                    attempted && !point
                                        ? "Pilih titik atau masukkan pasangan koordinat yang valid."
                                        : undefined
                                }
                            >
                                <Input
                                    inputMode="decimal"
                                    value={lat}
                                    onChange={(event) =>
                                        setLat(event.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                name="pinned-lng"
                                label="Bujur"
                                required
                                error={
                                    attempted && !point
                                        ? "Periksa nilai bujur."
                                        : undefined
                                }
                            >
                                <Input
                                    inputMode="decimal"
                                    value={lng}
                                    onChange={(event) =>
                                        setLng(event.target.value)
                                    }
                                />
                            </Field>
                        </div>
                        {point && !inCampusView(point) ? (
                            <Notice>
                                Pin berada di luar tampilan kampus. Periksa
                                kembali lokasinya sebelum menyimpan.
                            </Notice>
                        ) : null}
                    </fieldset>
                    {storageError ? (
                        <Notice role="alert" tone="danger">
                            Tidak dapat menyimpan laporan. Periksa izin
                            penyimpanan browser.
                        </Notice>
                    ) : null}
                    <div className={styles.actions}>
                        <Button type="submit" variant="red">
                            Simpan pin di browser
                        </Button>
                        <Button as={Link} to="/map" variant="ghost">
                            Batal
                        </Button>
                    </div>
                </form>
                <Link to="/new?type=LOST">Buat laporan publik tanpa pin</Link>
            </div>
        </Container>
    );
}
