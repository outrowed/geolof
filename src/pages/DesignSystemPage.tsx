import type { CSSProperties, ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, MetadataBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Input, Select, Textarea } from "../components/Control";
import { Field } from "../components/Field";
import layout from "../components/Layout.module.css";
import { Notice } from "../components/Notice";
import { ReportCard } from "../components/ReportCard";
import { ReportTypeField } from "../components/ReportTypeField";
import surface from "../components/Surface.module.css";
import { Toast } from "../components/Toast";
import type { ReportSummary, ReportType } from "../lib/api";
import styles from "./DesignSystemPage.module.css";

const colors = [
    "background",
    "surface",
    "surface-subtle",
    "text",
    "text-muted",
    "heading",
    "border",
    "input-border",
    "primary",
    "focus",
    "status-lost",
    "status-found",
] as const;

const sample: ReportSummary = {
    id: "contoh",
    reportType: "LOST",
    status: "ACTIVE",
    itemName: "Dompet hitam",
    category: { id: "lainnya", slug: "lainnya", name: "Lainnya" },
    location: {
        id: "gedung-a",
        slug: "gedung-a",
        name: "Gedung A Fasilkom UI",
    },
    locationArea: "Gedung A Fasilkom UI",
    locationDetail: "Lantai 2, dekat lift",
    latitude: null,
    longitude: null,
    imageUrl: null,
    createdAt: "2026-11-29T05:00:00.000Z",
};

const samplePhoto =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 480'%3E%3Crect width='640' height='480' fill='%23e3ebfb'/%3E%3Cpath d='M240 366V234h160v132zm40-132v-68a40 40 0 0 1 80 0v68' fill='none' stroke='%2312306e' stroke-width='20' stroke-linejoin='round'/%3E%3C/svg%3E";

function Specimen({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className={`${surface.surface} ${styles.specimen}`}>
            <h2>{title}</h2>
            {children}
        </section>
    );
}

export function DesignSystemPage() {
    const [reportType, setReportType] = useState<ReportType>("LOST");
    const [toastVersion, setToastVersion] = useState(0);
    useEffect(() => {
        document.title = "Design system · Geolof";
    }, []);

    return (
        <Container>
            <Link to="/map" className={layout.backLink}>
                ← Peta
            </Link>
            <header className={styles.header}>
                <p>Referensi pengembangan</p>
                <h1>Geolof Design System</h1>
                <p>
                    Token semantik dan komponen CSS Modules yang dipakai di
                    seluruh Geolof.
                </p>
            </header>

            <div className={styles.catalog}>
                <Specimen title="Warna dan tipografi">
                    <ul className={styles.swatches}>
                        {colors.map((color) => (
                            <li key={color}>
                                <span
                                    aria-hidden="true"
                                    style={
                                        {
                                            "--swatch": `var(--color-${color})`,
                                        } as CSSProperties
                                    }
                                />
                                <code>--color-{color}</code>
                            </li>
                        ))}
                    </ul>
                    <div className={styles.typeSamples}>
                        <div>Judul halaman</div>
                        <div>Judul bagian</div>
                        <div>Isi dan keterangan laporan.</div>
                    </div>
                </Specimen>

                <Specimen title="Tombol dan badge">
                    <div className={styles.row}>
                        <Button>Utama</Button>
                        <Button variant="red">Tindakan penting</Button>
                        <Button variant="light">Terang</Button>
                        <Button variant="ghost">Sekunder</Button>
                        <Button size="sm">Kecil</Button>
                        <Button disabled>Tidak aktif</Button>
                        <Button as={Link} to="/reports" variant="ghost">
                            Lihat laporan
                        </Button>
                    </div>
                    <div className={styles.row}>
                        <Badge type="LOST" />
                        <Badge type="FOUND" />
                        <MetadataBadge>Barang pribadi</MetadataBadge>
                    </div>
                </Specimen>

                <Specimen title="Kontrol formulir">
                    <ReportTypeField
                        legend="Jenis laporan"
                        name="sample-type"
                        value={reportType}
                        onChange={setReportType}
                    />
                    <div className={styles.examples}>
                        <Field
                            label="Nama barang"
                            name="sample-name"
                            required
                            hint="Contoh: Dompet hitam."
                        >
                            <Input placeholder="Nama barang" />
                        </Field>
                        <Field
                            label="Kategori"
                            name="sample-category"
                            required
                            error="Pilih kategori barang."
                        >
                            <Select defaultValue="">
                                <option value="">Pilih kategori</option>
                                <option value="lainnya">Lainnya</option>
                            </Select>
                        </Field>
                        <Field
                            label="Deskripsi"
                            name="sample-description"
                            required
                            error="Isi deskripsi barang."
                        >
                            <Textarea placeholder="Deskripsi barang" />
                        </Field>
                        <Field label="Lokasi" name="sample-location">
                            <Input
                                disabled
                                value="Tidak dapat diubah"
                                readOnly
                            />
                        </Field>
                        <Field
                            label="Foto barang"
                            name="sample-photo"
                            optionalLabel="opsional"
                            hint="JPEG, PNG atau WebP."
                        >
                            <Input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                            />
                        </Field>
                    </div>
                </Specimen>

                <Specimen title="Kartu laporan">
                    <div className={styles.examples}>
                        <ReportCard report={sample} />
                        <ReportCard
                            report={{
                                ...sample,
                                id: "contoh-foto",
                                itemName: "Ransel biru",
                                reportType: "FOUND",
                                imageUrl: samplePhoto,
                            }}
                        />
                    </div>
                </Specimen>

                <Specimen title="Umpan balik">
                    <Notice>Laporan terlihat publik setelah dikirim.</Notice>
                    <Notice tone="danger">
                        Periksa kembali isian yang ditandai.
                    </Notice>
                    <div className={styles.row}>
                        <Button
                            variant="ghost"
                            onClick={() =>
                                setToastVersion((version) => version + 1)
                            }
                        >
                            Tampilkan notifikasi
                        </Button>
                    </div>
                </Specimen>
            </div>
            {toastVersion ? (
                <Toast key={toastVersion} message="Contoh notifikasi Geolof." />
            ) : null}
        </Container>
    );
}
