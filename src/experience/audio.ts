/**
 * Ambient music (RINA-PLAN-v3 §2): modern, wordless, starts on the first "start"
 * click (browsers only allow audio after a gesture), mute always visible,
 * mute state stored in localStorage (see uiStore).
 *
 * Until a licensed file exists (GitHub issue: ambient music), MUSIC_SRC is null and a
 * soft generated pad plays instead. To use a file: put it in public/audio/ and set MUSIC_SRC
 * (e.g. '/audio/ambient.mp3'); the file then plays, looped, at MUSIC_VOLUME. If it fails to
 * load, the pad plays instead.
 *
 * Feedback 1 (Azar 1405): the earlier pad was found unsettling (triangle waves, minor and
 * major-7th colours, detuned pairs that beat). Now: pure sine tones, plain major triads in
 * a low open voicing, long slow swells, a warm low-pass, half the volume. And it never stops
 * abruptly: every stop fades out over FADE_OUT_S.
 */
export const MUSIC_SRC: string | null = null;
/** half of the earlier 0.25 */
export const MUSIC_VOLUME = 0.125;
/** a stop (leaving the space) fades out over this long instead of cutting */
export const FADE_OUT_S = 1.5;

/**
 * Warm, slow chord cycle (Hz), major triads only, open low voicing:
 * F → B♭ → F → C (I–IV–I–V in F major). Root an octave below, fifth, third on top.
 */
export const CHORDS: readonly (readonly number[])[] = [
  [87.31, 130.81, 174.61, 220.0], // F2 C3 F3 A3
  [116.54, 174.61, 233.08, 293.66], // B♭2 F3 B♭3 D4
  [87.31, 130.81, 174.61, 220.0], // F2 C3 F3 A3
  [65.41, 130.81, 196.0, 329.63], // C2 C3 G3 E4
];
/** each chord's length; the swells overlap so there is never a gap */
export const CHORD_SECONDS = 12;
const ATTACK_S = 5;
const RELEASE_S = 6;
/** per-voice peak (several voices sum under the master gain) */
const VOICE_GAIN = 0.07;

class AmbientMusic {
  private el: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private nextAt = 0;
  private chord = 0;
  private fadeTimer: number | null = null;
  private started = false;
  private muted = false;

  /** Call from a user gesture. Safe to call more than once. */
  start(muted: boolean) {
    this.muted = muted;
    if (this.fadeTimer !== null) {
      // came back while a stop was fading out: cancel the stop and swell back in
      window.clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
      this.started = true;
      this.setMuted(muted);
      return;
    }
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
    if (this.el) {
      this.el.muted = muted;
      this.el.volume = MUSIC_VOLUME;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.setTargetAtTime(muted ? 0 : MUSIC_VOLUME, now, 0.4);
      if (!muted && this.ctx.state === 'suspended') void this.ctx.resume();
    }
  }

  /** Fades out over FADE_OUT_S, then releases the audio. Never cuts. */
  stop() {
    if (!this.started) return;
    this.started = false;
    const el = this.el;
    const ctx = this.ctx;
    const master = this.master;
    if (el) {
      const from = el.volume;
      const t0 = performance.now();
      const step = () => {
        if (this.el !== el || this.started) return;
        const k = Math.min(1, (performance.now() - t0) / (FADE_OUT_S * 1000));
        el.volume = from * (1 - k);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    if (ctx && master) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + FADE_OUT_S);
    }
    this.fadeTimer = window.setTimeout(() => this.release(), FADE_OUT_S * 1000 + 100);
  }

  private release() {
    this.fadeTimer = null;
    this.el?.pause();
    this.el = null;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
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
      // warm: only the low, round part of the sound
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 650;
      lowpass.Q.value = 0.5;
      lowpass.connect(master);
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;

      const playChord = (t0: number) => {
        const chord = CHORDS[this.chord++ % CHORDS.length]!;
        const end = t0 + CHORD_SECONDS + RELEASE_S;
        chord.forEach((f, i) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          const g = ctx.createGain();
          // the bass a little softer, the top voice softest: no edge anywhere
          const peak = VOICE_GAIN * (i === 0 ? 0.8 : i === chord.length - 1 ? 0.6 : 1);
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(peak, t0 + ATTACK_S);
          g.gain.setValueAtTime(peak, t0 + CHORD_SECONDS);
          g.gain.linearRampToValueAtTime(0, end);
          osc.connect(g).connect(lowpass);
          osc.start(t0);
          osc.stop(end + 0.1);
        });
      };
      // scheduled on the audio clock a few seconds ahead, so a busy page (loading the 3D
      // stations, decoding photos) can never leave a gap
      this.nextAt = ctx.currentTime + 0.05;
      const tick = () => {
        while (this.nextAt < ctx.currentTime + 4) {
          playChord(this.nextAt);
          this.nextAt += CHORD_SECONDS;
        }
      };
      tick();
      this.timer = window.setInterval(tick, 1000);
    } catch {
      /* no audio support — the experience works silently */
    }
  }
}

export const music = new AmbientMusic();
