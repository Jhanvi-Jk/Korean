import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AuthError,
  acceptInvite,
  getSettings,
  getUser,
  handleAuthCallback,
  login,
  logout,
  oauthLogin,
  requestPasswordRecovery,
  signup,
  updateUser,
  type Settings,
  type User,
} from "@netlify/identity";
import { pushProgress } from "./sync";
import { useStore } from "./store";

const OAUTH = ["google", "github", "gitlab", "bitbucket"] as const;
type OauthName = (typeof OAUTH)[number];

const INVITE_KEY = "hangyeoreum-invite";
const RECOVERY_KEY = "hangyeoreum-recovery";

export interface AccountApi {
  ready: boolean;
  user: User | null;
  email: string;
  syncLabel: string;
  notice: string;
  disableSignup: boolean;
  oauth: OauthName[];
  needsNewPassword: boolean;
  inviteToken: string;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  startOauth: (provider: OauthName) => void;
  sendReset: (email: string) => Promise<void>;
  setPassword: (password: string) => Promise<void>;
  finishInvite: (password: string) => Promise<void>;
}

const Ctx = createContext<AccountApi | null>(null);

export function prepareAuthCallback(): void {
  const hash = window.location.hash;
  if (!hash.includes("_token") && !hash.includes("access_token")) return;
  void handleAuthCallback()
    .then((result) => {
      if (result?.type === "invite" && result.token) sessionStorage.setItem(INVITE_KEY, result.token);
      if (result?.type === "recovery") sessionStorage.setItem(RECOVERY_KEY, "1");
      if (!window.location.hash.startsWith("#/")) window.location.hash = "#/";
    })
    .catch(() => {
      sessionStorage.setItem("hangyeoreum-auth-error", "That sign-in link has expired. Request a new one from Settings.");
    });
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state, replace } = useStore();
  const stateRef = useRef(state);
  stateRef.current = state;
  const applying = useRef(false);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [syncLabel, setSyncLabel] = useState("Saved on this device");
  const [notice, setNotice] = useState("");
  const [needsNewPassword, setNeedsNewPassword] = useState(() => sessionStorage.getItem(RECOVERY_KEY) === "1");
  const [inviteToken, setInviteToken] = useState(() => sessionStorage.getItem(INVITE_KEY) ?? "");

  useEffect(() => {
    const stored = sessionStorage.getItem("hangyeoreum-auth-error");
    if (stored) {
      setNotice(stored);
      sessionStorage.removeItem("hangyeoreum-auth-error");
    }
    let alive = true;
    void (async () => {
      const current = await getUser();
      if (!alive) return;
      setUser(current);
      try {
        const next = await getSettings();
        if (alive) setSettings(next);
      } catch {
        if (alive) setSettings(null);
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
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
    const onFocus = () => {
      void run();
    };
    const onOnline = () => {
      void run();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
  }, [ready, user, state, replace]);

  const api = useMemo<AccountApi>(() => {
    const fail = (error: unknown) => {
      if (error instanceof AuthError) setNotice(error.message);
      else setNotice("Sign-in did not finish. On this address it needs the Netlify site, with Identity turned on.");
    };
    return {
      ready,
      user,
      email: user?.email ?? "",
      syncLabel: user ? syncLabel : "Saved on this device",
      notice,
      disableSignup: settings?.disableSignup ?? false,
      oauth: OAUTH.filter((name) => settings?.providers[name]),
      needsNewPassword,
      inviteToken,
      signUp: async (email, password) => {
        setNotice("");
        try {
          const created = await signup(email, password);
          if (created.confirmedAt) {
            setUser(created);
            setSyncLabel("Syncing…");
          } else {
            setNotice("Check your email and open the confirmation link. Then log in here.");
          }
        } catch (error) {
          fail(error);
        }
      },
      signIn: async (email, password) => {
        setNotice("");
        try {
          const next = await login(email, password);
          setUser(next);
          setSyncLabel("Syncing…");
        } catch (error) {
          fail(error);
        }
      },
      signOut: async () => {
        setNotice("");
        try {
          await logout();
        } catch (error) {
          fail(error);
        }
        setUser(null);
        setSyncLabel("Saved on this device");
      },
      startOauth: (provider) => {
        try {
          oauthLogin(provider);
        } catch {
          /* The browser is leaving for the provider. */
        }
      },
      sendReset: async (email) => {
        setNotice("");
        try {
          await requestPasswordRecovery(email);
          setNotice("If that email has an account, a reset link is on its way.");
        } catch (error) {
          fail(error);
        }
      },
      setPassword: async (password) => {
        setNotice("");
        try {
          const next = await updateUser({ password });
          sessionStorage.removeItem(RECOVERY_KEY);
          setNeedsNewPassword(false);
          setUser(next);
          setNotice("Password updated.");
        } catch (error) {
          fail(error);
        }
      },
      finishInvite: async (password) => {
        setNotice("");
        try {
          const next = await acceptInvite(inviteToken, password);
          sessionStorage.removeItem(INVITE_KEY);
          setInviteToken("");
          setUser(next);
        } catch (error) {
          fail(error);
        }
      },
    };
  }, [ready, user, syncLabel, notice, settings, needsNewPassword, inviteToken]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAccount(): AccountApi {
  const value = useContext(Ctx);
  if (!value) throw new Error("Account missing");
  return value;
}
