import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "../lib/account";
import { localISO } from "../lib/dates";
import { reviewSnapshot, streakCount } from "../lib/progress";
import { useRoute } from "../lib/route";
import { playTone } from "../lib/sound";
import { useStore } from "../lib/store";
import { Logo } from "./Logo";
import { cx } from "./ui";

const sideExtra = {
  id: "dashboard",
  href: "#/dashboard",
  label: "진도",
  en: "Pace",
  icon: "↗",
  match: (path: string) => path === "/dashboard",
};

const tabs = [
  { id: "today", href: "#/", label: "오늘", en: "Today", icon: "◎", match: (path: string) => path === "/" },
  {
    id: "course",
    href: "#/syllabus",
    label: "과정",
    en: "Course",
    icon: "▤",
    match: (path: string) => path === "/syllabus" || path.startsWith("/unit/"),
  },
  {
    id: "learn",
    href: "#/learn",
    label: "학습",
    en: "Learn",
    icon: "✎",
    match: (path: string) =>
      ["/learn", "/vocab", "/grammar", "/audio", "/read", "/listen", "/study", "/speak", "/write"].some(
        (item) => path === item || path.startsWith(`${item}/`),
      ),
  },
  {
    id: "review",
    href: "#/review",
    label: "복습",
    en: "Review",
    icon: "↺",
    match: (path: string) => path === "/review" || path.startsWith("/mistakes") || path.startsWith("/quiz"),
  },
  {
    id: "more",
    href: "#/more",
    label: "더보기",
    en: "More",
    icon: "⋯",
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", state.settings.theme === "dark" ? "#0f1218" : "#f6f7f9");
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
        <a href="#/" aria-label="한걸음 home">
          <Logo />
        </a>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {[...tabs.slice(0, 2), sideExtra, ...tabs.slice(2)].map((tab) => {
            const on = tab.match(path);
            return (
              <a
                key={tab.id}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
                  on ? "bg-sky-soft font-bold text-brand" : "text-ink hover:bg-paper",
                )}
              >
                <span className="w-5 text-center text-base" aria-hidden="true">
                  {tab.icon}
                </span>
                <span className="flex-1">{tab.en}</span>
                <span className="ko text-xs text-muted">{tab.label}</span>
              </a>
            );
          })}
        </nav>
        <a href="#/settings" className="rounded-xl border border-line bg-paper px-3 py-3 text-sm">
          <span className="block font-bold">{account.email || "Sign in to sync"}</span>
          <span className="mt-1 block text-xs text-muted">{account.user ? account.syncLabel : "Optional account"}</span>
        </a>
      </aside>
      <div className="min-h-dvh md:pl-60">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-paper-2/90 px-4 py-3 backdrop-blur md:px-8">
          <a href="#/" className="shrink-0 md:hidden" aria-label="한걸음 home">
            <Logo subtitle={false} />
          </a>
          <p className="hidden text-sm text-muted md:block">{account.user ? account.syncLabel : "Saved on this device"}</p>
          <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-bold">
            {!online ? <span className="rounded-full bg-gold-soft px-2.5 py-1 text-gold">Offline</span> : null}
            <span className="flex items-center gap-1 rounded-full bg-seal px-2.5 py-1 text-persimmon-deep" title="Days in a row with the plan done">
              <span aria-hidden="true">●</span>
              {streak} day{streak === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              className="rounded-full border border-line bg-paper-2 px-2.5 py-1"
              onClick={() =>
                update((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, theme: prev.settings.theme === "dark" ? "light" : "dark" },
                }))
              }
            >
              {state.settings.theme === "dark" ? "☀ Light" : "☾ Dark"}
            </button>
            <button
              type="button"
              className="rounded-full border border-line bg-paper-2 px-2.5 py-1"
              onClick={() => {
                const next = !state.settings.sound;
                update((prev) => ({ ...prev, settings: { ...prev.settings, sound: next } }));
                playTone(next, "ok");
              }}
            >
              {state.settings.sound ? "♪ On" : "♪ Off"}
            </button>
            {due > 0 ? (
              <a href="#/review" className="rounded-full bg-sky-soft px-2.5 py-1 text-sky">
                {due} due
              </a>
            ) : null}
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-16">
          {children}
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-paper-2 pb-[env(safe-area-inset-bottom)] md:hidden">
          {tabs.map((tab) => {
            const on = tab.match(path);
            return (
              <a
                key={tab.id}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs",
                  on ? "font-bold text-brand" : "text-muted",
                )}
              >
                <span className="text-lg leading-none" aria-hidden="true">
                  {tab.icon}
                </span>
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
