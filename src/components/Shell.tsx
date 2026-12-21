import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "../lib/account";
import { localISO } from "../lib/dates";
import { reviewSnapshot, streakCount } from "../lib/progress";
import { useRoute } from "../lib/route";
import { playTone } from "../lib/sound";
import { useStore } from "../lib/store";
import { Mascot, Seal } from "./Mascot";
import { cx } from "./ui";

const sideExtra = {
  id: "dashboard",
  href: "#/dashboard",
  label: "진도",
  en: "Pace",
  match: (path: string) => path === "/dashboard",
};

const tabs = [
  { id: "today", href: "#/", label: "오늘", en: "Today", match: (path: string) => path === "/" },
  {
    id: "learn",
    href: "#/learn",
    label: "학습",
    en: "Learn",
    match: (path: string) =>
      ["/learn", "/vocab", "/grammar", "/audio", "/read", "/listen", "/study", "/speak"].some(
        (item) => path === item || path.startsWith(`${item}/`),
      ),
  },
  {
    id: "review",
    href: "#/review",
    label: "복습",
    en: "Review",
    match: (path: string) => path === "/review" || path.startsWith("/mistakes"),
  },
  {
    id: "write",
    href: "#/write",
    label: "쓰기",
    en: "Write",
    match: (path: string) => path === "/write" || path.startsWith("/write/"),
  },
  {
    id: "more",
    href: "#/more",
    label: "더보기",
    en: "More",
    match: (path: string) =>
      ["/more", "/plan", "/settings", "/mock", "/structure", "/exam", "/import", "/reports", "/report"].some(
        (item) => path === item || path.startsWith(`${item}/`),
      ),
  },
];

export function Shell({ children }: { children: ReactNode }) {
  const { path } = useRoute();
  const { state, update } = useStore();
  const account = useAccount();
  const [online, setOnline] = useState(() => navigator.onLine);
  const streak = streakCount(state);
  const { due } = reviewSnapshot(state);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", state.settings.theme === "dark" ? "#241c16" : "#f6ead6");
  }, [state.settings.theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-paper-2 px-4 py-6 md:flex">
        <a href="#/" className="flex items-center gap-2">
          <Mascot />
          <span>
            <span className="ko-display block text-3xl leading-none">한걸음</span>
            <span className="text-sm text-muted">one step a day</span>
          </span>
        </a>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {[tabs[0], sideExtra, ...tabs.slice(1)].map((tab) => {
            const on = tab.match(path);
            return (
              <a
                key={tab.id}
                href={tab.href}
                className={cx(
                  "rounded-2xl px-3 py-3 text-sm",
                  on ? "bg-seal font-bold text-persimmon-deep" : "text-ink hover:bg-paper",
                )}
              >
                <span className="block">{tab.en}</span>
                <span className="text-xs text-muted">{tab.label}</span>
              </a>
            );
          })}
        </nav>
        <a href="#/settings" className="rounded-2xl border border-line bg-paper px-3 py-3 text-sm">
          <span className="block font-bold">{account.email || "Saved on this device"}</span>
          <span className="mt-1 block text-xs text-muted">{account.user ? account.syncLabel : "Open the private app to sync"}</span>
        </a>
      </aside>
      <div className="min-h-dvh md:pl-60">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur md:px-8">
          <a href="#/" className="ko-display shrink-0 whitespace-nowrap text-2xl leading-none md:hidden">
            한걸음
          </a>
          <p className="hidden text-sm text-muted md:block">{account.user ? account.syncLabel : "Saved on this device"}</p>
          <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-bold">
            <span className={cx("rounded-full px-2 py-1", online ? "bg-pine-soft text-pine" : "bg-gold-soft text-gold")}>
              {online ? "Online" : "Offline"}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-seal px-2 py-1 text-persimmon-deep">
              {streak > 0 ? <Seal label="학" /> : null}
              {streak} day streak
            </span>
            <button
              type="button"
              className="rounded-full bg-paper-2 px-2 py-1"
              onClick={() =>
                update((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, theme: prev.settings.theme === "dark" ? "light" : "dark" },
                }))
              }
            >
              {state.settings.theme === "dark" ? "Light" : "Dark"}
            </button>
            <button
              type="button"
              className="rounded-full bg-paper-2 px-2 py-1"
              onClick={() => {
                const next = !state.settings.sound;
                update((prev) => ({ ...prev, settings: { ...prev.settings, sound: next } }));
                playTone(next, "ok");
              }}
            >
              {state.settings.sound ? "Sound on" : "Muted"}
            </button>
            {due > 0 ? <span className="rounded-full bg-sky-soft px-2 py-1 text-sky">{due} due</span> : null}
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:px-8 md:pb-16">
          {children}
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-paper-2 pb-[env(safe-area-inset-bottom)] md:hidden">
          {tabs.map((tab) => {
            const on = tab.match(path);
            return (
              <a
                key={tab.id}
                href={tab.href}
                className={cx(
                  "flex min-h-16 flex-col items-center justify-center text-xs",
                  on ? "font-bold text-persimmon-deep" : "text-muted",
                )}
              >
                <span className="text-sm">{tab.label}</span>
                <span>{tab.en}</span>
              </a>
            );
          })}
        </nav>
        <p className="sr-only">Today is {localISO()}.</p>
      </div>
    </div>
  );
}
