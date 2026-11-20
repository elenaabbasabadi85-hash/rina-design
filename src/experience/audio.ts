/**
 * Ambient music (RINA-PLAN-v3 §2): modern, wordless, starts on the first "start"
 * click (browsers only allow audio after a gesture), mute always visible,
 * mute state stored in localStorage (see uiStore).
 *
 * The music is public/audio/ambient.mp3 (a 30 s wordless piano/pad piece). It is decoded
 * once and looped on the Web Audio clock with a crossfade: every copy starts XFADE_S before
 * the previous one ends, the two overlapping with equal-power fades, so the loop point has
 * no gap or jump. Played at FILE_VOLUME. If the file cannot be fetched or decoded, the
 * generated pad below plays instead (kept on purpose — never delete it).
 *
 * Feedback 1 (Azar 1405): the earlier pad was found unsettling (triangle waves, minor and
 * major-7th colours, detuned pairs that beat). Now: pure sine tones, plain major triads in
 * a low open voicing, long slow swells, a warm low-pass, half the volume. And it never stops
 * abruptly: every stop fades out over FADE_OUT_S.
 */
export const MUSIC_SRC: string | null = '/audio/ambient.mp3';
/** loudness of the file — tune here; kept soft so it sits under a spoken presentation */
export const FILE_VOLUME = 0.1;
/** how long the end of one copy of the file overlaps the start of the next */
export const XFADE_S = 4;
/** the generated pad's loudness: half of the earlier 0.25 */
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
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private nextAt = 0;
  private chord = 0;
  private fadeTimer: number | null = null;
  private started = false;
  private muted = false;
  private source: 'file' | 'synth' | null = null;
  private loops = 0;
  private gen = 0;

  /** for tests / debugging: what is playing */
  get state() {
    return { started: this.started, source: this.source, loops: this.loops, ctx: this.ctx?.state ?? null, crossfadeS: XFADE_S };
  }

  private level() {
    return this.muted ? 0 : this.source === 'file' ? FILE_VOLUME : MUSIC_VOLUME;
  }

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
    if (MUSIC_SRC) void this.startFile(MUSIC_SRC);
    else this.startSynth();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.setTargetAtTime(this.level(), now, 0.4);
      if (!muted && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
  }

  /** Fades out over FADE_OUT_S, then releases the audio. Never cuts. */
  stop() {
    if (!this.started) return;
    this.started = false;
    const ctx = this.ctx;
    const master = this.master;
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
    this.gen++; // a file still loading must not start after this
    this.source = null;
    this.loops = 0;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }

  /** context + master gain, created inside the user gesture so the browser allows it */
  private ensureCtx() {
    if (this.ctx && this.master) return { ctx: this.ctx, master: this.master };
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    // blocked autoplay must never throw; a later unmute/start resumes it
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return { ctx, master };
  }

  private fadeIn() {
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 1.5);
  }

  /** decode the file once, then loop it with overlapping, crossfaded copies */
  private async startFile(src: string) {
    const gen = this.gen;
    let ctx: AudioContext;
    let master: GainNode;
    try {
      ({ ctx, master } = this.ensureCtx());
    } catch {
      return; // no audio support — the experience works silently
    }
    let buf: AudioBuffer;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.arrayBuffer();
      buf = await ctx.decodeAudioData(data);
      if (buf.duration < XFADE_S * 3) throw new Error('file too short to crossfade');
    } catch {
      if (gen === this.gen && this.started) this.startSynth();
      return;
    }
    if (gen !== this.gen || this.ctx !== ctx) return; // stopped while loading
    this.source = 'file';
    this.fadeIn();
    const period = buf.duration - XFADE_S;
    const playCopy = (t0: number) => {
      const node = ctx.createBufferSource();
      node.buffer = buf;
      const g = ctx.createGain();
      // equal-power curves: the sum of the two overlapping copies stays level
      const n = 64;
      const up = new Float32Array(n);
      const down = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1);
        up[i] = Math.sin((x * Math.PI) / 2);
        down[i] = Math.cos((x * Math.PI) / 2);
      }
      if (this.loops === 0) g.gain.setValueAtTime(1, t0);
      else g.gain.setValueCurveAtTime(up, t0, XFADE_S);
      g.gain.setValueCurveAtTime(down, t0 + period, XFADE_S);
      node.connect(g).connect(master);
      node.start(t0);
      node.stop(t0 + buf.duration + 0.05);
      this.loops++;
    };
    this.nextAt = ctx.currentTime + 0.05;
    const tick = () => {
      while (this.nextAt < ctx.currentTime + XFADE_S + 2) {
        playCopy(this.nextAt);
        this.nextAt += period;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 1000);
  }

  private startSynth() {
    if (this.source === 'synth') return;
    try {
      const { ctx, master } = this.ensureCtx();
      this.source = 'synth';
      this.fadeIn();
      // warm: only the low, round part of the sound
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 650;
      lowpass.Q.value = 0.5;
      lowpass.connect(master);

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
// read-only handle so a browser test can see what is playing
if (typeof window !== 'undefined') (window as unknown as { __music?: AmbientMusic }).__music = music;
