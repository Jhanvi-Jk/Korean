// Builds src/content/syllabus.json: 20 units in TOPIK level order.
// Run: node scripts/data-syllabus.mjs
// Topic order follows the beginner → intermediate bands of the
// International Standard Curriculum for Korean (levels 1–4) that TOPIK I/II test.
import { readFileSync, writeFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), "utf8"));
const vocab = load("vocab");
const lessons = load("lessons");
const readings = load("readings");
const listenings = load("listenings");
const drills = load("drills");
const prompts = load("prompts");

const UNITS = [
  // TOPIK I · Level 1
  { id: "u01", band: 1, title: "Hello, I'm…", titleKo: "인사와 소개", topics: ["people"], grammar: ["g-ieyo", "g-eun", "g-ayo"], audio: "a01",
    goals: ["Greet someone and say goodbye", "Say your name and that you are a student", "Ask someone's name"] },
  { id: "u02", band: 1, title: "In class", titleKo: "교실에서", topics: ["school"], grammar: ["g-iga", "g-eul", "g-please"], audio: "a02",
    goals: ["Ask the teacher to repeat or slow down", "Say what you study", "Say you do or don't understand"] },
  { id: "u03", band: 1, title: "Things and where they are", titleKo: "물건과 위치", topics: ["places", "home"], grammar: ["g-e", "g-do"], audio: "a03", reading: "r03", listening: "l01",
    goals: ["Name classroom things", "Say where something is: on, under, next to", "Read a short lost-and-found notice"] },
  { id: "u04", band: 1, title: "Going places", titleKo: "장소와 교통", topics: ["places", "transit", "world"], grammar: ["g-eseo", "g-go"], audio: "a04", reading: "r01", listening: "l02",
    goals: ["Say where you go and how", "Say what you do at a place", "Link two actions with -고"] },
  { id: "u05", band: 1, title: "Time and the week", titleKo: "시간과 요일", topics: ["time", "numbers"], grammar: ["g-an", "g-mot"], audio: "a05", reading: "r02",
    goals: ["Tell the time and the day", "Talk about your daily schedule", "Say you don't or can't do something"] },
  { id: "u06", band: 1, title: "Food and what you want", titleKo: "음식과 주문", topics: ["food", "daily", "health"], grammar: ["g-want", "g-juseyo", "g-lets"], audio: "a06",
    goals: ["Order food and ask the price", "Say what you want to do", "Suggest doing something together"] },
  // TOPIK I · Level 2
  { id: "u07", band: 2, title: "Yesterday", titleKo: "어제 한 일", topics: ["time"], grammar: ["g-past", "g-before", "g-after"], audio: "a07",
    goals: ["Say what you did yesterday", "Put events in order: before, after", "Apologise for being late"] },
  { id: "u08", band: 2, title: "Plans and promises", titleKo: "계획과 약속", topics: ["daily"], grammar: ["g-future", "g-promise", "g-ing"], listening: "l03",
    goals: ["Talk about weekend plans", "Promise to do something", "Say what you are doing now"] },
  { id: "u09", band: 2, title: "Rules and ability", titleKo: "규칙과 능력", topics: ["places"], grammar: ["g-can", "g-must", "g-dont"], audio: "a08", reading: "r06",
    goals: ["Say what you can and cannot do", "Read a building notice", "Say what you must or must not do"] },
  { id: "u10", band: 2, title: "Shopping and comparing", titleKo: "쇼핑과 비교", topics: ["numbers", "food", "transit"], grammar: ["g-than", "g-not"], listening: "l05",
    goals: ["Count with big numbers and counters", "Compare two things", "Understand a short shop advert"] },
  { id: "u11", band: 2, title: "Health and reasons", titleKo: "건강과 이유", topics: ["health", "people", "home"], grammar: ["g-aseo", "g-because", "g-if"], reading: "r05", writing: ["w51a"],
    goals: ["Say you are ill and why", "Give a reason with -아서/어서 and 때문에", "Write a short polite note (Q51)"] },
  { id: "u12", band: 2, title: "School life", titleKo: "학교생활", topics: ["school", "world"], grammar: ["g-try", "g-neyo"], reading: "r04", listening: "l04", writing: ["w51b"],
    goals: ["Understand a school announcement", "Suggest trying something", "Fill a blank in a notice (Q51)"] },
  // TOPIK II · Level 3
  { id: "u13", band: 3, title: "Habits and change", titleKo: "습관과 변화", topics: ["time"], grammar: ["g-become", "g-endup", "g-since"], audio: "a09", reading: "r07",
    goals: ["Describe how something changed", "Say how long since something started", "Read a short survey result"] },
  { id: "u14", band: 3, title: "Decisions", titleKo: "결정", topics: ["numbers"], grammar: ["g-decide", "g-intend", "g-evenif"], reading: "r08",
    goals: ["Say what you decided", "Say what is needed to do something", "Put sentences in order"] },
  { id: "u15", band: 3, title: "What I heard", titleKo: "들은 이야기", topics: ["world"], grammar: ["g-said", "g-seems"], reading: "r09", listening: "l06", writing: ["w52a"],
    goals: ["Pass on what someone said", "Give a careful guess with 것 같다", "Complete a sentence in context (Q52)"] },
  { id: "u16", band: 3, title: "One thing after another", titleKo: "일의 순서", topics: [], grammar: ["g-while", "g-soon"], writing: ["w52b"],
    goals: ["Say something happened while doing another thing", "Say 'as soon as'", "Complete a sentence in context (Q52)"] },
  // TOPIK II · Level 4
  { id: "u17", band: 4, title: "Graphs and numbers", titleKo: "그래프와 숫자", topics: [], grammar: ["g-compared", "g-more"], reading: "r10", listening: "l07", writing: ["w53a"],
    goals: ["Describe a rise and fall", "Compare groups in a chart", "Write a 200–300 character graph answer (Q53)"] },
  { id: "u18", band: 4, title: "Goals and purpose", titleKo: "목표와 목적", topics: [], grammar: ["g-order", "g-sothat", "g-advance"], writing: ["w53b"],
    goals: ["Say the purpose of an action", "Say what you do in advance", "Write a second graph answer (Q53)"] },
  { id: "u19", band: 4, title: "Pros and cons", titleKo: "장단점", topics: ["school"], grammar: ["g-notonly", "g-although", "g-instead"], audio: "a10", writing: ["w54a"],
    goals: ["Give a good point and a bad point", "Say 'not only … but also'", "Plan a 600–700 character opinion (Q54)"] },
  { id: "u20", band: 4, title: "Opinions", titleKo: "의견", topics: [], grammar: ["g-whether", "g-tend", "g-wind"], writing: ["w54b"],
    goals: ["State and support an opinion", "Describe a tendency", "Write a full opinion essay (Q54)"] },
];

