import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { Button } from "./Button";
import styles from "./SiteChrome.module.css";

export function SiteLayout() {
    const map = useMatch("/");
    const form = useMatch("/new/*");
    const reports = useMatch("/reports");

    return (
        <>
            <nav aria-label="Navigasi utama" className={styles.nav}>
                <Link to="/about" className={styles.brand}>
                    Geolof
                </Link>
                <NavLink to="/" end className={styles.tab}>
                    Peta
                </NavLink>
                <NavLink to="/reports" className={styles.tab}>
                    Laporan
                </NavLink>
            </nav>
            <main className={map ? undefined : styles.content}>
                <Outlet />
            </main>
            {!form && !reports ? (
                <div
                    className={
                        map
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
