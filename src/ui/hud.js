const BEST_TIME_PREFIX = 'racingSpain.best.';

export function formatTimeMs(ms) {
  const safe = Math.max(0, Math.round(ms));
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export class HudManager {
  constructor(rootElement, trackInfo, { onRestart, onOpenGarage, onToggleAudio } = {}) {
    this.root = rootElement;
    this.trackInfo = trackInfo;
    this.onRestart = onRestart;
    this.onOpenGarage = onOpenGarage;
    this.onToggleAudio = onToggleAudio;
    this.storageKey = `${BEST_TIME_PREFIX}${trackInfo.id}`;
    this.bestTimeMs = this._loadBestTime();

    this.refs = {};
    this._render();
    this.reset();
  }

  _loadBestTime() {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      const val = raw ? Number(raw) : NaN;
      return Number.isFinite(val) && val > 0 ? val : null;
    } catch {
      return null;
    }
  }

  _saveBestTime(ms) {
    this.bestTimeMs = ms;
    try {
      window.localStorage.setItem(this.storageKey, String(Math.round(ms)));
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }

  _render() {
    const hud = document.createElement('div');
    hud.className = 'hud-layer';
    this.hudEl = hud;

    hud.innerHTML = `
      <header class="hud-top">
        <div class="hud-card hud-stage">
          <div class="hud-stage__title">
            <span class="road-badge">${this.trackInfo.code}</span>
            <span class="road-name">${this.trackInfo.name}</span>
          </div>
          <div class="stage-progress">
            <div class="stage-progress__track">
              <div class="stage-progress__fill" data-ref="progressFill"></div>
            </div>
            <span class="stage-progress__text" data-ref="distanceText">0 / ${Math.round(this.trackInfo.finishDistance)} m</span>
          </div>
          <div class="hud-stage__car" data-ref="carLabel"></div>
        </div>

        <div class="hud-card hud-timer">
          <div class="hud-timer__label">CRONO TRAMO</div>
          <div class="hud-timer__value" data-ref="timerValue">00:00.00</div>
          <div class="hud-timer__best" data-ref="bestValue">MEJOR --:--.--</div>
        </div>

        <div class="hud-actions">
          <button type="button" class="hud-restart-btn hud-audio-btn" id="btn-audio" data-ref="audioBtn" title="Silenciar / Activar sonido" aria-label="Silenciar o activar sonido">
            🔊
          </button>
          <button type="button" class="hud-restart-btn" id="btn-garage" data-ref="garageBtn" title="Cambiar coche">
            Coches
          </button>
          <button type="button" class="hud-restart-btn" id="btn-restart" data-ref="restartBtn" title="Reiniciar tramo (R)">
            <span aria-hidden="true">↻</span> Reiniciar
          </button>
        </div>
      </header>

      <div class="sector-banner is-hidden" id="sector-banner" data-ref="sectorBanner" aria-live="polite">
        <span class="sector-banner__label" data-ref="sectorLabel"></span>
        <span class="sector-banner__time" data-ref="sectorTime">00:00.00</span>
      </div>

      <div class="start-hint" data-ref="startHint">
        Pulsa <strong>W / ↑</strong> o <strong>GAS</strong> para iniciar · <strong>Espacio</strong> Drift · <strong>Shift</strong> Nitro
      </div>

      <div class="hud-telemetry">
        <div class="hud-card speedo-card">
          <div class="speedo-main">
            <span class="speedo-value" data-ref="speedValue">0</span>
            <span class="speedo-unit">km/h</span>
          </div>
          <div class="telemetry-tags">
            <span class="telemetry-tag tag-drift" data-ref="driftTag">DRIFT</span>
            <span class="telemetry-tag tag-nitro" data-ref="nitroTag">NITRO</span>
          </div>
          <div class="boost-meter">
            <span class="boost-meter__label">BOOST</span>
            <div class="boost-meter__bar">
              <div class="boost-meter__fill" data-ref="boostFill"></div>
            </div>
          </div>
        </div>
      </div>

      <section class="finish-overlay is-hidden" data-ref="finishOverlay" aria-live="polite">
        <div class="finish-card">
          <div class="finish-card__badge">${this.trackInfo.code} · ${this.trackInfo.name}</div>
          <h2 class="finish-card__title">¡TRAMO COMPLETADO!</h2>
          <div class="finish-card__car" data-ref="finishCarName"></div>
          <div class="finish-record is-hidden" data-ref="newRecordBadge">¡NUEVO RÉCORD PERSONAL!</div>
          <div class="finish-stats">
            <div class="finish-stat">
              <span class="finish-stat__label">TIEMPO</span>
              <span class="finish-stat__value" data-ref="finishTime">00:00.00</span>
            </div>
            <div class="finish-stat">
              <span class="finish-stat__label">MEJOR MARCA</span>
              <span class="finish-stat__value" data-ref="finishBest">00:00.00</span>
            </div>
            <div class="finish-stat">
              <span class="finish-stat__label">VEL. MÁXIMA</span>
              <span class="finish-stat__value" data-ref="finishTopSpeed">0 km/h</span>
            </div>
          </div>
          <div class="finish-actions">
            <button type="button" class="finish-btn" id="btn-finish-restart" data-ref="finishRestartBtn">
              Correr de nuevo (R)
            </button>
            <button type="button" class="finish-btn finish-btn--secondary" id="btn-finish-garage" data-ref="finishGarageBtn">
              Cambiar coche
            </button>
          </div>
        </div>
      </section>

      <aside class="orientation-overlay" id="orientation-overlay" data-ref="orientationOverlay">
        <div class="orientation-card">
          <div class="orientation-icon" aria-hidden="true">📱↻</div>
          <h3>Mejor en horizontal</h3>
          <p>Racing Spain está diseñado para jugarse en modo apaisado (landscape).</p>
          <button type="button" class="orientation-dismiss" data-ref="dismissOrientationBtn">
            Continuar así
          </button>
        </div>
      </aside>
    `;

    this.root.appendChild(hud);

    hud.querySelectorAll('[data-ref]').forEach((el) => {
      this.refs[el.dataset.ref] = el;
    });

    const triggerRestart = (e) => {
      e.currentTarget.blur();
      if (typeof this.onRestart === 'function') this.onRestart();
    };

    const triggerGarage = (e) => {
      e.currentTarget.blur();
      if (typeof this.onOpenGarage === 'function') this.onOpenGarage();
    };

    this.refs.audioBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (typeof this.onToggleAudio === 'function') {
        const muted = this.onToggleAudio();
        this.setAudioMuted(muted);
      }
    });

    this.refs.restartBtn.addEventListener('click', triggerRestart);
    this.refs.finishRestartBtn.addEventListener('click', triggerRestart);
    this.refs.garageBtn.addEventListener('click', triggerGarage);
    this.refs.finishGarageBtn.addEventListener('click', triggerGarage);
    this.refs.dismissOrientationBtn.addEventListener('click', () => {
      this.refs.orientationOverlay.classList.add('is-dismissed');
    });
  }

  setAudioMuted(muted) {
    this.refs.audioBtn.textContent = muted ? '🔇' : '🔊';
    this.refs.audioBtn.classList.toggle('is-muted', Boolean(muted));
  }

  setVisible(visible) {
    this.hudEl.classList.toggle('is-hud-hidden', !visible);
  }

  setCarInfo(carSpec) {
    if (!carSpec) return;
    this.refs.carLabel.textContent = `${carSpec.name} · ${carSpec.drivetrain}`;
    this.refs.finishCarName.textContent = `${carSpec.name} (${carSpec.drivetrain})`;
  }

  showSectorSplit(label, elapsedMs) {
    if (this._sectorTimeout) {
      clearTimeout(this._sectorTimeout);
    }
    this.refs.sectorLabel.textContent = label;
    this.refs.sectorTime.textContent = formatTimeMs(elapsedMs);
    this.refs.sectorBanner.classList.remove('is-hidden');
    this._sectorTimeout = setTimeout(() => {
      this.refs.sectorBanner.classList.add('is-hidden');
    }, 3200);
  }

  reset() {
    if (this._sectorTimeout) {
      clearTimeout(this._sectorTimeout);
      this._sectorTimeout = null;
    }
    this.refs.sectorBanner.classList.add('is-hidden');

    this._cache = {
      speed: '0',
      timer: '00:00.00',
      progress: '0.0%',
      distance: 0,
      boost: '65.0%',
      driftText: 'DRIFT',
      drifting: false,
      driftLv2: false,
      nitroText: 'NITRO',
      nitroOn: false,
      driftBoost: false,
      stageState: 'ready'
    };

    this.refs.timerValue.textContent = '00:00.00';
    this.refs.bestValue.textContent = this.bestTimeMs
      ? `MEJOR ${formatTimeMs(this.bestTimeMs)}`
      : 'MEJOR --:--.--';
    this.refs.speedValue.textContent = '0';
    this.refs.progressFill.style.width = '0%';
    this.refs.distanceText.textContent = `0 / ${Math.round(this.trackInfo.finishDistance)} m`;
    this.refs.boostFill.style.width = '65%';
    this.refs.driftTag.textContent = 'DRIFT';
    this.refs.driftTag.classList.remove('is-on', 'is-lv2');
    this.refs.nitroTag.textContent = 'NITRO';
    this.refs.nitroTag.classList.remove('is-on', 'is-drift-boost');
    this.refs.startHint.classList.remove('is-hidden');
    this.refs.finishOverlay.classList.add('is-hidden');
    this.refs.newRecordBadge.classList.add('is-hidden');
  }

  update(carState, elapsedMs, stageState) {
    const cache = this._cache || (this._cache = {});

    const speedStr = String(carState.speedKmh);
    if (speedStr !== cache.speed) {
      cache.speed = speedStr;
      this.refs.speedValue.textContent = speedStr;
    }

    const timerStr = formatTimeMs(elapsedMs);
    if (timerStr !== cache.timer) {
      cache.timer = timerStr;
      this.refs.timerValue.textContent = timerStr;
    }

    const pctStr = `${Math.max(0, Math.min(100, carState.progress * 100)).toFixed(1)}%`;
    if (pctStr !== cache.progress) {
      cache.progress = pctStr;
      this.refs.progressFill.style.width = pctStr;
    }

    const finishM = Math.round(this.trackInfo.finishDistance);
    const covered = Math.min(finishM, Math.max(0, Math.round(carState.distance)));
    if (covered !== cache.distance) {
      cache.distance = covered;
      this.refs.distanceText.textContent = `${covered} / ${finishM} m`;
    }

    const boostStr = `${Math.max(0, Math.min(100, carState.boost)).toFixed(1)}%`;
    if (boostStr !== cache.boost) {
      cache.boost = boostStr;
      this.refs.boostFill.style.width = boostStr;
    }

    const chargeLvl = carState.driftChargeLevel || 0;
    const driftText = carState.isDrifting
      ? chargeLvl >= 2
        ? 'DRIFT ×2'
        : chargeLvl === 1
          ? 'DRIFT ×1'
          : 'DRIFT'
      : 'DRIFT';
    if (driftText !== cache.driftText) {
      cache.driftText = driftText;
      this.refs.driftTag.textContent = driftText;
    }

    if (carState.isDrifting !== cache.drifting) {
      cache.drifting = carState.isDrifting;
      this.refs.driftTag.classList.toggle('is-on', carState.isDrifting);
    }

    const isLv2 = Boolean(carState.isDrifting && chargeLvl >= 2);
    if (isLv2 !== cache.driftLv2) {
      cache.driftLv2 = isLv2;
      this.refs.driftTag.classList.toggle('is-lv2', isLv2);
    }

    const isAnyBoost = Boolean(carState.isBoosting || carState.isDriftBoosting);
    const isCatapultOnly = Boolean(carState.isDriftBoosting && !carState.isBoosting);
    const nitroText = isCatapultOnly ? 'BOOST!' : 'NITRO';

    if (nitroText !== cache.nitroText) {
      cache.nitroText = nitroText;
      this.refs.nitroTag.textContent = nitroText;
    }
    if (isAnyBoost !== cache.nitroOn) {
      cache.nitroOn = isAnyBoost;
      this.refs.nitroTag.classList.toggle('is-on', isAnyBoost);
    }
    if (isCatapultOnly !== cache.driftBoost) {
      cache.driftBoost = isCatapultOnly;
      this.refs.nitroTag.classList.toggle('is-drift-boost', isCatapultOnly);
    }

    if (stageState !== cache.stageState) {
      cache.stageState = stageState;
      this.refs.startHint.classList.toggle('is-hidden', stageState !== 'ready');
    }
  }

  showFinish(elapsedMs, topSpeedKmh) {
    const isNewRecord = this.bestTimeMs === null || elapsedMs < this.bestTimeMs;
    if (isNewRecord) {
      this._saveBestTime(elapsedMs);
    }

    this.refs.finishTime.textContent = formatTimeMs(elapsedMs);
    this.refs.finishBest.textContent = formatTimeMs(this.bestTimeMs);
    this.refs.bestValue.textContent = `MEJOR ${formatTimeMs(this.bestTimeMs)}`;
    this.refs.finishTopSpeed.textContent = `${topSpeedKmh} km/h`;
    this.refs.newRecordBadge.classList.toggle('is-hidden', !isNewRecord);
    this.refs.finishOverlay.classList.remove('is-hidden');
  }
}
