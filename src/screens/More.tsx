import { useEffect, useState } from "react";
import { AccountPanel } from "../components/AccountPanel";
import { planFile } from "../content";
import { freshState, migrateState } from "../lib/persist";
import { useStore } from "../lib/store";
import { BackButton, Button, Card, PageIntro } from "../components/ui";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

export function More() {
  return (
    <div>
      <PageIntro kicker="더보기" title="More" body="The plan, the test shape, and the copy of your progress." />
      <div className="space-y-2">
        {[
          ["#/dashboard", "On-track dashboard", "Pace against the plan, and a July projection"],
          ["#/plan", "Study plan", "Every day from 4 Dec 2026 to 10 July 2027"],
          ["#/exam", "Full mock", "Opens after 40 words, 8 patterns, and 24 sentences"],
          ["#/mock", "Short timed sets", "Exam practice before a full paper"],
          ["#/import", "Import a paper", "JSON you made from a file you downloaded"],
          ["#/structure", "How the test is built", "Question counts and level cuts"],
          ["#/settings", "Settings", "Voice, export, install"],
        ].map(([href, title, detail]) => (
          <a key={href} href={href} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="block font-bold">{title}</span>
            <span className="text-sm text-muted">{detail}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function Structure() {
  return (
    <div className="space-y-3">
      <BackButton onClick={() => history.back()} />
      <PageIntro title="The paper test" body="Paper TOPIK I and II do not include a speaking interview. The audio lessons are recall practice, not a speaking exam." />
      <Card>
        <h2 className="font-bold">TOPIK I · levels 1–2 · 200 points</h2>
        <p className="mt-2 text-sm leading-relaxed">Listening questions 1–30, about 40 minutes. Reading questions 31–70, about 60 minutes. Level 1 is 80+. Level 2 is 140+.</p>
      </Card>
      <Card>
        <h2 className="font-bold">TOPIK II · levels 3–6 · 300 points</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Listening 1–50, about 60 minutes. Writing 51–54, 50 minutes: 51–52 sentence completion, 53 a 200–300 character graph description, 54 a 600–700 character opinion. Reading 1–50, about 70 minutes. Each skill is worth 100.
        </p>
        <p className="mt-2 text-sm leading-relaxed">Level 3 is 120+. Level 4 is 150+. Level 5 is 190+. Level 6 is 230+.</p>
      </Card>
      <Card>
        <h2 className="font-bold">Your line</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Floor {planFile.floorLevel}, aim {planFile.aimLevel}. Exam date {planFile.examDate}. Bring the admission ticket, photo ID, pencils, and an eraser. Phones stay outside.
        </p>
      </Card>
    </div>
  );
}

export function Settings() {
  const { state, update, replace } = useStore();
  const [message, setMessage] = useState("");
  const [install, setInstall] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  function exportProgress() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hangyeoreum-progress-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <BackButton onClick={() => history.back()} />
      <PageIntro
        title="On this device"
        body="Progress stays in IndexedDB, with a localStorage copy. The private app syncs the same deck on your phone and your laptop. Export or import a JSON file to bring progress over from the old site."
      />
      <div className="rounded-3xl border border-line bg-paper-2 p-4">
        <h2 className="mb-3 font-bold">Account</h2>
        <AccountPanel />
      </div>
      <label className="block text-sm font-bold">
        Name, optional
        <input
          value={state.settings.name}
          onChange={(event) => update((prev) => ({ ...prev, settings: { ...prev.settings, name: event.target.value } }))}
          className="mt-1 w-full rounded-2xl border border-line bg-paper-2 px-3 py-3 font-normal"
        />
      </label>
      <label className="block text-sm font-bold">
        Exam date
        <input
          type="date"
          value={state.settings.examDate}
          onChange={(event) => update((prev) => ({ ...prev, settings: { ...prev.settings, examDate: event.target.value } }))}
          className="mt-1 w-full rounded-2xl border border-line bg-paper-2 px-3 py-3 font-normal"
        />
      </label>
      <label className="block text-sm font-bold">
        Korean speech rate {state.settings.speechRate.toFixed(2)}
        <input
          type="range"
          min={0.7}
          max={1.1}
          step={0.02}
          value={state.settings.speechRate}
          onChange={(event) =>
            update((prev) => ({ ...prev, settings: { ...prev.settings, speechRate: Number(event.target.value) } }))
          }
          className="mt-2 w-full"
        />
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={state.settings.showRoman}
          onChange={(event) => update((prev) => ({ ...prev, settings: { ...prev.settings, showRoman: event.target.checked } }))}
        />
        Show romanization
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={state.settings.cardDirection === "en-ko"}
          onChange={(event) =>
            update((prev) => ({
              ...prev,
              settings: { ...prev.settings, cardDirection: event.target.checked ? "en-ko" : "ko-en" },
            }))
          }
        />
        Cards: English first, recall Korean
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={state.settings.examMode}
          onChange={(event) => update((prev) => ({ ...prev, settings: { ...prev.settings, examMode: event.target.checked } }))}
        />
        Exam mode: hide English support until you answer
      </label>
      <Card>
        <h2 className="font-bold">Add to home screen</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Android: use the install button if the browser offers it, or the browser menu, then Add to Home screen. iPhone: Share, then Add to Home Screen. The icon is 한걸음. After that, the app opens full screen and the downloaded pages work offline.
        </p>
        {install ? (
          <Button
            className="mt-3 w-full"
            onClick={() => {
              void install.prompt();
              setInstall(null);
            }}
          >
            Install
          </Button>
        ) : null}
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="quiet" onClick={exportProgress}>
          Export JSON
        </Button>
        <label className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border border-line bg-paper-2 px-4 font-bold">
          Import
          <input
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void file.text().then((raw) => {
                try {
                  const next = migrateState(JSON.parse(raw) as unknown);
                  if (!window.confirm("Replace progress on this phone with this file?")) return;
                  replace(next);
                  setMessage("Imported.");
                } catch {
                  setMessage("That file is not a 한걸음 progress export.");
                }
              });
            }}
          />
        </label>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button
        variant="danger"
        className="w-full"
        onClick={() => {
          if (window.confirm("Erase cards, streaks, drafts, and mistakes on this phone?")) replace(freshState());
        }}
      >
        Erase progress
      </Button>
    </div>
  );
}
