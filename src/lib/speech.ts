export interface VoiceSet {
  korean: SpeechSynthesisVoice | null;
  english: SpeechSynthesisVoice | null;
  all: SpeechSynthesisVoice[];
}

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !window.speechSynthesis) return Promise.resolve([]);
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);
  return new Promise((resolve) => {
    const finish = () => resolve(window.speechSynthesis.getVoices());
    const timer = window.setTimeout(finish, 900);
    window.speechSynthesis.onvoiceschanged = () => {
      window.clearTimeout(timer);
      finish();
    };
  });
}

export function pickVoices(voices: SpeechSynthesisVoice[]): VoiceSet {
  const korean =
    voices.find((voice) => /ko[-_]?kr/i.test(voice.lang)) ??
    voices.find((voice) => /^ko/i.test(voice.lang)) ??
    null;
  const english =
    voices.find((voice) => /^en[-_]?us/i.test(voice.lang)) ??
    voices.find((voice) => /^en/i.test(voice.lang)) ??
    null;
  return { korean, english, all: voices };
}

export function speakText(
  text: string,
  options: { lang: string; rate: number; voice: SpeechSynthesisVoice | null; pitch?: number },
): Promise<"spoken" | "silent"> {
  if (typeof window === "undefined" || !window.speechSynthesis || !options.voice) {
    return Promise.resolve("silent");
  }
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.lang;
    utterance.rate = options.rate;
    utterance.pitch = options.pitch ?? 1;
    utterance.voice = options.voice;
    utterance.onend = () => resolve("spoken");
    utterance.onerror = () => resolve("silent");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeech(): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
}

export function waitMs(ms: number, isStopped: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (isStopped() || Date.now() - started >= ms) {
        window.clearInterval(timer);
        resolve();
      }
    }, 40);
  });
}
