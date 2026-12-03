/**
 * Voice coach: counts reps out loud and speaks form cues, in English or Hindi,
 * using the browser's built-in speech (Web Speech API). Free, offline-capable, no upload.
 */
export type VoiceLang = "off" | "en" | "hi";

export const VOICE_LANGS: { id: VoiceLang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिंदी" },
  { id: "off", label: "Off" },
];

/** Spoken lines per feedback id (falls back to the on-screen message in English). */
const CUES: Record<string, { en: string; hi: string }> = {
  frame: { en: "Step back so I can see your whole body", hi: "थोड़ा पीछे जाइए, पूरा शरीर दिखना चाहिए" },
  go: { en: "Ready. Go!", hi: "तैयार? शुरू कीजिए!" },
  "chest-up": { en: "Chest up", hi: "छाती ऊपर रखिए" },
  "straight-back": { en: "Keep your back straight", hi: "कमर सीधी रखिए" },
  "elbow-tucked": { en: "Elbow in", hi: "कोहनी शरीर के पास रखिए" },
  "no-swing": { en: "Don't swing", hi: "शरीर मत झुलाइए" },
  depth: { en: "Go lower", hi: "और नीचे जाइए" },
};

const MILESTONES: Record<number, { en: string; hi: string }> = {
  10: { en: "Ten! Great pace", hi: "दस! बहुत बढ़िया" },
  20: { en: "Twenty! You're on fire", hi: "बीस! शानदार" },
  30: { en: "Thirty! Beast mode", hi: "तीस! कमाल है" },
};

const HI_NUM = ["शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस", "बीस"];

export function cueText(id: string, fallback: string, lang: Exclude<VoiceLang, "off">): string {
  return CUES[id]?.[lang] ?? (lang === "en" ? fallback.replace(/[^\p{L}\p{N}\s,.!?'—-]/gu, "").trim() : "");
}

export function repText(n: number, lang: Exclude<VoiceLang, "off">): string {
  const m = MILESTONES[n];
  if (m) return m[lang];
  return lang === "hi" ? (HI_NUM[n] ?? String(n)) : String(n);
}

interface Synth {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices(): SpeechSynthesisVoice[];
}

function browserSynth(): Synth | null {
  if (typeof window === "undefined") return null;
  return Reflect.has(window, "speechSynthesis") ? window.speechSynthesis : null;
}

export class VoiceCoach {
  private lastCueId = "";
  private lastCueAt = -1e9;
  private lastReps = 0;

  constructor(
    public lang: VoiceLang,
    private synth: Synth | null = browserSynth(),
    private now: () => number = () => performance.now(),
  ) {}

  get supported() {
    return !!this.synth;
  }

  private say(text: string, interrupt: boolean) {
    if (!this.synth || this.lang === "off" || !text) return;
    if (interrupt) this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const tag = this.lang === "hi" ? "hi-IN" : "en-IN";
    u.lang = tag;
    const voice = this.synth.getVoices().find((v) => v.lang === tag) ?? this.synth.getVoices().find((v) => v.lang.startsWith(this.lang));
    if (voice) u.voice = voice;
    u.rate = 1.1;
    this.synth.speak(u);
  }

  /** Call every frame with the counter state; speaks only on changes, with cooldowns. */
  update(reps: number, feedback: { id: string; message: string; level: string }) {
    if (this.lang === "off") return;
    if (reps > this.lastReps) {
      this.lastReps = reps;
      this.say(repText(reps, this.lang), true);
      return;
    }
    if (reps < this.lastReps) this.lastReps = reps; // reset
    if (feedback.level !== "warn" && feedback.id !== "go") return;
    const t = this.now();
    const sameCue = feedback.id === this.lastCueId;
    if (sameCue ? t - this.lastCueAt < 6000 : t - this.lastCueAt < 2500) return;
    this.lastCueId = feedback.id;
    this.lastCueAt = t;
    this.say(cueText(feedback.id, feedback.message, this.lang), false);
  }

  finish(reps: number) {
    if (this.lang === "off") return;
    this.say(this.lang === "hi" ? `शाबाश! ${reps} रेप्स पूरे` : `Well done! ${reps} reps`, true);
  }

  stop() {
    this.synth?.cancel();
  }
}
