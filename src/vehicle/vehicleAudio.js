function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makeNoiseBuffer(ctx, seconds = 2) {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

const ENGINE_PROFILES = {
  i4: { baseDiv: 29, waveA: 'sawtooth', waveB: 'triangle', subRatio: 2.0, turbo: 0.45, q: 2.2 },
  i6: { baseDiv: 24, waveA: 'sawtooth', waveB: 'sawtooth', subRatio: 1.5, turbo: 0.1, q: 2.8 },
  t4: { baseDiv: 30, waveA: 'sawtooth', waveB: 'square', subRatio: 2.0, turbo: 0.9, q: 2.6 },
  f6: { baseDiv: 26, waveA: 'sawtooth', waveB: 'square', subRatio: 1.33, turbo: 0.15, q: 3.0 },
  v10: { baseDiv: 19, waveA: 'sawtooth', waveB: 'sawtooth', subRatio: 2.5, turbo: 0.05, q: 3.4 },
};

/**
 * Procedural Web Audio synthesizer:
 * - Multi-cylinder engine voices (i4, i6, t4, f6, v10)
 * - Turbo spool whine + blow-off valve chirp
 * - Exhaust upshift pop
 * - Dry tire screech vs wet rain spray hiss
 * - Blue nitro flame jet roar
 * - Drift combo bank chime, speed-trap shutter click, bollard knock thud
 */
export class VehicleAudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.layout = 'i4';
    this.lastChargeLevel = 0;

    this.masterGain = null;
    this.engineGain = null;
    this.oscA = null;
    this.oscB = null;
    this.oscSub = null;
    this.engineFilter = null;

    this.turboOsc = null;
    this.turboGain = null;

    this.screechFilter = null;
    this.screechGain = null;

    this.boostFilter = null;
    this.boostGain = null;
  }

  _initGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.42;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Engine Synth
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 380;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.oscA = ctx.createOscillator();
    this.oscB = ctx.createOscillator();
    this.oscSub = ctx.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB.type = 'triangle';
    this.oscSub.type = 'sine';

    const gainB = ctx.createGain();
    gainB.gain.value = 0.45;
    const gainSub = ctx.createGain();
    gainSub.gain.value = 0.65;

    this.oscA.connect(this.engineFilter);
    this.oscB.connect(gainB);
    gainB.connect(this.engineFilter);
    this.oscSub.connect(gainSub);
    gainSub.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(master);

    this.oscA.start();
    this.oscB.start();
    this.oscSub.start();

    // Turbo spool whine
    this.turboOsc = ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboGain = ctx.createGain();
    this.turboGain.gain.value = 0.0;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(master);
    this.turboOsc.start();

    // Shared noise buffer for screech/spray & boost
    const noiseBuf = makeNoiseBuffer(ctx, 2);

    const screechSrc = ctx.createBufferSource();
    screechSrc.buffer = noiseBuf;
    screechSrc.loop = true;
    this.screechFilter = ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1480;
    this.screechFilter.Q.value = 3.2;
    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0.0;
    screechSrc.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(master);
    screechSrc.start();

    const boostSrc = ctx.createBufferSource();
    boostSrc.buffer = noiseBuf;
    boostSrc.loop = true;
    this.boostFilter = ctx.createBiquadFilter();
    this.boostFilter.type = 'bandpass';
    this.boostFilter.frequency.value = 320;
    this.boostFilter.Q.value = 1.1;
    this.boostGain = ctx.createGain();
    this.boostGain.gain.value = 0.0;
    boostSrc.connect(this.boostFilter);
    this.boostFilter.connect(this.boostGain);
    this.boostGain.connect(master);
    boostSrc.start();

    this.setEngineLayout(this.layout);
  }

  unlock() {
    this._initGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setEngineLayout(layout = 'i4') {
    this.layout = ENGINE_PROFILES[layout] ? layout : 'i4';
    if (!this.ctx) return;
    const p = ENGINE_PROFILES[this.layout];
    this.oscA.type = p.waveA;
    this.oscB.type = p.waveB;
    this.engineFilter.Q.value = p.q;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _playShiftPop(strong = false) {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const count = strong ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 - i * 25, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.08);
      gain.gain.setValueAtTime(strong ? 0.28 : 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.095);
    }
  }

  playDownshiftBlip() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playApexChime() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.11);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playPerfectLaunch() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playWallImpact(strength = 0.5) {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const s = clamp(strength, 0.15, 1.0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125 + s * 60, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    g.gain.setValueAtTime(0.16 + s * 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  _playBovFlutter() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200 - i * 280, t);
      osc.frequency.exponentialRampToValueAtTime(1100, t + 0.045);
      g.gain.setValueAtTime(0.055 * (1 - i * 0.28), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  playDriftCue(level = 1) {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 520 + level * 140;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.12);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playSpeedTrapShutter() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.055);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playPropHit(speed = 20) {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + clamp(speed * 2, 0, 120), now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.12);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  update(state, isPlaying = false, atmosState = null, throttle = 0) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    if (!isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.boostGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const p = ENGINE_PROFILES[this.layout] || ENGINE_PROFILES.i4;
    const rpm = state.rpm || 1000;
    const redline = state.redlineRpm || 7800;
    const rpmFrac = clamp(rpm / redline, 0, 1.08);

    const fundFreq = clamp(rpm / p.baseDiv, 28, 480);
    this.oscA.frequency.setTargetAtTime(fundFreq, now, 0.025);
    this.oscB.frequency.setTargetAtTime(fundFreq * p.subRatio, now, 0.025);
    this.oscSub.frequency.setTargetAtTime(fundFreq * 0.5, now, 0.025);

    this.engineFilter.frequency.setTargetAtTime(
      260 + rpmFrac * 1850 + (throttle || 0) * 520 + (state.isBoosting ? 420 : 0),
      now,
      0.04
    );
    const baseEngineVol = 0.09 + rpmFrac * 0.08 + (throttle > 0.2 ? 0.04 : 0);
    this.engineGain.gain.setTargetAtTime(baseEngineVol, now, 0.04);

    // Turbo spool
    if (p.turbo > 0.2 && rpmFrac > 0.35) {
      this.turboOsc.frequency.setTargetAtTime(1400 + rpmFrac * 3600, now, 0.06);
      this.turboGain.gain.setTargetAtTime(p.turbo * 0.022 * rpmFrac * (throttle > 0.25 ? 1 : 0.3), now, 0.05);
    } else {
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
    }

    if (state.justShifted === 'up') {
      this._playShiftPop(false);
    } else if (state.justShifted === 'down') {
      this.playDownshiftBlip();
    }
    if (state.justLiftedTurbo) {
      if (p.turbo > 0.35) this._playBovFlutter();
      else this._playShiftPop(true);
    }
    if (state.wallImpactStrength > 0.15) {
      this.playWallImpact(state.wallImpactStrength);
    }
    if (state.justHitApex || state.justScandiFlick) {
      this.playApexChime();
    }

    // Drift cues & progressive tire slip audio (subtle grip-limit chirp -> full drift squeal)
    if (state.isDrifting && state.driftChargeLevel > this.lastChargeLevel) {
      this.playDriftCue(state.driftChargeLevel);
    }
    this.lastChargeLevel = state.isDrifting ? state.driftChargeLevel : 0;

    const absSpeed = Math.abs(state.speed || 0);
    const peakSlip = Math.max(state.frontSlipRatio || 0, state.rearSlipRatio || 0, Math.abs(state.slipAngle || 0) * 3.5);
    const isRain = Boolean(atmosState?.isRain);
    const isSliding = (peakSlip > 0.72 || state.isDrifting) && absSpeed > 9;

    if (isSliding) {
      const slipNorm = clamp((peakSlip - 0.68) / 0.85, 0, 1);
      if (isRain) {
        this.screechFilter.frequency.setTargetAtTime(2400, now, 0.05);
        this.screechFilter.Q.setTargetAtTime(1.2, now, 0.05);
        this.screechGain.gain.setTargetAtTime(0.03 + slipNorm * 0.14, now, 0.05);
      } else if (state.isOffRoad) {
        // Gravel/dirt hiss
        this.screechFilter.frequency.setTargetAtTime(820, now, 0.05);
        this.screechFilter.Q.setTargetAtTime(0.8, now, 0.05);
        this.screechGain.gain.setTargetAtTime(0.05 + slipNorm * 0.12, now, 0.05);
      } else {
        this.screechFilter.frequency.setTargetAtTime(1280 + absSpeed * 8 + slipNorm * 220, now, 0.04);
        this.screechFilter.Q.setTargetAtTime(4.0, now, 0.04);
        this.screechGain.gain.setTargetAtTime(0.025 + slipNorm * 0.16, now, 0.04);
      }
    } else if (isRain && absSpeed > 15) {
      this.screechFilter.frequency.setTargetAtTime(1950, now, 0.08);
      this.screechFilter.Q.setTargetAtTime(0.9, now, 0.08);
      this.screechGain.gain.setTargetAtTime(clamp((absSpeed - 15) / 140, 0.01, 0.065), now, 0.08);
    } else {
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
    }

    // Overboost / Anti-Lag roar
    if (state.isBoosting || state.isDriftBoosting) {
      this.boostFilter.frequency.setTargetAtTime(state.isBoosting ? 460 : 340, now, 0.04);
      this.boostGain.gain.setTargetAtTime(state.isBoosting ? 0.14 : 0.08, now, 0.04);
    } else {
      this.boostGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
