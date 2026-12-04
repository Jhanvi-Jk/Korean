import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { authRequest, pushProgress, saveToken, sessionToken } from "./sync";
import { useStore } from "./store";

export interface AccountUser {
  email: string;
}

export interface AccountApi {
  ready: boolean;
  user: AccountUser | null;
  email: string;
  syncLabel: string;
  notice: string;
  recoveryCode: string;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  recover: (email: string, recoveryCode: string, password: string) => Promise<void>;
  dismissRecovery: () => void;
}

const Ctx = createContext<AccountApi | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state, replace } = useStore();
  const stateRef = useRef(state);
  stateRef.current = state;
  const applying = useRef(false);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [syncLabel, setSyncLabel] = useState("Saved on this device");
  const [notice, setNotice] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  useEffect(() => {
    const token = sessionToken();
    if (token) {
      const email = emailFromToken(token);
      if (email) setUser({ email });
      else setUser({ email: "your account" });
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || !user) return;
    if (applying.current) {
      applying.current = false;
      return;
    }
    let stopped = false;
    const run = async () => {
      if (!navigator.onLine) {
        setSyncLabel("Offline. This device keeps your progress.");
        return;
      }
      setSyncLabel("Syncing…");
      const result = await pushProgress(stateRef.current);
      if (stopped) return;
      if (!result.ok) {
        setSyncLabel(result.message);
        if (result.status === 401) setUser(null);
        return;
      }
      setSyncLabel("Synced");
      if (JSON.stringify(result.state) !== JSON.stringify(stateRef.current)) {
        applying.current = true;
        replace(result.state);
      }
    };
    const timer = window.setTimeout(() => {
      void run();
    }, 900);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    };
  }, [ready, user, state, replace]);

  const api = useMemo<AccountApi>(
    () => ({
      ready,
      user,
      email: user?.email ?? "",
      syncLabel: user ? syncLabel : "Saved on this device",
      notice,
      recoveryCode,
      signUp: async (email, password) => {
        setNotice("");
        const result = await authRequest("signup", { email, password });
        if (!result.ok) {
          setNotice(result.message);
          return;
        }
        setUser({ email: result.email });
        setRecoveryCode(result.recoveryCode ?? "");
        setSyncLabel("Syncing…");
      },
      signIn: async (email, password) => {
        setNotice("");
        const result = await authRequest("login", { email, password });
        if (!result.ok) {
          setNotice(result.message);
          return;
        }
        setUser({ email: result.email });
        setRecoveryCode("");
        setSyncLabel("Syncing…");
      },
      signOut: () => {
        saveToken("");
        setUser(null);
        setNotice("");
        setRecoveryCode("");
        setSyncLabel("Saved on this device");
      },
      recover: async (email, code, password) => {
        setNotice("");
        const result = await authRequest("recover", { email, recoveryCode: code, password });
        if (!result.ok) {
          setNotice(result.message);
          return;
        }
        setUser({ email: result.email });
        setNotice("Password updated.");
        setSyncLabel("Syncing…");
      },
      dismissRecovery: () => setRecoveryCode(""),
    }),
    [ready, user, syncLabel, notice, recoveryCode],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAccount(): AccountApi {
  const value = useContext(Ctx);
  if (!value) throw new Error("Account missing");
  return value;
}

function emailFromToken(token: string): string {
  try {
    const body = token.split(".")[0] ?? "";
    const padded = body.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(body.length / 4) * 4, "=");
    const claims = JSON.parse(atob(padded)) as { email?: string };
    return claims.email ?? "";
  } catch {
    return "";
  }
}
