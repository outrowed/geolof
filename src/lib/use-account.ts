import { useCallback, useEffect, useRef, useState } from "react";
import { type Account, fetchAccount } from "./api";

type AccountState =
    | { status: "loading" | "error" }
    | { status: "ready"; account: Account | null };

export function useAccount() {
    const [state, setState] = useState<AccountState>({ status: "loading" });
    const request = useRef<AbortController | null>(null);
    const reload = useCallback(() => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setState({ status: "loading" });
        fetchAccount(controller.signal)
            .then((account) => {
                if (!controller.signal.aborted)
                    setState({ status: "ready", account });
            })
            .catch(() => {
                if (!controller.signal.aborted) setState({ status: "error" });
            });
    }, []);
    useEffect(() => {
        reload();
        return () => request.current?.abort();
    }, [reload]);
    return { state, reload };
}
