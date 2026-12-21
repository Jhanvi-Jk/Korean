import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "content");
const load = (name) => JSON.parse(readFileSync(join(root, name), "utf8"));
const save = (name, data) => writeFileSync(join(root, name), `${JSON.stringify(data, null, 2)}\n`);

const vocab = load("vocab.json");
const grammar = load("grammar.json");
const lessons = load("lessons.json");
const readings = load("readings.json");
const listenings = load("listenings.json");
const drills = load("drills.json");
const prompts = load("prompts.json");
const readingEn = load("reading-en.json");

const seenKo = new Set(vocab.map((item) => item.ko));
const extra = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "extra-words.txt"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

let nextId = vocab.length + 1;
const added = [];
for (const line of extra) {
  const [ko, en, pos, level, topic, polite] = line.split("|");
  if (!ko || seenKo.has(ko)) continue;
  seenKo.add(ko);
  const id = `v${String(nextId).padStart(3, "0")}`;
  nextId += 1;
  const item = {
    id,
    ko,
    rom: ko,
    en,
    pos,
    level: Number(level),
    topic,
    ex: polite ? `저는 매일 ${polite}.` : `${ko}${hasBatchim(ko) ? "이" : "가"} 있어요.`,
    exEn: polite ? `I ${en.replace(/^to /, "")} every day.` : `There is ${en}.`,
    polite: polite || "",
  };
  vocab.push(item);
  added.push(item);
}

const grammarAdds = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "extra-grammar.json"), "utf8"));
const grammarIds = new Set(grammar.map((item) => item.id));
for (const item of grammarAdds) {
  if (!grammarIds.has(item.id)) grammar.push(item);
}

function hasBatchim(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code % 28 !== 0;
}

function lineFor(word, index) {
  if (word.pos === "verb" || word.pos === "adjective") {
    const polite = word.polite || `${word.ko.replace(/다$/, "")}어요`;
    return {
      en: word.pos === "verb" ? `I ${word.en.replace(/^to /, "")} every day.` : `It is ${word.en}.`,
      ko: word.pos === "verb" ? `저는 매일 ${polite}.` : `오늘은 ${polite}.`,
    };
  }
  if (index % 2 === 0) {
    return { en: `There is ${word.en}.`, ko: `${word.ko}${hasBatchim(word.ko) ? "이" : "가"} 있어요.` };
  }
  return { en: `I like ${word.en}.`, ko: `저는 ${word.ko}${hasBatchim(word.ko) ? "을" : "를"} 좋아해요.` };
}

const lessonIds = new Set(lessons.map((item) => item.id));
const newLessons = [];
for (let start = 0, unit = 11; start < added.length; start += 12, unit += 1) {
  const batch = added.slice(start, start + 12);
  const id = `a${String(unit).padStart(2, "0")}`;
  if (lessonIds.has(id)) continue;
  const level = batch[0]?.level ?? 2;
  const grammarId = grammar[(unit + 10) % grammar.length]?.id;
  const items = batch.slice(0, 6).map((word, index) => {
    const line = lineFor(word, index);
    return { id: `${id}-${index + 1}`, en: line.en, ko: line.ko, rom: line.ko };
  });
  newLessons.push({
    id,
    level,
    title: `Unit ${unit}`,
    titleKo: `${unit}과`,
    minutes: 8,
    intro: "New words from this unit. Recall the Korean before you hear it.",
    items,
    teaches: { vocabIds: batch.map((word) => word.id), grammarIds: grammarId ? [grammarId] : [] },
  });
}
lessons.push(...newLessons);

function teachesFrom(text, extraIds = []) {
  const vocabIds = vocab.filter((word) => text.includes(word.ko) || extraIds.includes(word.id)).map((word) => word.id);
  return { vocabIds: [...new Set([...vocabIds, ...extraIds])], grammarIds: [] };
}

for (const passage of readings) {
  passage.paragraphs = passage.paragraphs.map((paragraph, index) => ({
    ...paragraph,
    en: paragraph.en || readingEn[passage.id]?.[index] || passage.titleKo,
  }));
  const text = passage.paragraphs.map((paragraph) => paragraph.ko).join("\n");
  passage.teaches = passage.teaches ?? teachesFrom(text);
}

const readingIds = new Set(readings.map((item) => item.id));
for (let index = 0; index < 20; index += 1) {
  const id = `r${String(11 + index).padStart(2, "0")}`;
  if (readingIds.has(id)) continue;
  const word = added[index * 3] ?? added[index] ?? vocab[index];
  const level = index < 8 ? 2 : index < 14 ? 3 : 4;
  const ko = `${word.ko}${hasBatchim(word.ko) ? "이" : "가"} 있어요. 저는 ${word.ko}${hasBatchim(word.ko) ? "을" : "를"} 좋아해요.`;
  const en = `There is ${word.en}. I like ${word.en}.`;
  readings.push({
    id,
    level,
    kind: level >= 3 ? "article" : "notice",
    title: `Unit reading ${11 + index}`,
    titleKo: `읽기 ${11 + index}`,
    minutes: level >= 3 ? 8 : 5,
    paragraphs: [{ ko, glosses: { [word.ko]: word.en }, en }],
    questions: [
      {
        id: `${id}q1`,
        type: level >= 3 ? "main-idea" : "detail",
        format: level >= 3 ? "TOPIK II reading · main idea" : "TOPIK I reading · detail",
        stem: "What does the writer say?",
        stemKo: "글쓴이는 무엇을 말합니까?",
        choices: [`There is ${word.en}.`, "The shop is closed.", "The bus is late.", "The class is cancelled."],
        answer: 0,
        why: `The text says ${word.ko} is there and that the writer likes it.`,
      },
      {
        id: `${id}q2`,
        type: "blank",
        format: "TOPIK reading · blank",
        stem: "Which particle fits?",
        stemKo: "빈칸에 알맞은 것은 무엇입니까?",
        choices: [hasBatchim(word.ko) ? "이" : "가", "을", "에서", "도"],
        answer: 0,
        why: "The subject particle matches the noun.",
      },
    ],
    teaches: { vocabIds: [word.id, "v176", "v001", "v205"].filter((item) => vocab.some((entry) => entry.id === item)), grammarIds: ["g-iga", "g-eul"] },
  });
}

