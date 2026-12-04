import { readFileSync, writeFileSync } from "node:fs";

const vocab = JSON.parse(readFileSync(new URL("../src/content/vocab.json", import.meta.url), "utf8"));

function tagVocab(text) {
  const hits = vocab.filter((item) => item.ko.length >= 2 && text.includes(item.ko));
  const kept = hits.filter(
    (item) => !hits.some((other) => other.ko !== item.ko && other.ko.includes(item.ko) && text.includes(other.ko)),
  );
  kept.sort((a, b) => b.ko.length - a.ko.length);
  return kept.slice(0, 4).map((item) => item.id);
}

function mc(correct, wrongs, salt) {
  const answer = salt % (wrongs.length + 1);
  const choices = [];
  let w = 0;
  for (let i = 0; i < wrongs.length + 1; i += 1) {
    if (i === answer) choices.push(correct);
    else choices.push(wrongs[w++]);
  }
  return { choices, answer };
}

const scenes = ["umbrella", "soccer", "bowl", "bed", "books", "bus", "bike", "library", "pharmacy", "park", "cafe", "market", "train", "phone", "class", "snow"];

function picture(n, ko, en, scene, salt) {
  const pool = scenes.filter((id) => id !== scene);
  const images = [];
  const answer = salt % 4;
  let p = 0;
  for (let i = 0; i < 4; i += 1) {
    images.push(i === answer ? scene : pool[p++]);
  }
  const labels = { umbrella: "Umbrella in the rain", soccer: "Soccer", bowl: "Soup", bed: "Sleeping", books: "Books", bus: "Bus", bike: "Bicycle", library: "Library", pharmacy: "Pharmacy", park: "Park", cafe: "Cafe", market: "Market", train: "Train", phone: "Phone", class: "Classroom", snow: "Snow" };
  return item({
    id: `pic-${n}`,
    number: n,
    type: "picture",
    stem: "Choose the matching picture.",
    stemKo: "알맞은 그림을 고르세요.",
    audio: { lines: [{ speaker: "여자", ko, en, pitch: "high" }] },
    images,
    choices: images.map((id) => labels[id] ?? id),
    answer,
    why: en,
  });
}

function item(entry) {
  const text = `${entry.stemKo ?? ""} ${(entry.passage ?? []).join(" ")} ${(entry.audio?.lines ?? []).map((line) => line.ko).join(" ")}`;
  return { ...entry, vocabIds: tagVocab(text) };
}

function listen(n, type, lines, stem, stemKo, correct, wrongs, salt) {
  const { choices, answer } = mc(correct, wrongs, salt);
  return item({
    id: `listen-${n}`,
    number: n,
    type,
    stem,
    stemKo,
    audio: { lines },
    choices,
    answer,
    why: correct,
  });
}

const pictureScripts = [
  ["비가 와요. 우산이 있어요.", "It is raining and there is an umbrella.", "umbrella"],
  ["공원에서 축구를 해요.", "Someone plays soccer in the park.", "soccer"],
  ["따뜻한 국을 먹어요.", "Someone eats warm soup.", "bowl"],
  ["지금 침대에서 자요.", "Someone is sleeping in bed.", "bed"],
  ["도서관에서 책을 읽어요.", "Someone reads in the library.", "library"],
  ["버스 정류장에서 기다려요.", "Someone waits at the bus stop.", "bus"],
  ["자전거를 타고 학교에 가요.", "Someone rides a bicycle to school.", "bike"],
  ["약국에서 감기약을 사요.", "Someone buys cold medicine at a pharmacy.", "pharmacy"],
];

