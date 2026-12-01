import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import surface from "../components/Surface.module.css";
import { campusPlaces } from "../lib/campus-places";
import { mapLink } from "../lib/map-links";
import styles from "./HomePage.module.css";

const steps = [
    {
        title: "Tandai lokasi",
        body: "Klik titik terakhir barang terlihat di peta kampus.",
    },
    {
        title: "Simpan detail",
        body: "Catat nama, ciri, dan kontak agar laporan mudah dikenali.",
    },
    {
        title: "Telusuri kembali",
        body: "Buka daftar laporan atau titik lokasi yang dibagikan.",
    },
];

export function HomePage() {
    useEffect(() => {
        document.title = "Geolof · Peta barang hilang kampus";
    }, []);

    return (
        <>
            <section className={styles.hero}>
                <div className={styles.grid} aria-hidden="true" />

                <Container>
                    <div className={styles.heroGrid}>
                        <div className={styles.content}>
                            <p className={styles.eyebrow}>
                                Fasilkom UI · Universitas Indonesia
                            </p>

                            <h1 className={styles.title}>Geolof</h1>

                            <p className={styles.tagline}>
                                Peta barang hilang kampus.
                            </p>

                            <p className={styles.description}>
                                Tandai titik terakhir barang terlihat, simpan
                                detailnya, dan telusuri laporan barang hilang di
                                lingkungan Fasilkom UI. Satu peta untuk
                                mempertemukan barang dengan pemiliknya.
                            </p>

                            <div className={styles.actions}>
                                <Button as={Link} to="/map" variant="light">
                                    Buka peta
                                </Button>
                                <Button
                                    as={Link}
                                    to="/new?type=LOST"
                                    variant="red"
                                >
                                    Laporkan barang hilang
                                </Button>
                                <Link
                                    to="/reports"
                                    className={styles.secondary}
                                >
                                    Lihat daftar laporan
                                </Link>
                            </div>
                        </div>
                    </div>
                </Container>
            </section>

            <section className={styles.section} aria-labelledby="how-heading">
                <Container>
                    <header className={styles.sectionHead}>
                        <p className={styles.sectionEyebrow}>Cara kerja</p>
                        <h2 id="how-heading">
                            Dari titik lokasi ke pemiliknya.
                        </h2>
                        <p className={styles.sectionLede}>
                            Tiga langkah singkat untuk membuat laporan yang
                            mudah ditemukan kembali.
                        </p>
                    </header>

                    <ol className={styles.steps}>
                        {steps.map((step, index) => (
                            <li
                                key={step.title}
                                className={`${surface.surface} ${styles.step}`}
                            >
                                <span className={styles.stepNumber}>
                                    {String(index + 1).padStart(2, "0")}
                                </span>
                                <h3>{step.title}</h3>
                                <p>{step.body}</p>
                            </li>
                        ))}
                    </ol>
                </Container>
            </section>

            <section
                className={styles.section}
                aria-labelledby="campus-heading"
            >
                <Container>
                    <div className={`${surface.surface} ${styles.campus}`}>
                        <div className={styles.campusCopy}>
                            <p className={styles.sectionEyebrow}>
                                Jelajahi kampus
                            </p>
                            <h2 id="campus-heading">
                                Satu kampus, banyak titik.
                            </h2>
                            <p>
                                Peta dimulai dari area UI Depok. Lompat ke
                                Fasilkom, perpustakaan, Balairung, masjid, atau
                                stasiun, lalu tandai lokasi barang.
                            </p>
                            <Button as={Link} to="/map" variant="blue">
                                Buka peta kampus
                            </Button>
                        </div>

                        <ul className={styles.places}>
                            {campusPlaces.map((place) => (
                                <li key={place.id}>
                                    <Link to={mapLink(place)}>
                                        <span>
                                            {place.name}
                                            <small>Buka di peta</small>
                                        </span>
                                        <span aria-hidden="true">↗</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </Container>
            </section>

            <section className={styles.section}>
                <Container>
                    <div className={styles.cta}>
                        <div>
                            <h2>
                                Barang hilang? Mulai dari titik terakhirnya.
                            </h2>
                            <p>
                                Tandai lokasi di peta bila kamu mengetahuinya,
                                atau buat laporan publik tanpa pin. Foto dan
                                kontak mengikuti formulir yang sama.
                            </p>
                        </div>

                        <div className={styles.ctaActions}>
                            <Button
                                as={Link}
                                to="/new?type=LOST"
                                variant="light"
                            >
                                Buat laporan
                            </Button>
                            <Button as={Link} to="/map" variant="red">
                                Lihat peta
                            </Button>
                        </div>
                    </div>
                </Container>
            </section>
        </>
    );
}