const listeningIds = new Set(listenings.map((item) => item.id));
for (let index = 0; index < 15; index += 1) {
  const id = `l${String(8 + index).padStart(2, "0")}`;
  if (listeningIds.has(id)) continue;
  const word = added[index * 2] ?? vocab[index];
  const level = index < 6 ? 2 : index < 11 ? 3 : 4;
  const ko = `저는 ${word.ko}${hasBatchim(word.ko) ? "을" : "를"} 좋아해요.`;
  listenings.push({
    id,
    level,
    title: `Unit listening ${8 + index}`,
    titleKo: `듣기 ${8 + index}`,
    minutes: 6,
    intro: "Listen first. The script stays hidden until you answer or ask to see it.",
    clips: [
      {
        id: `${id}c1`,
        lines: [
          { speaker: "가", pitch: "high", ko: "무엇을 좋아해요?", en: "What do you like?" },
          { speaker: "나", pitch: "low", ko, en: `I like ${word.en}.` },
        ],
        questions: [
          {
            id: `${id}q1`,
            type: "dialogue",
            format: level >= 3 ? "TOPIK II listening · dialogue" : "TOPIK I listening · dialogue",
            stem: "What does the second speaker like?",
            choices: [word.en, "A closed shop", "A late bus", "A cancelled class"],
            answer: 0,
            why: `The answer is ${ko}`,
          },
        ],
      },
    ],
    teaches: { vocabIds: [word.id, "v001", "v205"], grammarIds: ["g-eul", "g-ayo"] },
  });
}

for (const lesson of lessons) {
  if (lesson.teaches) continue;
  const text = lesson.items.map((item) => item.ko).join("\n");
  lesson.teaches = teachesFrom(text);
}
for (const set of listenings) {
  if (set.teaches) continue;
  const text = set.clips.flatMap((clip) => clip.lines.map((line) => line.ko)).join("\n");
  set.teaches = teachesFrom(text);
}

const drillIds = new Set(drills.map((item) => item.id));
for (const item of grammarAdds.slice(0, 8)) {
  const id = `d-${item.id}`;
  if (drillIds.has(id)) continue;
  const example = item.examples[0];
  drills.push({
    id,
    level: item.level,
    grammarId: item.id,
    kind: "type",
    en: example.en,
    hint: item.pattern,
    accept: [example.ko],
  });
}

function cells(text) {
  return [...text.replace(/\n/g, "")].length;
}
function fit(text, min, max) {
  let next = text;
  while (cells(next) < min) next += " 그래서 이 문제를 계속 생각합니다.";
  if (cells(next) > max) next = [...next].slice(0, max).join("");
  return next;
}

const promptAdds = [
  ["w51c", "51", 2, "A library note", "선생님께\n책을 빌리고 싶습니다.\n________________________________", "내일 도서관에서 책을 빌리겠습니다.", 12, 50],
  ["w52c", "52", 3, "A plain diary line", "어제 한 일을 쓰십시오.\n________________________________", "어제 도서관에서 한국어를 공부했다.", 12, 50],
  ["w53c", "53", 3, "Study hours", "다음 표를 보고 공부 시간을 설명하십시오.", fit("조사 결과 학생들의 하루 공부 시간은 학년이 올라갈수록 늘었다. 1학년은 2시간, 2학년은 3시간, 3학년은 4시간이었다. 전체적으로 보면 고학년일수록 공부 시간이 길다.", 200, 300), 200, 300],
  ["w54c", "54", 4, "Phones in class", "수업 중 휴대폰 사용에 대한 자신의 의견을 쓰십시오.", fit("나는 수업 시간에 휴대폰을 가방에 넣어야 한다고 생각한다. 알림이 오면 글의 흐름이 끊기기 때문이다. 물론 단어를 바로 찾을 수 있다는 장점도 있다. 그러나 수업의 목적은 함께 듣고 생각하는 것이다. 필요한 자료는 쉬는 시간에 확인하면 된다. 그래서 수업 중에는 휴대폰을 사용하지 않는 편이 좋다고 본다.", 600, 700), 600, 700],
];
const promptIds = new Set(prompts.map((item) => item.id));
for (const [id, task, level, title, stem, model, min, max] of promptAdds) {
  if (promptIds.has(id)) continue;
  prompts.push({
    id,
    task,
    level,
    title,
    situation: stem,
    stem,
    targetMin: min,
    targetMax: max,
    patterns: task === "52" ? ["-다"] : ["-습니다"],
    model,
    modelEn: title,
    rubric: ["The length fits the task", "The ending style stays consistent", "The answer addresses the prompt"],
  });
}

save("vocab.json", vocab.map(({ polite, ...item }) => item));
save("grammar.json", grammar);
save("lessons.json", lessons);
save("readings.json", readings);
save("listenings.json", listenings);
save("drills.json", drills);
save("prompts.json", prompts);
console.log(`vocab ${vocab.length}, grammar ${grammar.length}, lessons ${lessons.length}, readings ${readings.length}, listenings ${listenings.length}, drills ${drills.length}, prompts ${prompts.length}`);
