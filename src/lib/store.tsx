import { openDB } from "idb";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { freshState, migrateState, type Persisted } from "./persist";
import { stampTaught } from "./taught";

const DB_NAME = "hangyeoreum";
const STORE = "kv";
const KEY = "state";
const LS_KEY = "hangyeoreum-v1";

async function readDb(): Promise<unknown> {
  const db = await openDB(DB_NAME, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
    },
  });
  return db.get(STORE, KEY);
}

async function writeDb(state: Persisted): Promise<void> {
  const db = await openDB(DB_NAME, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
    },
  });
  await db.put(STORE, state, KEY);
}

async function loadState(): Promise<Persisted> {
  try {
    const fromDb = await readDb();
    if (fromDb) return migrateState(fromDb);
  } catch {
    /* IndexedDB can be blocked; localStorage is the backup. */
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return migrateState(JSON.parse(raw) as unknown);
  } catch {
    /* ignore broken backup */
  }
  return freshState();
}

async function saveState(state: Persisted): Promise<void> {
  const trimmed =
    state.activities.length > 2500
      ? { ...state, activities: state.activities.slice(-2000) }
      : state;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(trimmed));
  } catch {
    /* private mode can refuse the write */
  }
  try {
    await writeDb(trimmed);
  } catch {
    /* the localStorage copy still holds progress */
  }
}

interface StoreApi {
  state: Persisted;
  update: (fn: (prev: Persisted) => Persisted) => void;
  replace: (next: Persisted) => void;
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted | null>(null);

  useEffect(() => {
    let alive = true;
    void loadState().then((loaded) => {
      if (alive) setState(stampTaught(loaded));
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    const timer = window.setTimeout(() => {
      void saveState(state);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [state]);

  const api = useMemo<StoreApi | null>(() => {
    if (!state) return null;
    return {
      state,
      update: (fn) =>
        setState((prev) => {
          if (!prev) return prev;
          const next = stampTaught(fn(prev));
          if (next.settings !== prev.settings && next.settingsAt === prev.settingsAt) {
            return { ...next, settingsAt: new Date().toISOString() };
          }
          return next;
        }),
      replace: (next) => setState(stampTaught(migrateState(next))),
    };
  }, [state]);

  if (!api) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <p className="text-3xl font-bold text-ink">한걸음</p>
          <p className="mt-2 text-muted">Opening your deck on this phone.</p>
        </div>
      </div>
    );
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): StoreApi {
  const value = useContext(Ctx);
  if (!value) throw new Error("Store missing");
  return value;
}
