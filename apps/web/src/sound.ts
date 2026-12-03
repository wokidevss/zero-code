/* Tiny synthesized UI sounds (Web Audio, no assets). Soft, short, pitched like a glass chime. */
let ctx: AudioContext | null = null;
const tones: Record<string, [number, number][]> = {
  send: [[880, 0]],
  start: [[660, 0], [990, 0.07]],
  done: [[784, 0], [1046, 0.09], [1318, 0.18]],
  ask: [[1046, 0], [880, 0.12]],
  error: [[440, 0], [370, 0.12]],
  pop: [[1200, 0]],
};

/** Mirrors the "Sound effects" setting, so every chime respects mute. */
export const soundState = { on: true };

export function sound(kind: keyof typeof tones) {
  if (!soundState.on) return;
  try {
    ctx ??= new AudioContext();
    const now = ctx.currentTime;
    for (const [freq, at] of tones[kind] ?? []) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, now + at);
      g.gain.linearRampToValueAtTime(0.06, now + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.42);
      o.connect(g).connect(ctx.destination);
      o.start(now + at);
      o.stop(now + at + 0.45);
    }
  } catch {
    // Audio unavailable (autoplay policy or no device); sounds are optional.
  }
}
