export class DriftAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;

    this.masterGain = null;
    this.screechGain = null;
    this.bpLow = null;
    this.bpHigh = null;
    this.squealOsc = null;
    this.squealMix = null;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Buffer de ruido rosa/blanco de 2 segundos para el chirrido de goma
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.08;
        b1 = 0.96 * b1 + white * 0.22;
        data[i] = Math.max(-1, Math.min(1, b0 + b1 + white * 0.55));
      }
      this.noiseBuffer = buffer;

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buffer;
      noiseSrc.loop = true;

      const bpLow = ctx.createBiquadFilter();
      bpLow.type = 'bandpass';
      bpLow.frequency.value = 1180;
      bpLow.Q.value = 5.8;

      const bpHigh = ctx.createBiquadFilter();
      bpHigh.type = 'bandpass';
      bpHigh.frequency.value = 2360;
      bpHigh.Q.value = 8.2;

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;

      // Armónico fino de neumático para darle carácter arcade
      const squealOsc = ctx.createOscillator();
      squealOsc.type = 'triangle';
      squealOsc.frequency.value = 890;

      const squealMix = ctx.createGain();
      squealMix.gain.value = 0.08;

      noiseSrc.connect(bpLow);
      noiseSrc.connect(bpHigh);
      bpLow.connect(screechGain);
      bpHigh.connect(screechGain);
      squealOsc.connect(squealMix);
      squealMix.connect(screechGain);
      screechGain.connect(master);

      noiseSrc.start();
      squealOsc.start();

      this.bpLow = bpLow;
      this.bpHigh = bpHigh;
      this.screechGain = screechGain;
      this.squealOsc = squealOsc;
      this.squealMix = squealMix;
      this.initialized = true;

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Ignorar si Web Audio está restringido
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _playChargeCue(level) {
    if (!this.initialized || this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = level >= 2 ? 780 : 560;
      const f1 = level >= 2 ? 1140 : 790;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.09);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // Ignorar
    }
  }

  _playBoostCue(level) {
    if (!this.initialized || this.muted || !this.ctx || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(level >= 2 ? 1400 : 950, now + 0.25);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(level >= 2 ? 0.19 : 0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (level >= 2 ? 0.45 : 0.32));

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.48);
    } catch {
      // Ignorar
    }
  }

  update(carState, active = true) {
    if (!this.initialized || !this.ctx || !this.screechGain) return;

    const now = this.ctx.currentTime;
    const isSquealing = active && !this.muted && carState.isDrifting && Math.abs(carState.speed) > 9.5;

    if (isSquealing) {
      const speedNorm = Math.min(1, Math.max(0.18, (Math.abs(carState.speed) - 9) / 36));
      const angleNorm = Math.min(1.2, Math.max(0.3, Math.abs(carState.driftAngle) / 0.55));
      const targetGain = 0.045 + speedNorm * angleNorm * 0.11;

      this.screechGain.gain.setTargetAtTime(targetGain, now, 0.045);
      this.bpLow.frequency.setTargetAtTime(1060 + angleNorm * 210 + speedNorm * 130, now, 0.06);
      this.bpHigh.frequency.setTargetAtTime(2150 + angleNorm * 280 + speedNorm * 160, now, 0.06);
      this.squealOsc.frequency.setTargetAtTime(830 + angleNorm * 125, now, 0.06);
    } else {
      this.screechGain.gain.setTargetAtTime(0, now, 0.04);
    }

    if (active && carState.justReachedDriftLevel > 0) {
      this._playChargeCue(carState.justReachedDriftLevel);
    }
    if (active && carState.justTriggeredDriftBoost > 0) {
      this._playBoostCue(carState.justTriggeredDriftBoost);
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
