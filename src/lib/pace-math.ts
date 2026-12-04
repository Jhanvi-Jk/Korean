export type PaceStatus = "on-track" | "slightly-behind" | "behind";

export function paceStatus(actual: number, expected: number): PaceStatus {
  if (expected <= 0) return "on-track";
  const ratio = actual / expected;
  if (ratio >= 0.85) return "on-track";
  if (ratio >= 0.6) return "slightly-behind";
  return "behind";
}

export function overallStatus(statuses: PaceStatus[]): PaceStatus {
  if (statuses.includes("behind")) return "behind";
  if (statuses.includes("slightly-behind")) return "slightly-behind";
  return "on-track";
}

export function projectScore(ratio: number, latestPoints: number | null): number {
  const pacePoints = Math.round(Math.min(260, Math.max(40, 150 * Math.max(ratio, 0.35))));
  if (latestPoints == null) return pacePoints;
  return Math.round(latestPoints * 0.6 + pacePoints * 0.4);
}
