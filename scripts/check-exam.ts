import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { levelFromPoints, parseExam, scoreExam, type ExamPaper } from "../src/lib/exam.ts";
import { paceStatus, projectScore } from "../src/lib/pace-math.ts";

assert.equal(levelFromPoints("I", 79).label, "Below level 1");
assert.equal(levelFromPoints("I", 80).level, 1);
assert.equal(levelFromPoints("I", 140).level, 2);
assert.equal(levelFromPoints("II", 119).level, null);
assert.equal(levelFromPoints("II", 120).level, 3);
assert.equal(levelFromPoints("II", 150).level, 4);
assert.equal(levelFromPoints("II", 190).level, 5);
assert.equal(levelFromPoints("II", 230).level, 6);

assert.equal(paceStatus(10, 10), "on-track");
assert.equal(paceStatus(7, 10), "slightly-behind");
assert.equal(paceStatus(5, 10), "behind");
assert.equal(paceStatus(0, 0), "on-track");
assert.equal(projectScore(1, null), 150);
assert.equal(projectScore(1, 190), Math.round(190 * 0.6 + 150 * 0.4));

const papers = JSON.parse(readFileSync(new URL("../src/content/sample-exams.json", import.meta.url), "utf8")) as ExamPaper[];
assert.equal(papers.length, 2);
for (const paper of papers) {
  const parsed = parseExam(paper);
  if ("error" in parsed) throw new Error(parsed.error);
  const responses: Record<string, { choice?: number; text?: string; ms: number }> = {};
  for (const section of paper.sections) {
    for (const item of section.items) {
      responses[item.id] =
        item.answer < 0
          ? { text: "한국어 문장입니다. ".repeat(Math.ceil((item.targetMin ?? 20) / 8)), ms: 1500 }
          : { choice: item.answer, ms: 1000 };
    }
  }
  const report = scoreExam(paper, responses, [{ at: "2026-12-04T00:00:00.000Z", kind: "blur" }], "2026-12-04T00:00:00.000Z");
  assert.ok(report.totalPoints > report.maxPoints * 0.9, `${paper.id} perfect run should be near full marks`);
  assert.equal(report.strikes.length, 1);
}
const rejected = parseExam({ id: "x", title: "x", paper: "I", sections: [] });
assert.equal("error" in rejected, true);
console.log("exam score ok");