const places = [
  ["주스 하나 주세요.", "이천 원입니다.", "Where are they?", "그들은 어디에 있습니까?", "A cafe", ["A classroom", "A hospital", "A station"]],
  ["이 책 빌릴 수 있어요?", "학생증 주세요.", "Where are they?", "대화의 장소는?", "A library", ["A market", "A gym", "Home"]],
  ["감기약이 있어요?", "식사 후에 드세요.", "Where are they?", "두 사람은 어디에 있습니까?", "A pharmacy", ["A bookstore", "A park", "A bus"]],
  ["사과 세 개에 얼마예요?", "사천 원입니다.", "Where are they?", "이 대화는 어디에서 일어납니까?", "A market", ["A classroom", "A library", "A bank"]],
  ["다음 열차는 몇 시예요?", "십 분 뒤입니다.", "Where are they?", "대화의 장소는?", "A station", ["A cafe", "A hospital", "A classroom"]],
  ["이 바지 입어 봐도 돼요?", "탈의실은 왼쪽입니다.", "Where are they?", "두 사람은 어디에 있습니까?", "A clothes shop", ["A pharmacy", "A library", "A park"]],
];

const nexts = [
  ["비가 오네요. 우산이 없어요.", "학교 앞 가게에서 하나 사요.", "What will they do next?", "다음에 무엇을 합니까?", "Buy an umbrella", ["Go to sleep", "Play soccer", "Cancel the test"]],
  ["버스가 이미 떠났어요.", "그럼 지하철을 탑시다.", "What will they do?", "어떻게 갑니까?", "Take the subway", ["Wait only for that bus", "Walk to the airport", "Call a teacher"]],
  ["연필이 없네요.", "서점이 은행 옆이에요. 같이 가요.", "What will they do next?", "다음에 무엇을 합니까?", "Buy a pencil", ["Go to the hospital", "Cook dinner", "Take the exam now"]],
  ["머리가 아파요.", "보건실에 먼저 가세요.", "Where should the student go first?", "학생은 먼저 어디로 갑니까?", "The health room", ["The library", "The bookstore", "Home"]],
];

const announcements = [
  ["토요일 오후 2시에 체육관에서 학교 축제가 있습니다. 학생증을 가져오세요. 비가 오면 강당으로 바꿉니다.", "When is the festival?", "축제는 언제입니까?", "Saturday at 2", ["Friday at 2", "Sunday at 9", "Saturday at 7"], "If it rains, where is it?", "비가 오면 어디로 바뀝니까?", "The auditorium", ["It is canceled", "It stays in the gym", "The library"]],
  ["내일 1교시는 도서관에서 합니다. 교과서를 가져오지 마세요. 학생증만 있으면 됩니다.", "What should students bring?", "무엇을 가져갑니까?", "Only a student ID", ["A textbook", "Lunch", "An umbrella"], "Where is period 1?", "1교시는 어디에서 합니까?", "The library", ["The gym", "The classroom", "The cafe"]],
  ["이번 주만 공책을 30퍼센트 할인합니다. 2층에서 팝니다. 학생증을 보여 주세요.", "What is on sale?", "무엇을 할인합니까?", "Notebooks", ["Novels", "Bags", "Umbrellas"], "What must a student show?", "무엇을 보여 줘야 합니까?", "A student ID", ["Cash", "A parent", "A timetable"]],
];

function linesFrom(text, second) {
  if (!second) return [{ speaker: "안내", ko: text, en: "", pitch: "high" }];
  return [
    { speaker: "여자", ko: text, en: "", pitch: "high" },
    { speaker: "남자", ko: second, en: "", pitch: "low" },
  ];
}

