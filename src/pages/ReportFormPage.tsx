import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { type MapRef, Marker } from "react-map-gl/maplibre";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { CampusNavigation } from "../components/CampusNavigation";
import { Container } from "../components/Container";
import { Input, Select, Textarea } from "../components/Control";
import { Field, FieldErrors } from "../components/Field";
import { GeoMap } from "../components/GeoMap";
import layout from "../components/Layout.module.css";
import { Notice } from "../components/Notice";
import { ReportTypeField } from "../components/ReportTypeField";
import surface from "../components/Surface.module.css";
import type { CategoryView } from "../lib/api";
import {
    ApiError,
    createReport,
    fetchCategories,
    ssoLoginHref,
} from "../lib/api";
import { inCampusView } from "../lib/campus-places";
import { toE164 } from "../lib/contact";
import { todayIso } from "../lib/dates";
import { coordinates } from "../lib/map-links";
import { mapHome, showLandmark } from "../lib/map-settings";
import { CONTACT_METHODS, contactOf } from "../lib/options";
import { useAccount } from "../lib/use-account";
import type { ReportFormErrors, ReportFormValues } from "../lib/validation";
import {
    DESCRIPTION_LIMIT,
    PHOTO_TYPES,
    photoError,
    TITLE_LIMIT,
    validateReportForm,
} from "../lib/validation";
import gate from "./AccountPage.module.css";
import styles from "./ReportFormPage.module.css";

const emptyForm: ReportFormValues = {
    type: "LOST",
    title: "",
    categorySlug: "",
    categoryOther: "",
    locationArea: "",
    room: "",
    date: "",
    description: "",
    contactMethod: "WHATSAPP",
    contactValue: "",
};

export function ReportFormPage() {
    const { state, reload } = useAccount();
    const [params] = useSearchParams();
    if (state.status === "ready" && state.account) return <ReportForm />;

    return (
        <Container narrow>
            <section
                className={`${surface.surface} ${gate.account}`}
                aria-labelledby="report-auth-title"
            >
                <h1 id="report-auth-title">Buat laporan publik</h1>
                {state.status === "loading" ? (
                    <Notice role="status">Memeriksa sesi…</Notice>
                ) : null}
                {state.status === "error" ? (
                    <Notice role="alert" tone="danger">
                        Sesi tidak dapat diperiksa.
                    </Notice>
                ) : null}
                {state.status === "ready" ? (
                    <p>
                        Masuk dengan akun SSO UI untuk memublikasikan laporan.
                    </p>
                ) : null}
                <div className={gate.actions}>
                    {state.status === "ready" ? (
                        <Button
                            as="a"
                            href={ssoLoginHref(
                                params.get("type") === "FOUND"
                                    ? "found"
                                    : "report",
                            )}
                        >
                            Masuk dengan SSO UI
                        </Button>
                    ) : null}
                    {state.status === "error" ? (
                        <Button onClick={reload}>Coba lagi</Button>
                    ) : null}
                    <Button as={Link} to="/reports" variant="ghost">
                        Lihat laporan
                    </Button>
                </div>
            </section>
        </Container>
    );
}

