import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import styles from "./HomePage.module.css";

export function HomePage() {
    useEffect(() => {
        document.title = "Geolof · Geospatial Lost and Found Service";
    }, []);

    return (
        <section className={styles.hero}>
            <div className={styles.grid} aria-hidden="true" />

            <Container>
                <div className={styles.content}>
                    <p className={styles.eyebrow}>
                        Fasilkom UI · Universitas Indonesia
                    </p>

                    <h1 className={styles.title}>Geolof</h1>

                    <p className={styles.tagline}>
                        Geospatial Lost and Found Service
                    </p>

                    <p className={styles.description}>
                        Layanan pencatatan dan pencarian barang hilang di
                        lingkungan Fakultas Ilmu Komputer Universitas Indonesia.
                        Setiap laporan memuat barang, lokasi, dan kontak
                        pelapor, sehingga barang yang hilang lebih mudah kembali
                        ke pemiliknya.
                    </p>

                    <div className={styles.actions}>
                        <Button as={Link} to="/reports" variant="light">
                            Lihat laporan
                        </Button>
                        <Link to="/new" className={styles.secondary}>
                            Buat laporan
                        </Link>
                    </div>
                </div>
            </Container>
        </section>
    );
}