function buildListening(startNumber, count, prefix) {
  const items = [];
  let n = startNumber;
  for (let i = 0; i < 8 && items.length < count; i += 1) {
    const [ko, en, scene] = pictureScripts[i];
    const made = picture(n, ko, en, scene, i + 1);
    made.id = `${prefix}-l-${n}`;
    items.push(made);
    n += 1;
  }
  for (let i = 0; items.length < count && i < 40; i += 1) {
    const row = places[i % places.length];
    const hour = 9 + (i % 5);
    const extra = i >= places.length ? ` ${hour}시입니다.` : "";
    items.push(
      listen(
        n,
        "dialogue",
        linesFrom(row[0] + extra, row[1]),
        row[2],
        row[3],
        row[4],
        row[5],
        i + 2,
      ),
    );
    items[items.length - 1].id = `${prefix}-l-${n}`;
    items[items.length - 1].number = n;
    n += 1;
    if (items.length >= count) break;
    const next = nexts[i % nexts.length];
    items.push(
      listen(n, "response", linesFrom(next[0], next[1]), next[2], next[3], next[4], next[5], i + 3),
    );
    items[items.length - 1].id = `${prefix}-l-${n}`;
    items[items.length - 1].number = n;
    n += 1;
    if (items.length >= count) break;
    const ad = announcements[i % announcements.length];
    items.push(listen(n, "notice", linesFrom(ad[0]), ad[1], ad[2], ad[3], ad[4], i + 4));
    items[items.length - 1].id = `${prefix}-l-${n}`;
    items[items.length - 1].number = n;
    n += 1;
  }
  return items.slice(0, count);
}

const noticePlaces = [
  ["도서관", "책을 빌리려면 학생증이 필요합니다", "음식물", "물"],
  ["체육관", "실내화를 신어야 합니다", "간식", "물병"],
  ["동아리실", "하루 전에 예약해야 합니다", "큰 소리", "노트북"],
  ["급식실", "줄은 12시부터입니다", "도시락 이외의 배달 음식", "물"],
  ["시청각실", "영화 동아리는 목요일입니다", "음식", "필기 도구"],
  ["컴퓨터실", "비밀번호는 매주 바뀝니다", "게임", "수업 파일"],
  ["보건실", "약을 먹은 뒤 10분 쉽니다", "친구 동행 없이 밤새 있기", "학생증"],
  ["음악실", "방과 후 4시까지 엽니다", "음식", "악보"],
  ["과학실", "실험 가운을 입습니다", "음료", "노트"],
  ["미술실", "앞치마는 입구에 있습니다", "간식", "스케치북"],
];

function readingNotices(startNumber, passages, questionsEach, prefix) {
  const items = [];
  let n = startNumber;
  for (let p = 0; p < passages; p += 1) {
    const [place, rule, ban, allow] = noticePlaces[p % noticePlaces.length];
    const open = 8 + (p % 3);
    const close = open + 8;
    const day = ["월", "화", "수", "목", "금"][p % 5];
    const passage = [
      `${place} 안내입니다. ${day}요일에는 ${open}시부터 ${close}시까지 엽니다.`,
      `${rule}. ${ban}은 가져오지 마세요. ${allow}은 가능합니다.`,
    ];
    const title = `${place} 안내`;
    const qs = [
      [`이 장소는 몇 시에 엽니까?`, "What time does it open?", `${open}시`, [`${open + 1}시`, `${close}시`, "열지 않습니다"]],
      [`무엇을 가져오면 안 됩니까?`, "What is not allowed?", ban, [allow, "학생증", "물"]],
      [`몇 시까지 엽니까?`, "Until what time is it open?", `${close}시`, [`${open}시`, `${close - 1}시`, "밤 12시"]],
      [`어느 요일 안내입니까?`, "Which day is this notice about?", `${day}요일`, ["토요일", "일요일", "공휴일"]],
      [`가능한 것은 무엇입니까?`, "What is allowed?", allow, [ban, "배달 음식", "큰 소리"]],
    ];
    for (let q = 0; q < questionsEach; q += 1) {
      const spec = qs[q];
      const { choices, answer } = mc(spec[2], spec[3], p + q + 1);
      items.push(
        item({
          id: `${prefix}-r-${n}`,
          number: n,
          type: q === 0 ? "notice" : q === 1 ? "detail" : "inference",
          stem: spec[1],
          stemKo: spec[0],
          passageTitle: title,
          passage,
          choices,
          answer,
          why: `${spec[2]} is stated in the notice.`,
        }),
      );
      n += 1;
    }
  }
  return items;
}