const PARTICLES = ["에서", "으로", "부터", "까지", "은", "는", "을", "를", "이", "가", "에", "로", "도", "와", "과", "의", "만"];
const tokens = (text) => text.replace(/\{\{|\}\}/g, " ").split(/[^가-힣]+/).filter(Boolean);
function contains(textTokens, word) {
  return textTokens.some((token) => token === word || (token.startsWith(word) && (word.length >= 2 ? PARTICLES.includes(token.slice(word.length)) || token.length - word.length <= 3 : PARTICLES.includes(token.slice(1)))));
}

function textOf(unit) {
  const parts = [];
  const lesson = lessons.find((item) => item.id === unit.audio);
  if (lesson) parts.push(...lesson.items.map((item) => item.ko));
  const reading = readings.find((item) => item.id === unit.reading);
  if (reading) parts.push(...reading.paragraphs.map((item) => item.ko), ...Object.keys(reading.paragraphs.reduce((all, p) => ({ ...all, ...p.glosses }), {})));
  const listening = listenings.find((item) => item.id === unit.listening);
  if (listening) parts.push(...listening.clips.flatMap((clip) => clip.lines.map((line) => line.ko)));
  return tokens(parts.join(" "));
}

const owner = new Map();
// 1. A word goes to the first unit whose lesson text uses it, if it is not above that unit's band + 1.
for (const unit of UNITS) {
  const unitTokens = textOf(unit);
  for (const word of vocab) {
    if (owner.has(word.id) || word.level > unit.band + 1 || word.level < unit.band - 1) continue;
    if (word.ko.endsWith("다") && word.ko.length > 1) continue; // dictionary forms never appear as written
    if (contains(unitTokens, word.ko)) owner.set(word.id, unit.id);
  }
}
// 2. Topic words, split evenly across the units of that level that name the topic.
for (const band of [1, 2, 3, 4]) {
  const units = UNITS.filter((unit) => unit.band === band);
  const topics = new Set(units.flatMap((unit) => unit.topics));
  for (const topic of topics) {
    const takers = units.filter((unit) => unit.topics.includes(topic));
    const words = vocab.filter((word) => word.level === band && word.topic === topic && !owner.has(word.id));
    words.forEach((word, index) => owner.set(word.id, takers[Math.floor((index * takers.length) / words.length)].id));
  }
  // 3. Everything else at this level (verbs, adjectives, small words, ideas): fill the lightest unit.
  const rest = vocab.filter((word) => word.level === band && !owner.has(word.id));
  for (const word of rest) {
    const counts = units.map((unit) => ({ unit, n: [...owner.values()].filter((id) => id === unit.id).length }));
    counts.sort((a, b) => a.n - b.n || a.unit.id.localeCompare(b.unit.id));
    owner.set(word.id, counts[0].unit.id);
  }
}

