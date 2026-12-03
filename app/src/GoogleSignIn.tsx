import { useEffect, useEffectEvent, useRef, useState } from "react";

type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(
    target: HTMLElement,
    options: { type: "standard"; theme: "filled_black"; size: "large"; text: "continue_with" | "signup_with" },
  ): void;
};

export type SignupTrial = { status: "active" | "unavailable"; duration_days?: number };

type Challenge =
  | { enabled: false }
  | { enabled: true; linked: true }
  | { enabled: true; clientId: string; challenge: string; nonce: string };

type GoogleWindow = Window & { google?: { accounts?: { id?: GoogleIdentity } } };
const googleWindow = window as GoogleWindow;
let library: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity() {
  const loaded = googleWindow.google?.accounts?.id;
  if (loaded) return Promise.resolve(loaded);

  library ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.addEventListener("load", () => {
      const identity = googleWindow.google?.accounts?.id;
      if (identity) resolve(identity);
      else reject(new Error("No se pudo cargar el botón de Google."));
    }, { once: true });
    script.addEventListener("error", () => {
      reject(new Error("No se pudo cargar el botón de Google."));
    }, { once: true });
    document.head.append(script);
  }).catch((error: unknown) => {
    library = undefined;
    throw error;
  });

  return library;
}

export function GoogleSignIn({
  apiUrl,
  sessionToken,
  signUp = false,
  registrationSource,
  getDeviceId,
  onLogin,
}: {
  apiUrl: string;
  sessionToken?: string;
  signUp?: boolean;
  registrationSource?: "master50";
  getDeviceId?: () => string;
  onLogin?: (token: string, trial?: SignupTrial | null) => Promise<void>;
}) {
  const button = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  const [status, setStatus] = useState<"hidden" | "ready" | "linked" | "retry">("hidden");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const handleCredential = useEffectEvent(async (credential: string, challenge: string, signal: AbortSignal) => {
    if (signal.aborted || submitting.current) return;
    if (sessionToken && !password) {
      setMessage("Escribe primero tu contraseña actual de TrainingApp.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${apiUrl}/api/auth/google`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({
          credential,
          challenge,
          ...(sessionToken ? { password } : {
            registrationSource,
            deviceId: registrationSource ? undefined : getDeviceId?.(),
          }),
        }),
        signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No fue posible continuar con Google.");
      if (sessionToken) {
        if (data.linked !== true) throw new Error("La vinculación de Google no se completó.");
        setStatus("linked");
      } else {
        if (typeof data.token !== "string" || !onLogin) {
          throw new Error("No se recibió una sesión válida de TrainingApp.");
        }
        await onLogin(data.token, data.trial);
      }
    } catch (error) {
      if (!signal.aborted) {
        setMessage(error instanceof Error ? error.message : "No fue posible continuar con Google.");
        setStatus("retry");
      }
    } finally {
      submitting.current = false;
      if (!signal.aborted) {
        setBusy(false);
        setPassword("");
      }
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    const target = button.current;
    if (!target) return;

    async function setup() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/google/challenge`, {
          method: "POST",
          headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
          signal: controller.signal,
        });
        if (!response.ok) return;
        const config: Challenge = await response.json();
        if (controller.signal.aborted || !config.enabled) return;
        if ("linked" in config) {
          setStatus("linked");
          return;
        }
        const identity = await loadGoogleIdentity();
        if (controller.signal.aborted || !target) return;
        identity.initialize({
          client_id: config.clientId,
          nonce: config.nonce,
          callback: ({ credential }) => {
            void handleCredential(credential, config.challenge, controller.signal);
          },
        });
        identity.renderButton(target, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          text: signUp ? "signup_with" : "continue_with",
        });
        setStatus("ready");
      } catch (error) {
        if (!controller.signal.aborted) {
          setMessage(error instanceof Error ? error.message : "Google no está disponible.");
          setStatus("retry");
        }
      }
    }

    void setup();
    return () => {
      controller.abort();
      target.replaceChildren();
    };
  }, [apiUrl, sessionToken, attempt, signUp]);

  return (
    <div className="form" hidden={status === "hidden"} style={status === "hidden" ? { display: "none" } : undefined}>
      {status === "linked" && <p role="status">Cuenta de Google vinculada.</p>}
      {sessionToken && status === "ready" && (
        <>
          <p>Vincula Google para volver a entrar con el mismo correo.</p>
          <label>
            Contraseña actual de TrainingApp
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              disabled={busy}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </>
      )}
      <div ref={button} hidden={status !== "ready"} />
      {busy && <p role="status">Verificando con Google…</p>}
      {message && <p role="status">{message}</p>}
      {status === "retry" && (
        <button type="button" className="ghost-button" onClick={() => {
          setMessage("");
          setStatus("hidden");
          setAttempt((current) => current + 1);
        }}>
          Reintentar con Google
        </button>
      )}
    </div>
  );
}