const writing = [
  {
    id: "w-51",
    number: 51,
    type: "writing-51",
    task: "51",
    stem: "You missed class with a cold. Finish the note in one polite sentence and say when the homework will arrive.",
    stemKo: "선생님께\n오늘 감기에 걸려서 수업에 가지 못했습니다.\n________\n미나 올림",
    choices: [],
    answer: -1,
    points: 10,
    targetMin: 12,
    targetMax: 50,
    model: "숙제는 내일 오전까지 제출하겠습니다.",
    why: "One polite sentence about the homework is enough.",
  },
  {
    id: "w-52",
    number: 52,
    type: "writing-52",
    task: "52",
    stem: "The school paper asks why you study in the library after class. Answer in one or two sentences.",
    stemKo: "방과 후에 도서관에 가는 이유는 무엇입니까?",
    choices: [],
    answer: -1,
    points: 10,
    targetMin: 20,
    targetMax: 90,
    model: "집이 시끄러워서 긴 글을 읽기 어렵습니다. 그래서 도서관에서 복습합니다.",
    why: "Give a reason, then the result.",
  },
  {
    id: "w-53",
    number: 53,
    type: "writing-53",
    task: "53",
    stem: "Describe only these numbers. 200–300 characters. 2학년 100명: 가방에 넣자 62, 반대 25, 잘 모름 13.",
    stemKo: "수업 중 휴대폰, 2학년 100명. 가방에 넣자 62명, 반대 25명, 잘 모름 13명.",
    choices: [],
    answer: -1,
    points: 30,
    targetMin: 200,
    targetMax: 300,
    model: "2학년 100명에게 물었습니다. 가방에 넣자는 답이 62명으로 가장 많았습니다.",
    why: "Name the largest and smallest groups and do not invent numbers.",
  },
  {
    id: "w-54",
    number: 54,
    type: "writing-54",
    task: "54",
    stem: "Should phones go in bags during class? 600–700 characters, two reasons, one school example.",
    stemKo: "고등학교 수업 시간에 휴대폰을 가방에 넣어야 합니까? 600–700자로 쓰세요.",
    choices: [],
    answer: -1,
    points: 50,
    targetMin: 600,
    targetMax: 700,
    model: "제 생각에는 수업 시간에는 휴대폰을 가방에 넣는 것이 좋다고 생각합니다.",
    why: "Opinion first, two reasons, then the opinion again.",
  },
];

const listeningI = buildListening(1, 30, "si");
const readingI = readingNotices(31, 10, 4, "si");
const listeningII = buildListening(1, 50, "sii");
const readingII = readingNotices(1, 10, 5, "sii");

const papers = [
  {
    id: "sample-topik-i",
    title: "한걸음 sample · TOPIK I",
    paper: "I",
    note: "Original practice in the TOPIK I shape: listening 1–30, then reading 31–70. Not a past paper.",
    sections: [
      { skill: "listening", minutes: 40, title: "듣기", items: listeningI },
      { skill: "reading", minutes: 60, title: "읽기", items: readingI },
    ],
  },
  {
    id: "sample-topik-ii",
    title: "한걸음 sample · TOPIK II",
    paper: "II",
    note: "Original practice in the TOPIK II shape: listening, writing, a break, then reading. Not a past paper.",
    sections: [
      { skill: "listening", minutes: 60, title: "듣기", items: listeningII },
      { skill: "writing", minutes: 50, title: "쓰기", items: writing.map((entry) => item(entry)) },
      { skill: "reading", minutes: 70, title: "읽기", items: readingII },
    ],
  },
];

if (listeningI.length !== 30 || readingI.length !== 40) {
  throw new Error(`TOPIK I counts ${listeningI.length} ${readingI.length}`);
}
if (listeningII.length !== 50 || readingII.length !== 50) {
  throw new Error(`TOPIK II counts ${listeningII.length} ${readingII.length}`);
}

writeFileSync(new URL("../src/content/sample-exams.json", import.meta.url), `${JSON.stringify(papers, null, 2)}\n`);
console.log(`sample exams: I ${listeningI.length}+${readingI.length}, II ${listeningII.length}+4+${readingII.length}`);
