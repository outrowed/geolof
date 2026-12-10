import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/Button";
import { Container } from "../components/Container";
import { Notice } from "../components/Notice";
import surface from "../components/Surface.module.css";
import { ssoLoginHref, ssoLogoutHref } from "../lib/api";
import { useAccount } from "../lib/use-account";
import styles from "./AccountPage.module.css";

const errors = {
    expired: "Permintaan masuk sudah tidak berlaku. Mulai lagi dari Geolof.",
    denied: "SSO UI tidak dapat mengonfirmasi akses akun ini.",
    unavailable: "Layanan masuk tidak dapat dihubungi. Coba lagi nanti.",
} as const;

export function AccountPage() {
    const { state, reload } = useAccount();
    const [params] = useSearchParams();
    const error = params.get("error");
    const loginError =
        error === "expired" || error === "denied" || error === "unavailable"
            ? errors[error]
            : null;
    const loggedOut = params.get("loggedout") === "1";
    useEffect(() => {
        document.title = "Akun · Geolof";
    }, []);

    return (
        <Container narrow>
            <section
                className={`${surface.surface} ${styles.account}`}
                aria-labelledby="account-title"
            >
                <h1 id="account-title">Akun Geolof</h1>
                {loginError ? (
                    <Notice role="alert" tone="danger">
                        {loginError}
                    </Notice>
                ) : null}
                {loggedOut ? (
                    <Notice role="status">
                        Anda sudah keluar dari Geolof dan SSO UI.
                    </Notice>
                ) : null}
                {state.status === "ready" ? (
                    state.account ? (
                        <>
                            <p>
                                Masuk dengan SSO UI
                                {state.account.displayName
                                    ? ` sebagai ${state.account.displayName}`
                                    : ""}
                                .
                            </p>
                            <div className={styles.actions}>
                                <Button
                                    as={Link}
                                    to="/account/reports"
                                    variant="blue"
                                >
                                    Laporan saya
                                </Button>
                                <Button as={Link} to="/new">
                                    Buat laporan publik
                                </Button>
                                <Button
                                    as="a"
                                    href={ssoLogoutHref()}
                                    variant="ghost"
                                >
                                    Keluar dari SSO UI
                                </Button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p>
                                Semua akun SSO UI dapat membuat laporan publik.
                                Peta dan daftar laporan tetap bisa dibuka tanpa
                                masuk.
                            </p>
                            <div className={styles.actions}>
                                <Button as="a" href={ssoLoginHref()}>
                                    Masuk dengan SSO UI
                                </Button>
                            </div>
                        </>
                    )
                ) : state.status === "loading" ? (
                    <Notice role="status">Memeriksa sesi…</Notice>
                ) : (
                    <>
                        <Notice role="alert" tone="danger">
                            Sesi tidak dapat diperiksa.
                        </Notice>
                        <div className={styles.actions}>
                            <Button onClick={reload}>Coba lagi</Button>
                        </div>
                    </>
                )}
            </section>
        </Container>
    );
}
