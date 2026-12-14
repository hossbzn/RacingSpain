export function formatTimeMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '--:--.--';
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hundredths = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function getLevelInfo(totalXp) {
  const xp = Math.max(0, Math.round(totalXp || 0));
  const perLevel = 500;
  const level = Math.floor(xp / perLevel) + 1;
  const into = xp % perLevel;
  return { level, xp, pct: Math.round((into / perLevel) * 100) };
}

const MODE_META = {
  time: { title: 'CRONO + FANTASMA', cls: 'mode-time' },
  race: { title: 'CARRERA VS IA', cls: 'mode-race' },
  drift: { title: 'DRIFT ATTACK', cls: 'mode-drift' },
};

export class HudManager {
  constructor(rootEl, track, hooks = {}) {
    this.root = rootEl;
    this.track = track;
    this.hooks = hooks;
    this.visible = false;

    this.el = document.createElement('div');
    this.el.className = 'hud-overlay is-hidden';
    this.el.innerHTML = this._template();
    this.root.appendChild(this.el);

    this._cacheRefs();
    this._bindActions();
    this._prepareMinimap();

    this._sectorTimer = 0;
    this._trapTimer = 0;
    this._poiTimer = 0;
    this._bankTimer = 0;
    this._lastSpeedText = '';
    this._lastGearText = '';
    this._lastTimeText = '';
  }

  _template() {
    return `
      <div class="speed-lines" data-ref="speedLines"></div>
      <div class="gamertags-layer" data-ref="gamertags"></div>

      <div class="hud-top-left">
        <div class="xp-pill" data-ref="xpPill">
          <span class="xp-lvl" data-ref="xpLvl">&gt;&gt; LVL 1</span>
          <div class="xp-bar"><i data-ref="xpBar"></i></div>
          <span class="xp-num" data-ref="xpNum">0 XP</span>
        </div>
        <div class="hud-toolbar">
          <button type="button" class="tool-btn" data-hud-act="garage" title="Volver al Garaje [G / Esc]">🏁 Garaje [G]</button>
          <button type="button" class="tool-btn" data-hud-act="weather" data-ref="weatherBtn" title="Cambiar clima [L]">☀ Migdia [L]</button>
          <button type="button" class="tool-btn" data-hud-act="camera" data-ref="camBtn" title="Cambiar cámara [C]">📷 Chase [C]</button>
          <button type="button" class="tool-btn" data-hud-act="orbit" data-ref="orbitBtn" title="Cámara Libre / Mirador [V]">🔭 Mirador [V]</button>
          <button type="button" class="tool-btn" data-hud-act="mute" data-ref="muteBtn" title="Sonido [M]">🔊</button>
          <button type="button" class="tool-btn" data-hud-act="restart" title="Reiniciar [R]">↺</button>
          <button type="button" class="tool-btn touch-toggle" data-hud-act="touch" title="Botones táctiles">🎮</button>
        </div>
        <div class="hud-car-tag">
          <span class="car-badge" data-ref="classBadge">C</span>
          <span data-ref="carName">Ibérico Cupra GT</span>
        </div>
      </div>

      <div class="hud-top-center">
        <div class="race-pill" data-ref="racePill">
          <div class="race-mode-bar" data-ref="modeBar">CRONO + FANTASMA · BP-1417</div>
          <div class="race-stats-row">
            <div class="rs-main" data-ref="timerVal">00:00.00</div>
            <div class="rs-sep"></div>
            <div class="rs-sub">
              <span>SECTOR <strong data-ref="sectorVal">1/3</strong></span>
              <span>DIST <strong data-ref="distVal">0.0 / 5.9 km</strong></span>
              <span>ALT <strong data-ref="altVal">148 m</strong></span>
            </div>
            <div class="rs-extra" data-ref="extraMetric">PB --:--.--</div>
          </div>
        </div>

        <div class="sector-banner is-hidden" data-ref="sectorBanner"></div>
        <div class="poi-toast is-hidden" data-ref="poiToast"></div>
        <div class="speedtrap-card is-hidden" data-ref="trapCard"></div>
        <div class="drift-popup is-hidden" data-ref="driftPopup"></div>
      </div>

      <div class="hud-top-right is-hidden" data-ref="standingsBox">
        <div class="standings-title">POSICIONES · SUBIDA TIBIDABO</div>
        <div class="standings-list" data-ref="standingsList"></div>
      </div>

      <div class="countdown-banner is-hidden" data-ref="countdown">3</div>

      <div class="hud-bottom-left">
        <div class="speedo-cluster">
          <svg class="speedo-svg" viewBox="0 0 180 180" aria-hidden="true">
            <!-- Background track arcs -->
            <circle cx="90" cy="90" r="76" class="arc-bg" stroke-dasharray="318 480" stroke-dashoffset="0" transform="rotate(135 90 90)" />
            <!-- Electric cyan outer boost arc -->
            <circle cx="90" cy="90" r="82" class="arc-boost" data-ref="boostArc" stroke-dasharray="0 520" transform="rotate(135 90 90)" />
            <!-- Segmented orange/red RPM arc -->
            <circle cx="90" cy="90" r="72" class="arc-rpm" data-ref="rpmArc" stroke-dasharray="0 460" transform="rotate(135 90 90)" />
          </svg>
          <div class="speedo-core">
            <div class="speed-num" data-ref="speedVal">0</div>
            <div class="speed-unit">KM/H</div>
            <div class="gear-row">
              <div class="gear-box" data-ref="gearVal">1</div>
              <div class="rpm-readout" data-ref="rpmText">900 RPM</div>
            </div>
          </div>
        </div>
        <div class="assist-chips">
          <button type="button" class="chip-btn is-on" data-hud-act="esp" data-ref="espChip">ESP [T]</button>
          <span class="chip-pill is-off" data-ref="driftChip">DRIFT</span>
          <span class="chip-pill nitro-pill" data-ref="nitroChip">NITRO 75%</span>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="minimap-shell">
          <canvas width="176" height="176" class="minimap-canvas" data-ref="minimap"></canvas>
          <div class="minimap-label">BP-1417 · COLLSEROLA</div>
        </div>
      </div>

      <div class="finish-modal is-hidden" data-ref="finishModal"></div>
    `;
  }

