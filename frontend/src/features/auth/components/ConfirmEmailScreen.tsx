import { useEffect, useRef, useState } from "react";
import {
  accountRequest,
  clearEmailLinkToken,
  INVALID_LINK_MESSAGE,
  readEmailLinkToken,
} from "@/utils/account";
import { AuthFooterLink, AuthLayout, AuthMessage } from "./AuthLayout";

type State =
  | { status: "loading" }
  | { status: "done"; email: string }
  | { status: "error"; message: string };

/** Public page behind the e-mailed link `/confirm-email?token=...`: confirms on load. */
export function ConfirmEmailScreen() {
  const [token] = useState(readEmailLinkToken);
  const [state, setState] = useState<State>(
    token ? { status: "loading" } : { status: "error", message: INVALID_LINK_MESSAGE },
  );
  // The token is single use: StrictMode's second effect run must not send it again.
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    accountRequest<{ email: string }>("/confirm-email", "POST", { token })
      .then(({ email }) => {
        clearEmailLinkToken();
        setState({ status: "done", email });
      })
      .catch((err) =>
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "Nie udało się potwierdzić adresu",
        }),
      );
  }, [token]);

  return (
    <AuthLayout subtitle="Zmiana adresu e-mail">
      {state.status === "loading" && <AuthMessage>Potwierdzanie adresu e-mail...</AuthMessage>}
      {state.status === "done" && (
        <AuthMessage>
          Adres e-mail został zmieniony na <strong>{state.email}</strong>. Od teraz loguj się
          tym adresem.
        </AuthMessage>
      )}
      {state.status === "error" && <AuthMessage error>{state.message}</AuthMessage>}
      {state.status !== "loading" && <AuthFooterLink href="/">Przejdź do aplikacji</AuthFooterLink>}
    </AuthLayout>
  );
}
