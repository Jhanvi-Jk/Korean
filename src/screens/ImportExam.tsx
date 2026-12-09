import { useState } from "react";
import { EXAM_PRACTICE_NOTE, parseExam, type ExamPaper } from "../lib/exam";
import { useStore } from "../lib/store";
import { LockedItem } from "../components/Gate";
import { paperUnlocked, syllabusStatus } from "../lib/syllabus";
import { BackButton, Button, PageIntro } from "../components/ui";

const example: ExamPaper = {
  id: "my-paper-2024-04",
  title: "TOPIK II April practice",
  paper: "II",
  note: "Replace this with a paper you downloaded. Do not commit copyrighted files to a public repo.",
  sections: [
    {
      skill: "listening",
      minutes: 60,
      title: "듣기",
      items: [
        {
          id: "L1",
          number: 1,
          type: "picture",
          stem: "Choose the matching picture.",
          stemKo: "알맞은 그림을 고르세요.",
          audio: {
            url: "",
            file: "listening-01.mp3",
            lines: [{ speaker: "여자", ko: "비가 와요. 우산이 있어요.", en: "It is raining." }],
          },
          images: ["umbrella", "bus", "bowl", "bed"],
          choices: ["Umbrella", "Bus", "Soup", "Bed"],
          answer: 0,
          why: "The talk mentions an umbrella.",
          points: 2,
        },
      ],
    },
    {
      skill: "writing",
      minutes: 50,
      title: "쓰기",
      items: [
        {
          id: "W51",
          number: 51,
          type: "writing-51",
          task: "51",
          stem: "Complete the sentence.",
          stemKo: "빈칸을 한 문장으로 쓰세요.",
          choices: [],
          answer: -1,
          points: 10,
          targetMin: 12,
          targetMax: 50,
        },
      ],
    },
    {
      skill: "reading",
      minutes: 70,
      title: "읽기",
      items: [
        {
          id: "R1",
          number: 1,
          type: "notice",
          stem: "When does it close?",
          stemKo: "몇 시에 닫습니까?",
          passageTitle: "도서관",
          passage: ["도서관은 오전 9시부터 오후 6시까지 엽니다."],
          choices: ["6시", "9시", "12시", "문을 닫지 않습니다"],
          answer: 0,
          why: "The notice says 6.",
          points: 2,
        },
      ],
    },
  ],
};

export function ImportExam() {
  const { update } = useStore();
  const [message, setMessage] = useState("");

  return (
    <div className="space-y-4">
      <BackButton onClick={() => history.back()} />
      <PageIntro
        kicker="가져오기"
        title="Load a paper you downloaded"
        body="Past papers from topik.go.kr stay on your computer. This app does not include them. Save the questions you typed, or a file you are allowed to convert, as JSON. Audio files you attach stay on this device and are not uploaded with the account sync."
      />
      <label className="block rounded-3xl border border-dashed border-line bg-paper-2 px-4 py-6 text-center text-sm font-bold">
        Choose a JSON file
        <input
          type="file"
          accept="application/json,.json"
          className="mt-3 block w-full font-normal"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.text().then((raw) => {
              try {
                const parsed = parseExam(JSON.parse(raw) as unknown);
                if ("error" in parsed) {
                  setMessage(parsed.error);
                  return;
                }
                update((prev) => ({
                  ...prev,
                  importedExams: [
                    ...prev.importedExams.filter((exam) => exam.id !== parsed.exam.id),
                    {
                      id: parsed.exam.id,
                      title: parsed.exam.title,
                      paper: parsed.exam.paper,
                      importedAt: new Date().toISOString(),
                      exam: parsed.exam,
                    },
                  ],
                }));
                setMessage(`Loaded ${parsed.exam.title}. It is in Full exam.`);
              } catch {
                setMessage("That file is not JSON.");
              }
            });
          }}
        />
      </label>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button
        variant="quiet"
        onClick={() => {
          const blob = new Blob([JSON.stringify(example, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "topik-import-template.json";
          link.click();
          URL.revokeObjectURL(url);
        }}
      >
        Download a blank template
      </Button>
      <section className="rounded-3xl border border-line bg-paper-2 p-4 text-sm leading-relaxed">
        <h2 className="font-bold">JSON shape</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>`paper`: "I" or "II". `sections` in test order: listening, then writing on II, then reading.</li>
          <li>Each item has `id`, `number`, `type`, `stem`, `choices`, and `answer` (the choice index, or -1 for writing).</li>
          <li>`audio.url` is a link you host. `audio.file` is a filename note. `audio.lines` is the transcript the app can speak if there is no file.</li>
          <li>`images` are picture URLs or the app's scene names (umbrella, bus, library, and the rest).</li>
          <li>`passage` is the reading text. `points` overrides the default score. `vocabIds` feed the weak-word list.</li>
        </ul>
      </section>
    </div>
  );
}

export function ExamHome() {
  const { state } = useStore();
  const imported = state.importedExams;
  const statuses = syllabusStatus(state);
  return (
    <div className="space-y-4">
      <BackButton onClick={() => history.back()} />
      <PageIntro
        kicker="실전"
        title="Full mock"
        body={`TOPIK I is listening 40 minutes, then reading 60. TOPIK II is listening 60, writing 50, a break, then reading 70. The samples are original. A paper you import is listed under them. ${EXAM_PRACTICE_NOTE}`}
      />
      <div className="space-y-2">
        <a href="#/quiz/practice/all" className="block rounded-3xl bg-brand px-4 py-4 text-on-brand">
          <span className="font-bold">Mini mock · taught units only</span>
          <span className="mt-1 block text-sm opacity-90">Always open. Tests only what you have learned.</span>
        </a>
        {sampleList.map((exam) =>
          !paperUnlocked(statuses, exam.paper) ? (
            <LockedItem key={exam.id} title={exam.title} detail={`Opens when every ${exam.paper === "I" ? "level 1–2" : "level 1–4"} unit is done.`} />
          ) : (
          <a key={exam.id} href={`#/exam/${exam.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="font-bold">{exam.title}</span>
            <span className="mt-1 block text-sm text-muted">{exam.detail}</span>
          </a>
          ),
        )}
        {imported.map((exam) => (
          <a key={exam.id} href={`#/exam/${exam.id}`} className="block rounded-3xl border border-line bg-paper-2 px-4 py-4">
            <span className="font-bold">{exam.title}</span>
            <span className="mt-1 block text-sm text-muted">Imported {exam.importedAt.slice(0, 10)} · TOPIK {exam.paper}</span>
          </a>
        ))}
      </div>
      <a href="#/import" className="block text-sm font-bold text-brand">
        Import a paper JSON
      </a>
      <a href="#/reports" className="block text-sm font-bold text-brand">
        Report history
      </a>
    </div>
  );
}

const sampleList = [
  { id: "sample-topik-i", paper: "I" as const, title: "Sample TOPIK I", detail: "Listening 30 questions, 40 min. Reading 40 questions, 60 min." },
  { id: "sample-topik-ii", paper: "II" as const, title: "Sample TOPIK II", detail: "Listening 50 / 60 min, writing 4 / 50 min, break, reading 50 / 70 min." },
];