  _cacheRefs() {
    this.refs = {};
    this.el.querySelectorAll('[data-ref]').forEach((node) => {
      this.refs[node.dataset.ref] = node;
    });
  }

  _bindActions() {
    this.el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hud-act]');
      if (!btn) return;
      const act = btn.dataset.hudAct;
      if (act === 'garage') this.hooks.onOpenGarage?.();
      else if (act === 'weather') this.hooks.onCycleWeather?.();
      else if (act === 'camera') this.hooks.onCycleCamera?.();
      else if (act === 'orbit') this.hooks.onToggleOrbit?.();
      else if (act === 'mute') this.hooks.onToggleMute?.();
      else if (act === 'restart') this.hooks.onRestart?.();
      else if (act === 'esp') this.hooks.onToggleEsp?.();
      else if (act === 'touch') this.hooks.onToggleTouch?.();
    });
  }

  _prepareMinimap() {
    // Precompute track bounds for crisp North-Up radar including Barcelona coast context
    const samples = this.track.samples;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < samples.length; i += 2) {
      const p = samples[i].point;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    // Expand east slightly so Barcelona shoreline / sea subtly shows if close, keep road large & readable
    const pad = 260;
    this.mapBounds = {
      minX: minX - pad,
      maxX: maxX + pad + 420,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
    };

    // Subsampled road path
    this.mapPathPts = [];
    for (let i = 0; i < samples.length; i += 4) {
      this.mapPathPts.push({ x: samples[i].point.x, z: samples[i].point.z });
    }
    const last = samples[samples.length - 1];
    this.mapPathPts.push({ x: last.point.x, z: last.point.z });

    this.mapCtx = this.refs.minimap.getContext('2d');
  }

  _projectToMap(wx, wz, size) {
    const b = this.mapBounds;
    const spanX = b.maxX - b.minX;
    const spanZ = b.maxZ - b.minZ;
    const span = Math.max(spanX, spanZ);
    const padPx = 16;
    const usable = size - padPx * 2;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    return {
      x: size * 0.5 + ((wx - cx) / span) * usable,
      y: size * 0.5 + ((wz - cz) / span) * usable,
    };
  }

  _renderMinimap(playerPos, heading, ghostPt, rivalPts, pois) {
    const canvas = this.refs.minimap;
    const ctx = this.mapCtx;
    if (!ctx) return;
    const size = canvas.width;

    ctx.clearRect(0, 0, size, size);

    // Subtle Barcelona radar ground
    ctx.fillStyle = 'rgba(13, 20, 32, 0.92)';
    ctx.fillRect(0, 0, size, size);

    // Subtle sea hint on far right-east edge to orient Barcelona harbor
    ctx.fillStyle = 'rgba(16, 110, 178, 0.25)';
    ctx.beginPath();
    ctx.moveTo(size * 0.84, 0);
    ctx.lineTo(size, 0);
    ctx.lineTo(size, size);
    ctx.lineTo(size * 0.72, size);
    ctx.closePath();
    ctx.fill();

    // Subtle compass ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();

    // Full BP-1417 Road Ribbon
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < this.mapPathPts.length; i++) {
      const pt = this._projectToMap(this.mapPathPts[i].x, this.mapPathPts[i].z, size);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Key POI dots (Paella, Mirador, Erola)
    for (const p of pois || []) {
      if (p.type === 'sign' || p.type === 'wall') continue;
      const sample = this.track.sampleAtDistance(p.distance);
      const mp = this._projectToMap(sample.point.x, sample.point.z, size);
      ctx.fillStyle = p.type === 'lookout' ? '#00d9ff' : p.type === 'hairpin' ? '#ff6b1a' : '#ffd100';
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ghost marker
    if (ghostPt) {
      const gp = this._projectToMap(ghostPt.x, ghostPt.z, size);
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rival markers
    for (const rp of rivalPts || []) {
      const mp = this._projectToMap(rp.x, rp.z, size);
      ctx.fillStyle = rp.swatch || '#ff3d8b';
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 4.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player chevron arrow
    if (playerPos) {
      const pp = this._projectToMap(playerPos.x, playerPos.z, size);
      ctx.save();
      ctx.translate(pp.x, pp.y);
      // Convert world heading (+Z=0, +X=+pi/2) to 2D radar (+Y down, +X right): angle around canvas = Math.PI - heading
      ctx.rotate(Math.PI - heading);
      ctx.fillStyle = '#ffd100';
      ctx.strokeStyle = '#0a0e16';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.5, 5.5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5.5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 'N' compass mark at top
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', size * 0.5, 11);
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.el.classList.toggle('is-hidden', !this.visible);
  }

  setCarInfo(spec) {
    this.refs.classBadge.textContent = spec.classBadge || 'C';
    this.refs.classBadge.className = `car-badge class-${(spec.classBadge || 'C').replace('+', 'p').toLowerCase()}`;
    this.refs.carName.textContent = spec.name;
  }

  setAudioMuted(muted) {
    this.refs.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  setWeatherInfo(atmosState) {
    this.refs.weatherBtn.textContent = `${atmosState.icon} ${atmosState.label} [L]`;
  }

  setCameraInfo(mode, orbitMode) {
    const names = { chase: 'Chase', far: 'Lejos', hood: 'Capó' };
    this.refs.camBtn.textContent = `📷 ${names[mode] || 'Chase'} [C]`;
    this.refs.orbitBtn.classList.toggle('is-active', Boolean(orbitMode));
  }

  setMode(mode) {
    const m = MODE_META[mode] || MODE_META.time;
    this.refs.modeBar.textContent = `${m.title} · BP-1417 ARRABASSADA`;
    this.refs.racePill.className = `race-pill ${m.cls}`;
    this.refs.standingsBox.classList.toggle('is-hidden', mode !== 'race');
  }

  setXp(xp) {
    const info = getLevelInfo(xp);
    this.refs.xpLvl.textContent = `>> LVL ${info.level}`;
    this.refs.xpBar.style.width = `${info.pct}%`;
    this.refs.xpNum.textContent = `${info.xp} XP`;
  }

  setCountdown(text) {
    if (!text) {
      this.refs.countdown.classList.add('is-hidden');
      return;
    }
    this.refs.countdown.textContent = text;
    this.refs.countdown.classList.remove('is-hidden');
    this.refs.countdown.classList.toggle('is-go', text === 'GAS!');
  }

  showSectorSplit(sectorNum, splitMs, isBest) {
    this.refs.sectorBanner.innerHTML = `<strong>SECTOR ${sectorNum}</strong> · ${formatTimeMs(splitMs)} ${
      isBest ? '<span class="best-tag">RÉCORD</span>' : ''
    }`;
    this.refs.sectorBanner.classList.remove('is-hidden');
    this._sectorTimer = 2.6;
  }

  showLandmarkToast(poi) {
    const badge = poi.kmMark ? `${poi.kmMark}` : 'BP-1417';
    this.refs.poiToast.innerHTML = `<span class="poi-tag">📍 ${badge}</span><strong>${poi.name}</strong><small>${poi.subtitle}</small>`;
    this.refs.poiToast.classList.remove('is-hidden');
    this._poiTimer = 3.8;
  }

  showSpeedTrap(trapName, speedKmh, stars, isRecord) {
    const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.refs.trapCard.innerHTML = `
      <div class="trap-head">📸 ${trapName}</div>
      <div class="trap-speed">${speedKmh} <small>km/h</small></div>
      <div class="trap-stars">${starStr} ${isRecord ? '<span>NUEVO RÉCORD</span>' : ''}</div>
    `;
    this.refs.trapCard.classList.remove('is-hidden');
    this._trapTimer = 4.2;
  }

  flashDriftResult(bankedPoints, lost = false) {
    if (lost) {
      this.refs.driftPopup.innerHTML = `<span class="drift-lost">DRIFT ANULADO</span>`;
      this.refs.driftPopup.classList.remove('is-hidden');
      this._bankTimer = 1.4;
    } else if (bankedPoints > 0) {
      this.refs.driftPopup.innerHTML = `<span class="drift-banked">+${bankedPoints.toLocaleString()} PTS DRIFT!</span>`;
      this.refs.driftPopup.classList.remove('is-hidden');
      this._bankTimer = 1.6;
    }
  }

  hideFinish() {
    this.refs.finishModal.classList.add('is-hidden');
  }

  showFinish({ mode, totalTimeMs, isNewBest, bestTimeMs, driftScore, topSpeedKmh, speedTrapKmh, rank, xpGained, startedMidStage }) {
    const starCount =
      mode === 'drift'
        ? driftScore >= 18000 ? 3 : driftScore >= 8000 ? 2 : 1
        : mode === 'race'
        ? rank === 1 ? 3 : rank === 2 ? 2 : 1
        : totalTimeMs < 135000 ? 3 : totalTimeMs < 165000 ? 2 : 1;
    const stars = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);

    this.refs.finishModal.innerHTML = `
      <div class="finish-card">
        <div class="finish-badge">META · TIBIDABO / MIRADOR FONT GROGA</div>
        <h2>${mode === 'race' ? `POSICIÓN ${rank}.º DE 4` : isNewBest ? '¡NUEVO RÉCORD EN L\'ARRABASSADA!' : 'TRAMO COMPLETADO'}</h2>
        <div class="finish-stars">${stars}</div>
        <div class="finish-grid">
          <div><span>TIEMPO</span><strong>${formatTimeMs(totalTimeMs)}</strong></div>
          <div><span>MEJOR CRONO</span><strong>${startedMidStage ? 'Salida parcial' : formatTimeMs(bestTimeMs)}</strong></div>
          <div><span>PUNTOS DRIFT</span><strong>${driftScore.toLocaleString()}</strong></div>
          <div><span>VEL. MÁXIMA</span><strong>${topSpeedKmh} km/h</strong></div>
          <div><span>RADAR MIRADOR</span><strong>${speedTrapKmh ? `${speedTrapKmh} km/h` : '--'}</strong></div>
          <div><span>EXPERIENCIA</span><strong class="xp-gain">+${xpGained} XP</strong></div>
        </div>
        <div class="finish-actions">
          <button type="button" class="pill-btn accent" data-fin-act="restart">REPETIR SUBIDA [R]</button>
          <button type="button" class="pill-btn" data-fin-act="garage">VOLVER AL GARAJE [G]</button>
        </div>
      </div>
    `;
    this.refs.finishModal.classList.remove('is-hidden');
    this.refs.finishModal.onclick = (e) => {
      const b = e.target.closest('[data-fin-act]');
      if (!b) return;
      if (b.dataset.finAct === 'restart') this.hooks.onRestart?.();
      else if (b.dataset.finAct === 'garage') this.hooks.onOpenGarage?.();
    };
  }

  reset({ mode, bestTimeMs, xp }) {
    this.hideFinish();
    this.setMode(mode);
    this.setXp(xp);
    this.refs.sectorBanner.classList.add('is-hidden');
    this.refs.poiToast.classList.add('is-hidden');
    this.refs.trapCard.classList.add('is-hidden');
    this.refs.driftPopup.classList.add('is-hidden');
    this._sectorTimer = 0;
    this._poiTimer = 0;
    this._trapTimer = 0;
    this._bankTimer = 0;

    if (mode === 'drift') {
      this.refs.extraMetric.textContent = 'DRIFT 0 pts';
    } else if (mode === 'race') {
      this.refs.extraMetric.textContent = 'POS 4/4';
    } else {
      this.refs.extraMetric.textContent = `PB ${formatTimeMs(bestTimeMs)}`;
    }
  }

  update(state, { raceTimeMs, currentSector, mode, bestTimeMs, standings, gamertags, ghostPt, rivalPts, heading, dt }) {
    // Auto-expire transient popups
    if (this._sectorTimer > 0) {
      this._sectorTimer -= dt;
      if (this._sectorTimer <= 0) this.refs.sectorBanner.classList.add('is-hidden');
    }
    if (this._poiTimer > 0) {
      this._poiTimer -= dt;
      if (this._poiTimer <= 0) this.refs.poiToast.classList.add('is-hidden');
    }
    if (this._trapTimer > 0) {
      this._trapTimer -= dt;
      if (this._trapTimer <= 0) this.refs.trapCard.classList.add('is-hidden');
    }
    if (this._bankTimer > 0) {
      this._bankTimer -= dt;
      if (this._bankTimer <= 0) this.refs.driftPopup.classList.add('is-hidden');
    }

    // Speed, Gear, RPM & Arc gauges
    const speedTxt = String(state.speedKmh);
    if (speedTxt !== this._lastSpeedText) {
      this._lastSpeedText = speedTxt;
      this.refs.speedVal.textContent = speedTxt;
    }

    const gearTxt = state.speed < -0.5 ? 'R' : String(state.gear);
    if (gearTxt !== this._lastGearText) {
      this._lastGearText = gearTxt;
      this.refs.gearVal.textContent = gearTxt;
    }

    const redline = state.redlineRpm || 7800;
    const rpmFrac = Math.min(1, Math.max(0, (state.rpm || 0) / redline));
    // Arc circumference 270 deg = 339 px on r=72; 270 deg on r=82 = 386 px
    this.refs.rpmArc.setAttribute('stroke-dasharray', `${Math.round(rpmFrac * 339)} 460`);
    this.refs.rpmArc.style.stroke = rpmFrac > 0.88 ? '#ff3b2f' : '#ffb703';
    this.refs.rpmText.textContent = `${state.rpm} RPM`;

    const boostFrac = Math.min(1, Math.max(0, (state.boostPct || 0) / 100));
    this.refs.boostArc.setAttribute('stroke-dasharray', `${Math.round(boostFrac * 386)} 520`);

    this.refs.espChip.textContent = state.espEnabled ? 'ESP [T]' : 'ESP OFF [T]';
    this.refs.espChip.classList.toggle('is-on', state.espEnabled);
    this.refs.espChip.classList.toggle('is-off', !state.espEnabled);

    this.refs.driftChip.classList.toggle('is-active', state.isDrifting);
    this.refs.driftChip.classList.toggle('is-off', !state.isDrifting);
    this.refs.nitroChip.textContent = `NITRO ${Math.round(state.boostPct)}%`;
    this.refs.nitroChip.classList.toggle('is-boosting', state.isBoosting || state.isDriftBoosting);

    // Peripheral boost streaks
    const fast = state.isBoosting || state.speedKmh >= 170;
    this.refs.speedLines.classList.toggle('is-active', fast);

    // Timer & track telemetry
    const tStr = formatTimeMs(raceTimeMs);
    if (tStr !== this._lastTimeText) {
      this._lastTimeText = tStr;
      this.refs.timerVal.textContent = tStr;
    }
    this.refs.sectorVal.textContent = `${currentSector}/${this.track.sectors.length}`;
    this.refs.distVal.textContent = `${(state.distance / 1000).toFixed(2)} / ${(this.track.finishDistance / 1000).toFixed(2)} km`;
    this.refs.altVal.textContent = `${Math.round(148 + state.position.y)} m`;

    if (mode === 'drift') {
      this.refs.extraMetric.textContent = `DRIFT ${state.totalDriftScore.toLocaleString()} pts`;
    } else if (mode === 'race' && standings?.length) {
      const pEntry = standings.find((s) => s.isPlayer);
      this.refs.extraMetric.textContent = `POS ${pEntry ? pEntry.rank : '-'}/${standings.length}`;
    } else {
      this.refs.extraMetric.textContent = `PB ${formatTimeMs(bestTimeMs)}`;
    }

    // Live active drift popup
    if (state.justLostDrift) {
      this.flashDriftResult(0, true);
    } else if (state.justBankedDrift > 0) {
      this.flashDriftResult(state.justBankedDrift, false);
    } else if (state.activeDriftPoints >= 35 && state.isDrifting) {
      this._bankTimer = 0.25;
      this.refs.driftPopup.innerHTML = `<span class="drift-live">DRIFT +${state.activeDriftPoints.toLocaleString()} <em>×${state.driftMultiplier.toFixed(1)}</em></span>`;
      this.refs.driftPopup.classList.remove('is-hidden');
    }

    // Race standings table
    if (mode === 'race' && standings?.length) {
      this.refs.standingsList.innerHTML = standings
        .map(
          (s) => `
          <div class="standing-row ${s.isPlayer ? 'is-player' : ''}">
            <span class="st-rank">${s.rank}.º</span>
            <span class="st-dot" style="background:${s.swatch}"></span>
            <span class="st-name">${s.name}</span>
            <span class="st-gap">${s.isPlayer ? 'TÚ' : s.gapMeters >= 0 ? `+${s.gapMeters}m` : `${s.gapMeters}m`}</span>
          </div>`
        )
        .join('');
    }

    // Floating screen-space rival gamertags
    if (mode === 'race' && gamertags?.length) {
      this.refs.gamertags.innerHTML = gamertags
        .map(
          (g) =>
            `<div class="rival-tag" style="left:${g.x}px;top:${g.y}px;border-color:${g.swatch}"><i style="background:${g.swatch}"></i><span>${g.tag}</span><em>${g.distMeters}m</em></div>`
        )
        .join('');
    } else if (this.refs.gamertags.innerHTML) {
      this.refs.gamertags.innerHTML = '';
    }

    // Minimap
    this._renderMinimap(state.position, heading, ghostPt, rivalPts, this.track.data.pois);
  }

  dispose() {
    this.el.remove();
  }
}
