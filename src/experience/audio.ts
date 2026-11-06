/**
 * Ambient music (RINA-PLAN-v3 §2): modern, wordless, starts on the first "start"
 * click (browsers only allow audio after a gesture), volume 25 %, mute always visible,
 * mute state stored in localStorage (see uiStore).
 *
 * Until a licensed file exists (GitHub issue: ambient music), MUSIC_SRC is null and a
 * soft generated pad plays instead. To use a file: put it in public/audio/ and set MUSIC_SRC.
 */
export const MUSIC_SRC: string | null = null;
export const MUSIC_VOLUME = 0.25;

// warm, slow chord cycle (Hz): Dmaj9 → Bm9 → Gmaj7 → Aadd9 (low register, soft)
const CHORDS = [
  [146.83, 220.0, 277.18, 329.63],
  [123.47, 185.0, 220.0, 277.18],
  [98.0, 146.83, 196.0, 246.94],
  [110.0, 164.81, 220.0, 246.94],
];
const CHORD_SECONDS = 9;

class AmbientMusic {
  private el: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private started = false;
  private muted = false;

  /** Call from a user gesture. Safe to call more than once. */
  start(muted: boolean) {
    this.muted = muted;
    if (this.started) return;
    this.started = true;
    if (MUSIC_SRC) {
      const el = new Audio(MUSIC_SRC);
      el.loop = true;
      el.volume = MUSIC_VOLUME;
      el.muted = muted;
      el.addEventListener('error', () => this.startSynth(), { once: true });
      el.play().catch(() => this.startSynth());
      this.el = el;
    } else {
      this.startSynth();
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.el) this.el.muted = muted;
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : MUSIC_VOLUME, now, 0.4);
      if (!muted && this.ctx.state === 'suspended') void this.ctx.resume();
    }
  }

  stop() {
    this.el?.pause();
    this.el = null;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
    this.started = false;
  }

  private startSynth() {
    if (this.ctx) return;
    this.el = null;
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.gain.setTargetAtTime(this.muted ? 0 : MUSIC_VOLUME, ctx.currentTime, 1.5);
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 900;
      lowpass.connect(master);
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;

      let i = 0;
      const playChord = () => {
        const chord = CHORDS[i++ % CHORDS.length]!;
        const t0 = ctx.currentTime;
        for (const f of chord) {
          for (const detune of [-4, 4]) {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.value = f;
            osc.detune.value = detune;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, t0);
            g.gain.linearRampToValueAtTime(0.06, t0 + 3);
            g.gain.linearRampToValueAtTime(0.045, t0 + CHORD_SECONDS - 1);
            g.gain.linearRampToValueAtTime(0, t0 + CHORD_SECONDS + 2.5);
            osc.connect(g).connect(lowpass);
            osc.start(t0);
            osc.stop(t0 + CHORD_SECONDS + 3);
          }
        }
      };
      playChord();
      this.timer = window.setInterval(playChord, CHORD_SECONDS * 1000);
    } catch {
      /* no audio support — the experience works silently */
    }
  }
}

export const music = new AmbientMusic();
