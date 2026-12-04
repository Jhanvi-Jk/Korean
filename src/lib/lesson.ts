export interface RecallStep {
  itemIndex: number;
  pass: number;
}

/**
 * Graduated-interval recall inside one lesson.
 * Each new line is introduced, then recalled after about 1, 4, and 8 later steps.
 */
export function buildRecallSequence(count: number): RecallStep[] {
  const steps: RecallStep[] = [];
  const waiting: { itemIndex: number; pass: number; delay: number }[] = [];
  const gaps = [1, 4, 8];
  let next = 0;
  let guard = 0;
  while ((next < count || waiting.length > 0) && guard < 800) {
    guard += 1;
    for (const item of waiting) item.delay -= 1;
    const dueAt = waiting.findIndex((item) => item.delay <= 0);
    if (dueAt >= 0) {
      const due = waiting.splice(dueAt, 1)[0];
      if (due) steps.push({ itemIndex: due.itemIndex, pass: due.pass });
      continue;
    }
    if (next < count) {
      steps.push({ itemIndex: next, pass: 0 });
      gaps.forEach((delay, index) => {
        waiting.push({ itemIndex: next, pass: index + 1, delay });
      });
      next += 1;
      continue;
    }
    waiting.sort((a, b) => a.delay - b.delay);
    const due = waiting.shift();
    if (!due) break;
    steps.push({ itemIndex: due.itemIndex, pass: due.pass });
  }
  return steps;
}

export function recallPauseMs(pass: number): number {
  if (pass <= 0) return 1600;
  if (pass === 1) return 2800;
  if (pass === 2) return 4200;
  return 5600;
}
