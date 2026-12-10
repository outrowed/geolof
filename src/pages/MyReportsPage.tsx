import { useEffect } from "react";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import { ssoLoginHref } from "../lib/api";
import { useAccount } from "../lib/use-account";
import styles from "./AccountPage.module.css";
import { ReportListPage } from "./ReportListPage";

export function MyReportsPage() {
    const { state, reload } = useAccount();
    useEffect(() => {
        document.title = "Laporan saya · Geolof";
    }, []);

    if (state.status === "ready" && state.account)
        return <ReportListPage ownerOnly />;

    return (
        <Container narrow>
            <section
                className={`${surface.surface} ${styles.account}`}
                aria-labelledby="my-reports-heading"
            >
                <h1 id="my-reports-heading">Laporan saya</h1>
                {state.status === "loading" ? (
                    <Notice role="status">Memeriksa sesi…</Notice>
                ) : null}
                {state.status === "error" ? (
                    <>
                        <Notice role="alert" tone="danger">
                            Sesi tidak dapat diperiksa.
                        </Notice>
                        <div className={styles.actions}>
                            <Button onClick={reload}>Coba lagi</Button>
                        </div>
                    </>
                ) : null}
                {state.status === "ready" ? (
                    <>
                        <p>Masuk untuk melihat dan mengelola laporanmu.</p>
                        <div className={styles.actions}>
                            <Button as="a" href={ssoLoginHref("my-reports")}>
                                Masuk dengan SSO UI
                            </Button>
                        </div>
                    </>
                ) : null}
            </section>
        </Container>
    );
}
