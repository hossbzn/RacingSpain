const BEST_TIME_PREFIX = 'racingSpain.best.';

export function formatTimeMs(ms) {
  const safe = Math.max(0, Math.round(ms));
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export class HudManager {
  constructor(rootElement, trackInfo, { onRestart } = {}) {
    this.root = rootElement;
    this.trackInfo = trackInfo;
    this.onRestart = onRestart;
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
        </div>

        <div class="hud-card hud-timer">
          <div class="hud-timer__label">CRONO TRAMO</div>
          <div class="hud-timer__value" data-ref="timerValue">00:00.00</div>
          <div class="hud-timer__best" data-ref="bestValue">MEJOR --:--.--</div>
        </div>

        <div class="hud-actions">
          <button type="button" class="hud-restart-btn" id="btn-restart" data-ref="restartBtn" title="Reiniciar tramo (R)">
            <span aria-hidden="true">↻</span> Reiniciar
          </button>
        </div>
      </header>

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
          <button type="button" class="finish-btn" id="btn-finish-restart" data-ref="finishRestartBtn">
            Correr de nuevo (R)
          </button>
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

    this.refs.restartBtn.addEventListener('click', triggerRestart);
    this.refs.finishRestartBtn.addEventListener('click', triggerRestart);
    this.refs.dismissOrientationBtn.addEventListener('click', () => {
      this.refs.orientationOverlay.classList.add('is-dismissed');
    });
  }

  reset() {
    this.refs.timerValue.textContent = '00:00.00';
    this.refs.bestValue.textContent = this.bestTimeMs
      ? `MEJOR ${formatTimeMs(this.bestTimeMs)}`
      : 'MEJOR --:--.--';
    this.refs.speedValue.textContent = '0';
    this.refs.progressFill.style.width = '0%';
    this.refs.distanceText.textContent = `0 / ${Math.round(this.trackInfo.finishDistance)} m`;
    this.refs.boostFill.style.width = '65%';
    this.refs.driftTag.classList.remove('is-on');
    this.refs.nitroTag.classList.remove('is-on');
    this.refs.startHint.classList.remove('is-hidden');
    this.refs.finishOverlay.classList.add('is-hidden');
    this.refs.newRecordBadge.classList.add('is-hidden');
  }

  update(carState, elapsedMs, stageState) {
    this.refs.speedValue.textContent = String(carState.speedKmh);
    this.refs.timerValue.textContent = formatTimeMs(elapsedMs);

    const pct = Math.max(0, Math.min(100, carState.progress * 100));
    this.refs.progressFill.style.width = `${pct.toFixed(1)}%`;

    const covered = Math.min(
      Math.round(this.trackInfo.finishDistance),
      Math.max(0, Math.round(carState.distance))
    );
    this.refs.distanceText.textContent = `${covered} / ${Math.round(this.trackInfo.finishDistance)} m`;

    this.refs.boostFill.style.width = `${Math.max(0, Math.min(100, carState.boost)).toFixed(1)}%`;
    this.refs.driftTag.classList.toggle('is-on', carState.isDrifting);
    this.refs.nitroTag.classList.toggle('is-on', carState.isBoosting);
    this.refs.startHint.classList.toggle('is-hidden', stageState !== 'ready');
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
