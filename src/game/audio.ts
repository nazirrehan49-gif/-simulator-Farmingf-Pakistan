/**
 * Procedural Web Audio synthesizer for the Pakistani Al-Ghazi New Holland diesel tractor:
 * - Chugging 3-cylinder diesel idle/rev thump modulated by RPM & load
 * - Rotavator soil churn rumble
 * - Hydraulic lift hiss
 * - Classic Pakistani tractor double-tone air horn
 * - Field completion celebration chime
 */
export class TractorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private churnGain: GainNode | null = null;
  private churnFilter: BiquadFilterNode | null = null;
  private muted = false;
  private volume = 0.85;
  private active = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public unlock(): void {
    if (this.active) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42 * this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 3-cylinder diesel engine harmonic stack
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      filter.Q.value = 3.2;

      const eGain = ctx.createGain();
      eGain.gain.value = 0.0;
      filter.connect(eGain);
      eGain.connect(master);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 38;
      osc.connect(filter);
      osc.start();

      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.value = 19;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.6;
      sub.connect(subGain);
      subGain.connect(filter);
      sub.start();

      // Rhythmic diesel piston chug LFO
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 11.5;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 0.22;
      lfo.connect(lfoG);
      lfoG.connect(eGain.gain);
      lfo.start();

      // Filtered white noise loop for rotavator soil churn
      const bufLen = ctx.sampleRate * 1.5;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const cFilter = ctx.createBiquadFilter();
      cFilter.type = 'bandpass';
      cFilter.frequency.value = 180;
      cFilter.Q.value = 1.1;

      const cGain = ctx.createGain();
      cGain.gain.value = 0;

      noiseSrc.connect(cFilter);
      cFilter.connect(cGain);
      cGain.connect(master);
      noiseSrc.start();

      this.engineOsc = osc;
      this.engineSubOsc = sub;
      this.engineFilter = filter;
      this.engineGain = eGain;
      this.lfoOsc = lfo;
      this.lfoGain = lfoG;
      this.churnGain = cGain;
      this.churnFilter = cFilter;
      this.active = true;
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        mute ? 0 : 0.42 * this.volume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(
        0.42 * this.volume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public update(rpm: number, load: number, isTilling: boolean, playing: boolean): void {
    if (!this.active || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain || !this.lfoOsc || !this.lfoGain || !this.churnGain || !this.churnFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!playing) {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.12);
      this.churnGain.gain.setTargetAtTime(0.0, now, 0.12);
      return;
    }

    const norm = Math.max(0, Math.min(1, (rpm - 700) / 1700));
    const baseFreq = 28 + norm * 52;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(160 + norm * 320 + load * 120, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.28 + load * 0.22, now, 0.06);
    this.lfoOsc.frequency.setTargetAtTime(9.5 + norm * 16.0, now, 0.06);
    this.lfoGain.gain.setTargetAtTime(0.18 + (1 - norm) * 0.1, now, 0.08);

    this.churnGain.gain.setTargetAtTime(isTilling ? 0.24 : 0.0, now, 0.09);
    this.churnFilter.frequency.setTargetAtTime(140 + norm * 180, now, 0.09);
  }

  public playHydraulicHiss(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Classic loud twin-tone Pakistani tractor air horn
    for (const freq of [340, 428]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq * 2.1;
      filter.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.03);
      g.gain.setValueAtTime(0.24, now + 0.32);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.11);
      g.gain.linearRampToValueAtTime(0.22, now + idx * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.48);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.active = false;
  }
}
