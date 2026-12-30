import type { BiomeSection, Judgment, Lane } from '../types/game';

const SCALE_HEROIC = [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33]; // A minor / C major epic
const SCALE_MIDNIGHT = [196, 233.08, 261.63, 293.66, 349.23, 392.0, 466.16, 523.25]; // G minor
const SCALE_MEADOW = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]; // C major bright
const SCALE_STORM = [164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0]; // E minor dark

export class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private lastSynthBeat = -1;
  private holdOscs: Array<{ osc: OscillatorNode; gain: GainNode } | null> = [null, null, null, null];
  private lastHitSfxMs: [number, number, number, number] = [0, 0, 0, 0];
  private lastMissSfxMs = 0;

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.stopHoldTone(0);
      this.stopHoldTone(1);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public resetMusicCursor() {
    this.lastSynthBeat = -1;
    this.lastHitSfxMs = [0, 0, 0, 0];
    this.lastMissSfxMs = 0;
    for (let i = 0; i < 4; i++) {
      this.stopHoldTone(i as Lane);
    }
  }

  public playHitSfx(lane: Lane, judgment: Judgment, isHoldHead = false) {
    if (this.muted) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (judgment === 'MISS') {
      if (nowPerf - this.lastMissSfxMs < 75) return;
      this.lastMissSfxMs = nowPerf;
    } else {
      const dtLane = nowPerf - this.lastHitSfxMs[lane];
      if (dtLane < 28) return;
      this.lastHitSfxMs[lane] = nowPerf;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (judgment === 'MISS') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    const laneFreqs = [523.25, 587.33, 659.25, 783.99];
    const baseFreq = laneFreqs[lane] ?? 523.25;
    const mul = judgment === 'PERFECT' ? 1.0 : judgment === 'GREAT' ? 0.94 : 0.85;

    osc.type = isHoldHead ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq * mul, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * mul * 1.18, now + 0.045);

    const vol = judgment === 'PERFECT' ? 0.34 : judgment === 'GREAT' ? 0.26 : 0.18;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHoldHead ? 0.16 : 0.11));

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);

    const minOtherGap = Math.min(
      ...this.lastHitSfxMs.map((t, idx) => (idx === lane ? 999 : nowPerf - t))
    );
    if (isHoldHead || minOtherGap > 55) {
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(175 + lane * 20, now);
      sub.frequency.exponentialRampToValueAtTime(80, now + 0.075);
      sub.connect(g);
      sub.start(now);
      sub.stop(now + 0.09);
    }
  }

  public startHoldTone(lane: Lane) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.stopHoldTone(lane);

    const holdFreqs = [392, 440, 493.88, 587.33];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(holdFreqs[lane] ?? 392, ctx.currentTime);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.04);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start();
    this.holdOscs[lane] = { osc, gain: g };
  }

  public stopHoldTone(lane: Lane) {
    const entry = this.holdOscs[lane];
    if (!entry || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      entry.gain.gain.cancelScheduledValues(now);
      entry.gain.gain.setValueAtTime(entry.gain.gain.value, now);
      entry.gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      entry.osc.stop(now + 0.06);
    } catch {
      // ignore already stopped
    }
    this.holdOscs[lane] = null;
  }

  public playHoldCompleteBurst(lane: Lane) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = lane <= 1 ? [523.25, 659.25, 783.99] : [587.33, 739.99, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.032);
      g.gain.setValueAtTime(0.16, now + idx * 0.032);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.032 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.032);
      osc.stop(now + idx * 0.032 + 0.18);
    });
  }

  public playCountdownBeep(count: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const freq = count === 1 ? 659.25 : count === 2 ? 523.25 : 440;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playTransitionSfx(style: 'flash' | 'lightning' | 'gate' | 'blackout' | 'none') {
    if (this.muted || style === 'none') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (style === 'lightning' || style === 'gate') {
      // Filtered noise burst for thunder / gate blast
      const dur = style === 'lightning' ? 0.55 : 0.42;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (style === 'lightning' ? 0.22 : 0.14)));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'lightning' ? 1400 : 880, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
    } else {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.18);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  /**
   * Drives crisp procedural backing music when playing built-in Synth tracks
   * or when a YouTube video disables embedding and user switches to Synth Mode.
   */
  public tickSynthMusic(
    songTime: number,
    bpm: number,
    preset: 'heroic' | 'midnight' | 'meadow' | 'storm',
    section: BiomeSection | undefined
  ) {
    if (this.muted || songTime < 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    const eighthDur = 60 / bpm / 2;
    const currentStep = Math.floor(songTime / eighthDur);
    if (currentStep <= this.lastSynthBeat) return;
    this.lastSynthBeat = currentStep;

    const now = ctx.currentTime;
    const scale =
      preset === 'midnight'
        ? SCALE_MIDNIGHT
        : preset === 'meadow'
        ? SCALE_MEADOW
        : preset === 'storm'
        ? SCALE_STORM
        : SCALE_HEROIC;

    const intensity = section?.intensity ?? 0.7;
    const stepInBar = currentStep % 8;
    const barIndex = Math.floor(currentStep / 8);

    // Chord progression indices (0, 5, 3, 4 feeling!)
    const prog = [0, 0, 5, 5, 3, 3, 4, 4];
    const rootIdx = prog[barIndex % prog.length];
    const rootFreq = scale[rootIdx % scale.length];

    // Kick drum on 0, 4 (and 6 in high energy!)
    if (stepInBar === 0 || stepInBar === 4 || (intensity > 0.78 && stepInBar === 6)) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kg.gain.setValueAtTime(0.55 * (0.65 + intensity * 0.35), now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      kick.connect(kg);
      kg.connect(this.musicGain);
      kick.start(now);
      kick.stop(now + 0.17);
    }

    // Snare on 2, 6 during groove/drop/chorus
    if (intensity > 0.5 && (stepInBar === 2 || stepInBar === 6)) {
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.09), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.032));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24 * intensity, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      noise.connect(ng);
      ng.connect(this.musicGain);
      noise.start(now);
    }

    // Crisp hi-hat on off-beats
    if (intensity > 0.4 && stepInBar % 2 === 1) {
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
      }
      const hh = ctx.createBufferSource();
      hh.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.11 * intensity, now);
      hh.connect(hp);
      hp.connect(hg);
      hg.connect(this.musicGain);
      hh.start(now);
    }

    // Driving octave bassline
    if (stepInBar % 2 === 0 || intensity > 0.72) {
      const bass = ctx.createOscillator();
      const bf = ctx.createBiquadFilter();
      const bg = ctx.createGain();
      bass.type = 'sawtooth';
      const octave = stepInBar % 2 === 1 && intensity > 0.78 ? 1.0 : 0.5;
      bass.frequency.setValueAtTime(rootFreq * octave, now);
      bf.type = 'lowpass';
      bf.frequency.setValueAtTime(320 + intensity * 650, now);
      bg.gain.setValueAtTime(0.18 * (0.6 + intensity * 0.4), now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + eighthDur * 0.9);
      bass.connect(bf);
      bf.connect(bg);
      bg.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + eighthDur);
    }

    // Arpeggiated heroic lead melody during chorus/drop/finale
    const pattern =
      preset === 'storm'
        ? [0, 2, 4, 2, 5, 4, 2, 1]
        : preset === 'meadow'
        ? [0, 2, 4, 5, 7, 5, 4, 2]
        : [0, 4, 2, 5, 4, 7, 5, 4];

    if (intensity > 0.58 || stepInBar === 0 || stepInBar === 4) {
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = intensity > 0.85 ? 'square' : 'triangle';
      const noteFreq = scale[(rootIdx + pattern[stepInBar]) % scale.length] * (intensity > 0.82 ? 1.0 : 1.0);
      lead.frequency.setValueAtTime(noteFreq, now);
      const lf = ctx.createBiquadFilter();
      lf.type = 'lowpass';
      lf.frequency.value = intensity > 0.82 ? 2400 : 1500;
      lg.gain.setValueAtTime(0.095 * intensity, now);
      lg.gain.exponentialRampToValueAtTime(0.001, now + eighthDur * (intensity > 0.82 ? 1.2 : 1.8));
      lead.connect(lf);
      lf.connect(lg);
      lg.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + eighthDur * 1.9);
    }

    // Sustained warm chord pad on downbeat
    if (stepInBar === 0) {
      const third = scale[(rootIdx + 2) % scale.length] * 0.5;
      const fifth = scale[(rootIdx + 4) % scale.length] * 0.5;
      [third, fifth].forEach((f) => {
        const pad = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(f, now);
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.075 * (0.5 + intensity * 0.5), now + 0.08);
        pg.gain.exponentialRampToValueAtTime(0.001, now + eighthDur * 7.8);
        pad.connect(pg);
        pg.connect(this.musicGain!);
        pad.start(now);
        pad.stop(now + eighthDur * 8);
      });
    }
  }

  public dispose() {
    for (let i = 0; i < 4; i++) {
      this.stopHoldTone(i as Lane);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
