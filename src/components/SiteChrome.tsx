import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { Button } from "./Button";
import styles from "./SiteChrome.module.css";

export function SiteLayout({ fullBleed = false }: { fullBleed?: boolean }) {
    const detail = useMatch("/report/:id");

    return (
        <>
            <nav aria-label="Navigasi utama" className={styles.nav}>
                <Link to="/" className={styles.tab}>
                    Geolof
                </Link>
                <NavLink to="/map" end className={styles.tab}>
                    Peta
                </NavLink>
                <NavLink to="/reports" end className={styles.tab}>
                    Laporan
                </NavLink>
                <NavLink to="/account" end className={styles.tab}>
                    Akun
                </NavLink>
            </nav>
            <main className={fullBleed ? undefined : styles.content}>
                <Outlet />
            </main>
            {fullBleed || detail ? (
                <div
                    className={
                        fullBleed
                            ? `${styles.action} ${styles.mapAction}`
                            : styles.action
                    }
                >
                    <Button
                        as={Link}
                        to="/new/pin"
                        variant="red"
                        className={styles.report}
                    >
                        <span aria-hidden="true">+</span> Laporkan barang hilang
                    </Button>
                </div>
            ) : null}
        </>
    );
}