// Target dates: level 1 by mid-January, level 2 by end of February,
// level 3 by mid-April, level 4 by the end of May. June–July is mock season.
const BANDS = { 1: ["2026-12-04", "2027-01-17"], 2: ["2027-01-18", "2027-02-28"], 3: ["2027-03-01", "2027-04-15"], 4: ["2027-04-16", "2027-05-31"] };
const day = (iso) => new Date(`${iso}T12:00:00Z`).getTime();
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

const grammarOwner = new Map(UNITS.flatMap((unit) => unit.grammar.map((id) => [id, unit.id])));
const units = UNITS.map((unit) => {
  const peers = UNITS.filter((item) => item.band === unit.band);
  const [start, end] = BANDS[unit.band];
  const span = day(end) - day(start);
  const index = peers.indexOf(unit);
  return {
    id: unit.id,
    number: Number(unit.id.slice(1)),
    level: unit.band,
    paper: unit.band <= 2 ? "I" : "II",
    title: unit.title,
    titleKo: unit.titleKo,
    goals: unit.goals,
    start: iso(day(start) + (span * index) / peers.length),
    target: iso(day(start) + (span * (index + 1)) / peers.length),
    vocabIds: vocab.filter((word) => owner.get(word.id) === unit.id).map((word) => word.id),
    grammarIds: unit.grammar,
    audioId: unit.audio ?? null,
    readingId: unit.reading ?? null,
    listeningId: unit.listening ?? null,
    drillIds: drills.filter((drill) => grammarOwner.get(drill.grammarId) === unit.id).map((drill) => drill.id),
    writingIds: unit.writing ?? [],
  };
});

const levels = [
  { level: 1, paper: "I", name: "TOPIK I · Level 1", goal: "Survive a school day: greetings, classroom, places, time, food." },
  { level: 2, paper: "I", name: "TOPIK I · Level 2", goal: "Everyday tasks: past and plans, rules, shopping, reasons. A stable level 2." },
  { level: 3, paper: "II", name: "TOPIK II · Level 3", goal: "Connected speech: change, decisions, reported speech. The floor for the exam." },
  { level: 4, paper: "II", name: "TOPIK II · Level 4", goal: "Charts and opinions: compare, argue, and write Q53–Q54. The target." },
];

for (const prompt of prompts) if (!units.some((unit) => unit.writingIds.includes(prompt.id))) throw new Error(`prompt ${prompt.id} has no unit`);
writeFileSync(new URL("../src/content/syllabus.json", import.meta.url), `${JSON.stringify({ levels, units }, null, 2)}\n`);
console.log(units.map((unit) => `${unit.id} L${unit.level} ${unit.target} words ${unit.vocabIds.length} grammar ${unit.grammarIds.length} drills ${unit.drillIds.length}`).join("\n"));
