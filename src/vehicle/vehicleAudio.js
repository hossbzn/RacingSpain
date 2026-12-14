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

  _playShiftPop() {
    if (!this.ctx || this.muted || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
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
    g.gain.setValueAtTime(0.08, now);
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
      this._playShiftPop();
    }
    if (state.justLiftedTurbo && p.turbo > 0.35) {
      this._playBovFlutter();
    }

    // Drift cues & tire screech / wet spray
    if (state.isDrifting && state.driftChargeLevel > this.lastChargeLevel) {
      this.playDriftCue(state.driftChargeLevel);
    }
    this.lastChargeLevel = state.isDrifting ? state.driftChargeLevel : 0;

    const absSpeed = Math.abs(state.speed || 0);
    const slipAmt = Math.abs(state.driftAngle || 0);
    const isRain = Boolean(atmosState?.isRain);
    const isSkidding = (state.isDrifting || slipAmt > 0.14) && absSpeed > 10;

    if (isSkidding) {
      if (isRain) {
        this.screechFilter.frequency.setTargetAtTime(2400, now, 0.05);
        this.screechFilter.Q.setTargetAtTime(1.2, now, 0.05);
        this.screechGain.gain.setTargetAtTime(clamp(slipAmt * 0.28, 0.04, 0.16), now, 0.05);
      } else {
        this.screechFilter.frequency.setTargetAtTime(1350 + absSpeed * 9, now, 0.04);
        this.screechFilter.Q.setTargetAtTime(4.2, now, 0.04);
        this.screechGain.gain.setTargetAtTime(clamp(slipAmt * 0.34, 0.04, 0.18), now, 0.04);
      }
    } else if (isRain && absSpeed > 16) {
      // Wet road tire spray roar even straight
      this.screechFilter.frequency.setTargetAtTime(1950, now, 0.08);
      this.screechFilter.Q.setTargetAtTime(0.9, now, 0.08);
      this.screechGain.gain.setTargetAtTime(clamp((absSpeed - 16) / 140, 0.01, 0.065), now, 0.08);
    } else {
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
    }

    // Boost flame jet roar
    if (state.isBoosting || state.isDriftBoosting) {
      this.boostFilter.frequency.setTargetAtTime(state.isBoosting ? 480 : 340, now, 0.04);
      this.boostGain.gain.setTargetAtTime(state.isBoosting ? 0.16 : 0.09, now, 0.04);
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