function ReportForm() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const presetType = searchParams.get("type");

    const [form, setForm] = useState<ReportFormValues>({
        ...emptyForm,
        type: presetType === "FOUND" ? "FOUND" : "LOST",
        date: todayIso(),
    });
    const [errors, setErrors] = useState<ReportFormErrors>({});
    const [serverError, setServerError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [photo, setPhoto] = useState<File | null>(null);
    const [photoIssue, setPhotoIssue] = useState<string | null>(null);
    const [map, setMap] = useState<MapRef | null>(null);
    const [latitude, setLatitude] = useState("");
    const [longitude, setLongitude] = useState("");
    const [coordinateIssue, setCoordinateIssue] = useState("");
    const photoInputRef = useRef<HTMLInputElement>(null);
    const [categories, setCategories] = useState<CategoryView[]>([]);
    const formRef = useRef<HTMLFormElement>(null);

    /* Object URLs stay alive until revoked, so the preview gets one that lives
     * exactly as long as the chosen file. */
    const photoUrl = useMemo(
        () => (photo ? URL.createObjectURL(photo) : ""),
        [photo],
    );

    useEffect(
        () => () => {
            if (photoUrl) {
                URL.revokeObjectURL(photoUrl);
            }
        },
        [photoUrl],
    );

    function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0] ?? null;
        const issue = photoError(file);

        if (issue) {
            // Drop the rejected file so the form cannot submit it.
            setPhoto(null);
            setPhotoIssue(issue);

            if (photoInputRef.current) {
                photoInputRef.current.value = "";
            }

            return;
        }

        setPhoto(file);
        setPhotoIssue(null);
    }

    function clearPhoto() {
        setPhoto(null);
        setPhotoIssue(null);

        if (photoInputRef.current) {
            photoInputRef.current.value = "";
        }
    }

    useEffect(() => {
        document.title = "Buat laporan · Geolof";
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        fetchCategories(controller.signal)
            .then((nextCategories) => {
                setCategories(nextCategories);
            })
            .catch(() => {
                setServerError(
                    "Gagal memuat pilihan kategori. Muat ulang halaman.",
                );
            });

        return () => controller.abort();
    }, []);

    // Custom category names apply only to the "other" row.
    const selectedCategory = useMemo(
        () => categories.find((item) => item.slug === form.categorySlug),
        [categories, form.categorySlug],
    );
    const isOtherCategory = selectedCategory?.slug === "other";
    const contact = contactOf(form.contactMethod);
    const coordinatePoint = coordinates(longitude, latitude);

    function update(name: keyof ReportFormValues, value: string) {
        setForm((current) => ({ ...current, [name]: value }));
    }

    function focusFirstError(nextErrors: ReportFormErrors) {
        const firstField = Object.keys(nextErrors)[0];

        if (!firstField) {
            return;
        }

        const element = formRef.current?.querySelector<HTMLElement>(
            `[name="${firstField}"]`,
        );

        element?.focus();
    }

    function applyServerDetails(error: ApiError) {
        const nextErrors: ReportFormErrors = {};

        for (const detail of error.details) {
            const field = detail.field as keyof ReportFormValues;

            if (field in emptyForm) {
                nextErrors[field] = detail.message;
            }
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors((current) => ({ ...current, ...nextErrors }));
            focusFirstError(nextErrors);

            return;
        }

        setServerError(error.message);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setServerError("");

        const nextErrors = validateReportForm(form);

        setErrors(nextErrors);

        if (Object.keys(nextErrors).length > 0) {
            focusFirstError(nextErrors);

            return;
        }

        if (!selectedCategory) {
            setServerError("Silakan pilih kategori.");

            return;
        }

        if ((latitude.trim() || longitude.trim()) && !coordinatePoint) {
            setCoordinateIssue(
                "Isi pasangan lintang dan bujur yang valid, atau kosongkan keduanya.",
            );

            return;
        }

        setCoordinateIssue("");
        const issue = photoError(photo);

        if (issue) {
            setPhotoIssue(issue);

            return;
        }

        setSubmitting(true);

        try {
            const created = await createReport(
                {
                    reportType: form.type,
                    itemName: form.title.trim(),
                    categoryId: selectedCategory.id,
                    categoryOther: isOtherCategory
                        ? form.categoryOther.trim()
                        : null,
                    description: form.description.trim(),
                    locationArea: form.locationArea.trim(),
                    locationDetail: form.room.trim() || null,
                    latitude: coordinatePoint?.latitude ?? null,
                    longitude: coordinatePoint?.longitude ?? null,
                    occurredAt: form.date
                        ? new Date(form.date).toISOString()
                        : null,
                    contact: {
                        method: form.contactMethod,
                        value:
                            form.contactMethod === "EMAIL"
                                ? form.contactValue.trim()
                                : toE164(form.contactValue),
                    },
                },
                photo,
            );

            navigate(`/report/${encodeURIComponent(created.id)}`);
        } catch (error: unknown) {
            setSubmitting(false);

            if (error instanceof ApiError) {
                applyServerDetails(error);

                return;
            }

            setServerError("Laporan gagal dikirim. Coba lagi.");
        }
    }

    const dateLabel =
        form.type === "LOST" ? "Tanggal hilang" : "Tanggal ditemukan";

    return (
        <Container narrow>
            <Link to="/reports" className={layout.backLink}>
                ← Kembali ke semua laporan
            </Link>

            <div className={`${surface.surface} ${styles.card}`}>
                <h1 className={styles.title}>Buat laporan</h1>
                <p className={styles.muted}>
                    Laporan bersifat publik. Hanya metode kontak yang kamu pilih
                    di bawah yang akan ditampilkan kepada pengunjung.
                </p>

                {serverError ? (
                    <Notice
                        tone="danger"
                        role="alert"
                        className={styles.feedback}
                    >
                        {serverError}
                    </Notice>
                ) : null}

                <form
                    className={styles.form}
                    ref={formRef}
                    onSubmit={handleSubmit}
                    noValidate
                >
                    <ReportTypeField
                        legend="Ada apa?"
                        name="type"
                        value={form.type}
                        onChange={(type) => update("type", type)}
                    />

                    <FieldErrors errors={errors} />

                    <Field
                        label="Nama barang"
                        name="title"
                        required
                        error={errors.title}
                    >
                        <Input
                            id="title"
                            name="title"
                            type="text"
                            maxLength={TITLE_LIMIT}
                            value={form.title}
                            placeholder="mis. Ransel Eiger hitam"
                            onChange={(event) =>
                                update("title", event.target.value)
                            }
                        />
                    </Field>

                    <Field
                        label="Area lokasi"
                        name="locationArea"
                        required
                        hint="Gedung, fakultas, jalan, atau area umum."
                        error={errors.locationArea}
                    >
                        <Input
                            id="locationArea"
                            name="locationArea"
                            type="text"
                            maxLength={200}
                            value={form.locationArea}
                            placeholder="mis. Gedung A Fasilkom UI"
                            onChange={(event) =>
                                update("locationArea", event.target.value)
                            }
                        />
                    </Field>

                    <Field
                        label="Kategori"
                        name="categorySlug"
                        required
                        error={errors.categorySlug}
                    >
                        <Select
                            id="categorySlug"
                            name="categorySlug"
                            value={form.categorySlug}
                            onChange={(event) =>
                                update("categorySlug", event.target.value)
                            }
                        >
                            <option value="">Pilih kategori</option>
                            {categories.map((category) => (
                                <option key={category.id} value={category.slug}>
                                    {category.name}
                                </option>
                            ))}
                        </Select>
                    </Field>

                    {isOtherCategory ? (
                        <Field
                            label="Nama kategori"
                            name="categoryOther"
                            required
                            error={errors.categoryOther}
                        >
                            <Input
                                id="categoryOther"
                                name="categoryOther"
                                type="text"
                                maxLength={100}
                                value={form.categoryOther}
                                placeholder="mis. Payung, alat musik"
                                onChange={(event) =>
                                    update("categoryOther", event.target.value)
                                }
                            />
                        </Field>
                    ) : null}

                    <Field
                        label="Detail ruangan / sublokasi"
                        name="room"
                        optionalLabel="opsional"
                        error={errors.room}
                    >
                        <Input
                            id="room"
                            name="room"
                            type="text"
                            maxLength={200}
                            value={form.room}
                            placeholder={
                                "mis. Ruang 2.3, kantin, taman, lantai 2, dekat lift"
                            }
                            onChange={(event) =>
                                update("room", event.target.value)
                            }
                        />
                    </Field>

                    <fieldset className={`${surface.surface} ${styles.mapBox}`}>
                        <legend>Pin lokasi di peta</legend>
                        <p className={styles.hint}>
                            Opsional. Pilih titik terakhir barang terlihat;
                            laporan tanpa pin tetap dapat dikirim.
                        </p>
                        <CampusNavigation
                            disabled={!map}
                            onPlace={(next) => {
                                if (map) showLandmark(map, next);
                            }}
                        />
                        <div className={styles.mapPicker}>
                            <GeoMap
                                initialView={mapHome}
                                embedded
                                onReady={setMap}
                                onPick={(next) => {
                                    setLatitude(next.latitude.toFixed(6));
                                    setLongitude(next.longitude.toFixed(6));
                                    setCoordinateIssue("");
                                }}
                            >
                                {coordinatePoint ? (
                                    <Marker
                                        longitude={coordinatePoint.longitude}
                                        latitude={coordinatePoint.latitude}
                                    />
                                ) : null}
                            </GeoMap>
                        </div>
                        <div className={styles.row}>
                            <Field
                                label="Lintang"
                                name="latitude"
                                optionalLabel="opsional"
                                error={
                                    coordinateIssue
                                        ? coordinateIssue
                                        : undefined
                                }
                            >
                                <Input
                                    id="latitude"
                                    name="latitude"
                                    inputMode="decimal"
                                    value={latitude}
                                    onChange={(event) =>
                                        setLatitude(event.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                label="Bujur"
                                name="longitude"
                                optionalLabel="opsional"
                            >
                                <Input
                                    id="longitude"
                                    name="longitude"
                                    inputMode="decimal"
                                    value={longitude}
                                    onChange={(event) =>
                                        setLongitude(event.target.value)
                                    }
                                />
                            </Field>
                        </div>
                        {coordinatePoint ? (
                            <>
                                <p className={styles.hint}>
                                    Titik lokasi dipilih pada peta kampus.
                                </p>
                                {!inCampusView(coordinatePoint) ? (
                                    <Notice>
                                        Pin berada di luar tampilan kampus.
                                        Periksa kembali lokasinya.
                                    </Notice>
                                ) : null}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setLatitude("");
                                        setLongitude("");
                                        setCoordinateIssue("");
                                    }}
                                >
                                    Hapus pin
                                </Button>
                            </>
                        ) : null}
                    </fieldset>

                    <Field
                        label={dateLabel}
                        name="date"
                        required
                        error={errors.date}
                    >
                        <Input
                            id="date"
                            name="date"
                            type="date"
                            max={todayIso()}
                            value={form.date}
                            onChange={(event) =>
                                update("date", event.target.value)
                            }
                        />
                    </Field>

                    <Field
                        label="Deskripsi"
                        name="description"
                        required
                        hint={`${form.description.length}/${DESCRIPTION_LIMIT}`}
                        error={errors.description}
                    >
                        <Textarea
                            id="description"
                            name="description"
                            rows={4}
                            maxLength={DESCRIPTION_LIMIT}
                            value={form.description}
                            placeholder="Warna, merek, tanda khusus, lokasi persis, dan detail lain yang membantu mengenalinya."
                            onChange={(event) =>
                                update("description", event.target.value)
                            }
                        />
                    </Field>

                    <div className={styles.photoBox}>
                        <Field
                            name="photo"
                            label="Foto barang"
                            optionalLabel="opsional"
                            hint="JPEG, PNG, atau WebP, maksimal 5 MB. Satu foto per laporan."
                            error={photoIssue ?? undefined}
                        >
                            <Input
                                ref={photoInputRef}
                                name="photo"
                                type="file"
                                accept={PHOTO_TYPES.join(",")}
                                onChange={handlePhotoChange}
                            />
                        </Field>

                        {photo ? (
                            <div className={styles.photoPreview}>
                                <img src={photoUrl} alt="Pratinjau foto" />
                                <div>
                                    <p className={styles.photoName}>
                                        {photo.name}
                                    </p>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={clearPhoto}
                                    >
                                        Hapus foto
                                    </Button>
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <fieldset className={styles.contactBox}>
                        <legend>Kontak publik</legend>
                        <p className={styles.hint}>
                            Pilih <strong>satu</strong> metode kontak. Hanya
                            detail ini yang akan terlihat oleh publik.
                        </p>

                        <div className={styles.row}>
                            <Field
                                label="Metode kontak"
                                name="contactMethod"
                                required
                            >
                                <Select
                                    id="contactMethod"
                                    name="contactMethod"
                                    value={form.contactMethod}
                                    onChange={(event) =>
                                        update(
                                            "contactMethod",
                                            event.target.value,
                                        )
                                    }
                                >
                                    {CONTACT_METHODS.map((method) => (
                                        <option
                                            key={method.value}
                                            value={method.value}
                                        >
                                            {method.label}
                                        </option>
                                    ))}
                                </Select>
                            </Field>

                            <Field
                                label={contact.field}
                                name="contactValue"
                                required
                                error={errors.contactValue}
                            >
                                <Input
                                    id="contactValue"
                                    name="contactValue"
                                    type={contact.type}
                                    maxLength={80}
                                    value={form.contactValue}
                                    placeholder={contact.placeholder}
                                    onChange={(event) =>
                                        update(
                                            "contactValue",
                                            event.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </div>
                    </fieldset>

                    <div className={styles.actions}>
                        <Button as={Link} to="/reports" variant="ghost">
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            variant="red"
                            disabled={submitting}
                        >
                            {submitting ? "Mengirim…" : "Kirim laporan"}
                        </Button>
                    </div>
                </form>
            </div>
        </Container>
    );
}
