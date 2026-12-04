let audio: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  audio ??= new Ctx();
  return audio;
}

export function playTone(enabled: boolean, kind: "ok" | "miss" | "stamp") {
  if (!enabled) return;
  const ctx = context();
  if (!ctx) return;
  void ctx.resume();
  const now = ctx.currentTime;
  const notes = kind === "ok" ? [523, 659, 784] : kind === "stamp" ? [392, 523] : [220, 196];
  notes.forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "miss" ? "triangle" : "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02 + index * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18 + index * 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + index * 0.08);
    osc.stop(now + 0.22 + index * 0.08);
  });
}
