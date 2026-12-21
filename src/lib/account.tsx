import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { pushProgress, readViewer } from "./sync";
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

  useEffect(() => {
    void readViewer().then((viewer) => {
      if (viewer) setUser({ email: viewer.email });
      setReady(true);
    });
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
      notice: "",
      recoveryCode: "",
      signUp: async () => undefined,
      signIn: async () => undefined,
      signOut: () => undefined,
      recover: async () => undefined,
      dismissRecovery: () => undefined,
    }),
    [ready, user, syncLabel],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAccount(): AccountApi {
  const value = useContext(Ctx);
  if (!value) throw new Error("Account missing");
  return value;
}
