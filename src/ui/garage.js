import * as THREE from 'three';
import { CAR_CATALOG } from '../vehicle/carCatalog.js';
import {
  FINISH_OPTIONS,
  LIVERY_OPTIONS,
  PAINT_SWATCHES,
  RIM_COLOR_SWATCHES,
  RIM_STYLE_OPTIONS,
  SPLITTER_OPTIONS,
  SPOILER_OPTIONS,
  TUNING_PRESETS,
  UNDERGLOW_OPTIONS,
} from '../vehicle/carCustomization.js';
import { WEATHER_ORDER, WEATHER_PRESETS } from '../environment/atmosphere.js';
import { formatTimeStr } from '../social/viralChallenge.js';

export const GARAGE_ORIGIN = new THREE.Vector3(0, 1200, 0);

/**
 * Architectural low-poly Studio Turntable (Poly Speed style) with dark slate floor,
 * illuminated octagonal ring, lightbars, and dedicated showroom key/rim lighting.
 */
export function createStudioTurntable() {
  const group = new THREE.Group();
  group.position.copy(GARAGE_ORIGIN);

  // Dark showroom outer floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(28, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0c1018,
      roughness: 0.42,
      metalness: 0.25,
    })
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  group.add(floor);

  // Elevated octagonal turntable disc
  const turntable = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.85, 0.14, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x181f2b,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 0.7,
    })
  );
  turntable.position.y = 0.07;
  turntable.receiveShadow = true;
  group.add(turntable);

  // Glowing cyan perimeter ring on turntable
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.56, 3.68, 32),
    new THREE.MeshBasicMaterial({
      color: 0x00d9ff,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.145;
  group.add(ring);

  // Outer studio floor grid ring + architectural backdrop columns
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(6.4, 6.46, 48),
    new THREE.MeshBasicMaterial({
      color: 0x26354d,
      side: THREE.DoubleSide,
    })
  );
  outerRing.rotation.x = -Math.PI * 0.5;
  outerRing.position.y = 0.01;
  group.add(outerRing);

  const barMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x141a24,
    roughness: 0.7,
    metalness: 0.3,
    flatShading: true,
  });

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const rad = 11.5;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.5, 0.6), pillarMat);
    pillar.position.set(Math.sin(a) * rad, 3.75, Math.cos(a) * rad);
    pillar.lookAt(0, 3.75, 0);
    group.add(pillar);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.8, 0.08), barMat);
    lightBar.position.set(Math.sin(a) * (rad - 0.32), 3.2, Math.cos(a) * (rad - 0.32));
    lightBar.lookAt(0, 3.2, 0);
    group.add(lightBar);
  }

  // Overhead hexagonal studio softbox frame
  for (let i = 0; i < 4; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.45), barMat);
    const angle = (i / 4) * Math.PI;
    box.position.set(Math.sin(angle) * 2.4, 5.2, Math.cos(angle) * 2.4);
    box.rotation.y = angle + Math.PI * 0.5;
    group.add(box);
  }

  // Architectural dark-slate Studio Cyclorama Dome (blocks daylight sky from showing behind pillars)
  const domeGeo = new THREE.SphereGeometry(26, 24, 16);
  const domePos = domeGeo.attributes.position;
  const domeColors = new Float32Array(domePos.count * 3);
  const colDomeTop = new THREE.Color(0x0b1020);
  const colDomeMid = new THREE.Color(0x131c2e);
  const colDomeLow = new THREE.Color(0x070a10);
  const tmpDome = new THREE.Color();
  for (let i = 0; i < domePos.count; i++) {
    const yNorm = THREE.MathUtils.clamp((domePos.getY(i) + 10) / 36, 0, 1);
    if (yNorm < 0.35) tmpDome.copy(colDomeLow).lerp(colDomeMid, yNorm / 0.35);
    else tmpDome.copy(colDomeMid).lerp(colDomeTop, (yNorm - 0.35) / 0.65);
    domeColors[i * 3] = tmpDome.r;
    domeColors[i * 3 + 1] = tmpDome.g;
    domeColors[i * 3 + 2] = tmpDome.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(domeColors, 3));
  const dome = new THREE.Mesh(
    domeGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  group.add(dome);

  // Dedicated studio key, rim & warm floor bounce lights
  const keyLight = new THREE.PointLight(0xfffaf0, 38, 30, 1.45);
  keyLight.position.set(4.2, 5.8, 4.6);
  group.add(keyLight);

  const rimLight = new THREE.PointLight(0x38b6ff, 26, 26, 1.45);
  rimLight.position.set(-4.8, 3.8, -4.6);
  group.add(rimLight);

  const warmAccentLight = new THREE.PointLight(0xffb466, 18, 22, 1.5);
  warmAccentLight.position.set(4.2, 2.2, -3.8);
  group.add(warmAccentLight);

  return {
    group,
    carAnchor: new THREE.Vector3(GARAGE_ORIGIN.x, GARAGE_ORIGIN.y + 0.14, GARAGE_ORIGIN.z),
  };
}

function getLevelInfo(totalXp) {
  const xp = Math.max(0, Math.round(totalXp || 0));
  const perLevel = 500;
  const level = Math.floor(xp / perLevel) + 1;
  const into = xp % perLevel;
  return {
    level,
    xp,
    into,
    needed: perLevel,
    pct: Math.round((into / perLevel) * 100),
  };
}

export class GarageUI {
  constructor(rootEl, callbacks) {
    this.root = rootEl;
    this.cb = callbacks;
    this.activeTab = 'cars';
    this.state = {
      carId: CAR_CATALOG[0].id,
      tunedSpec: null,
      mode: 'time',
      weather: 'day',
      spawnDist: 5,
      spawnPresets: [],
      xp: 0,
      bestTimeText: '--:--.--',
      muted: false,
      driverName: 'PILOTO BCN',
      dailyChallenge: null,
      dailyStreak: 0,
      dailyBestMs: null,
      incomingChallenge: null,
      shareNotice: '',
    };

    this.el = document.createElement('div');
    this.el.className = 'garage-overlay';
    this.root.appendChild(this.el);

    this.el.addEventListener('click', (e) => this._handleClick(e));
    this.el.addEventListener('input', (e) => this._handleInput(e));
  }

  setVisible(visible) {
    this.el.classList.toggle('is-hidden', !visible);
  }

  updateState(patch) {
    Object.assign(this.state, patch);
    this.render();
  }

  _handleClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'tab') {
      this.activeTab = btn.dataset.tab;
      this.render();
      return;
    }
    if (action === 'select-car') {
      this.cb.onSelectCar?.(btn.dataset.carId);
      return;
    }
    if (action === 'mode') {
      this.cb.onModeChange?.(btn.dataset.mode);
      return;
    }
    if (action === 'weather') {
      this.cb.onWeatherChange?.(btn.dataset.weather);
      return;
    }
    if (action === 'spawn') {
      this.cb.onStartPresetChange?.(Number(btn.dataset.dist));
      return;
    }
    if (action === 'paint') {
      this.cb.onChangeCustom?.({ paintHex: btn.dataset.hex });
      return;
    }
    if (action === 'finish') {
      this.cb.onChangeCustom?.({ finish: btn.dataset.val });
      return;
    }
    if (action === 'livery') {
      this.cb.onChangeCustom?.({ livery: btn.dataset.val });
      return;
    }
    if (action === 'spoiler') {
      this.cb.onChangeCustom?.({ spoiler: btn.dataset.val });
      return;
    }
    if (action === 'splitter') {
      this.cb.onChangeCustom?.({ splitter: btn.dataset.val });
      return;
    }
    if (action === 'underglow') {
      const hex = btn.dataset.hex === 'null' ? null : btn.dataset.hex;
      this.cb.onChangeCustom?.({ underglow: hex });
      return;
    }
    if (action === 'rim-style') {
      this.cb.onChangeCustom?.({ rimStyle: btn.dataset.val });
      return;
    }
    if (action === 'rim-color') {
      this.cb.onChangeCustom?.({ rimColor: btn.dataset.hex });
      return;
    }
    if (action === 'caliper-color') {
      this.cb.onChangeCustom?.({ caliperColor: btn.dataset.hex });
      return;
    }
    if (action === 'stage') {
      const key = btn.dataset.key;
      const val = Number(btn.dataset.val);
      this.cb.onChangeCustom?.({ [key]: val });
      return;
    }
    if (action === 'preset') {
      const preset = TUNING_PRESETS[btn.dataset.preset];
      if (preset) this.cb.onChangeCustom?.(preset.patch);
      return;
    }
    if (action === 'reset-custom') {
      this.cb.onResetCustom?.();
      return;
    }
    if (action === 'mute') {
      this.cb.onToggleMute?.();
      return;
    }
    if (action === 'share-game') {
      this.cb.onShareGameLink?.();
      return;
    }
    if (action === 'accept-challenge') {
      this.cb.onAcceptChallenge?.();
      return;
    }
    if (action === 'dismiss-challenge') {
      this.cb.onDismissChallenge?.();
      return;
    }
    if (action === 'launch') {
      this.cb.onLaunch?.();
    }
  }

  _handleInput(e) {
    const input = e.target;
    if (!input?.dataset?.bind) return;
    const bind = input.dataset.bind;
    if (bind === 'driverName') {
      this.state.driverName = input.value.toUpperCase();
      this.cb.onChangeDriverName?.(input.value);
      return;
    }
    if (bind === 'paintHex') {
      this.cb.onChangeCustom?.({ paintHex: input.value });
      return;
    }
    const num = Number(input.value);
    if (!Number.isNaN(num)) {
      this.cb.onChangeCustom?.({ [bind]: num });
    }
  }

  _renderTabBody(spec) {
    const c = spec.custom;

    if (this.activeTab === 'cars') {
      return `
        <div class="garage-car-strip">
          ${CAR_CATALOG.map((car) => {
            const active = car.id === this.state.carId;
            return `
              <button type="button" class="garage-car-card ${active ? 'is-active' : ''}" data-action="select-car" data-car-id="${car.id}">
                <div class="car-card-top">
                  <span class="class-badge class-${car.classBadge.toLowerCase()}">${car.classBadge}</span>
                  <span class="drivetrain-pill">${car.rallyGroup || car.drivetrain} · ${car.drivetrain}</span>
                  <span class="car-swatch" style="background:${car.swatch}"></span>
                </div>
                <div class="car-card-name">${car.name}</div>
                <div class="car-card-meta">${car.hp} CV · ${car.weightKg} kg</div>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    if (this.activeTab === 'upgrades') {
      const stageBlock = (label, key, cur) => `
        <div class="tune-row">
          <span class="tune-label">${label}</span>
          <div class="stage-pills">
            ${[0, 1, 2, 3]
              .map(
                (lvl) =>
                  `<button type="button" class="pill-btn ${cur === lvl ? 'is-active' : ''}" data-action="stage" data-key="${key}" data-val="${lvl}">${
                    lvl === 0 ? 'Stock' : `Stg ${lvl}`
                  }</button>`
              )
              .join('')}
          </div>
        </div>
      `;

      return `
        <div class="garage-two-col">
          <div class="tune-col">
            ${stageBlock('Motor', 'engineStage', c.engineStage)}
            ${stageBlock('Turbo & Anti-Lag', 'nitroStage', c.nitroStage)}
            ${stageBlock('Aligerado Chasis', 'weightStage', c.weightStage)}
            <div class="preset-row">
              ${Object.entries(TUNING_PRESETS)
                .map(
                  ([id, p]) =>
                    `<button type="button" class="pill-btn accent" data-action="preset" data-preset="${id}">${p.label}</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="accel-chart-card">
            <div class="chart-head">
              <span>CURVA DE ACELERACIÓN (0–30 s)</span>
              <strong>0–100: ${spec.zeroTo100}s · ${spec.topKmh} km/h</strong>
            </div>
            <div class="accel-bars">
              ${spec.accelCurve
                .map(
                  (pt) => `
                <div class="accel-bar-col">
                  <span class="bar-val">${pt.kmh}</span>
                  <div class="bar-track"><div class="bar-fill" style="height:${Math.max(8, pt.pct)}%"></div></div>
                  <span class="bar-t">${pt.t}s</span>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'wheels') {
      return `
        <div class="garage-two-col">
          <div class="tune-col">
            <div class="tune-row">
              <span class="tune-label">Estilo Llanta</span>
              <div class="stage-pills">
                ${RIM_STYLE_OPTIONS.map(
                  (o) =>
                    `<button type="button" class="pill-btn ${c.rimStyle === o.id ? 'is-active' : ''}" data-action="rim-style" data-val="${o.id}">${o.label}</button>`
                ).join('')}
              </div>
            </div>
            <div class="tune-row">
              <span class="tune-label">Color Llanta</span>
              <div class="swatch-row">
                ${RIM_COLOR_SWATCHES.map(
                  (s) =>
                    `<button type="button" class="dot-swatch ${c.rimColor.toLowerCase() === s.hex.toLowerCase() ? 'is-active' : ''}" title="${s.name}" style="background:${s.hex}" data-action="rim-color" data-hex="${s.hex}"></button>`
                ).join('')}
              </div>
            </div>
            <div class="tune-row">
              <span class="tune-label">Pinzas de Freno</span>
              <div class="swatch-row">
                ${['#ff3b2f', '#ffbf00', '#00e5ff', '#39d353', '#ff2e93']
                  .map(
                    (hex) =>
                      `<button type="button" class="dot-swatch ${c.caliperColor.toLowerCase() === hex ? 'is-active' : ''}" style="background:${hex}" data-action="caliper-color" data-hex="${hex}"></button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
          <div class="tune-col">
            <label class="slider-row">
              <span>Caída Delantera (Camber) <strong>-${c.frontCamber.toFixed(1)}°</strong></span>
              <input type="range" min="0" max="12" step="0.5" value="${c.frontCamber}" data-bind="frontCamber" />
            </label>
            <label class="slider-row">
              <span>Caída Trasera (Camber) <strong>-${c.rearCamber.toFixed(1)}°</strong></span>
              <input type="range" min="0" max="12" step="0.5" value="${c.rearCamber}" data-bind="rearCamber" />
            </label>
            <label class="slider-row">
              <span>Altura Suspensión <strong>${Math.round(c.rideHeight * 1000)} mm</strong></span>
              <input type="range" min="-0.06" max="0.04" step="0.005" value="${c.rideHeight}" data-bind="rideHeight" />
            </label>
            <label class="slider-row">
              <span>Diámetro Llanta <strong>${Math.round(c.wheelScale * 100)}%</strong></span>
              <input type="range" min="0.9" max="1.12" step="0.01" value="${c.wheelScale}" data-bind="wheelScale" />
            </label>
          </div>
        </div>
      `;
    }

    // Estética
    return `
      <div class="garage-two-col">
        <div class="tune-col">
          <div class="tune-row">
            <span class="tune-label">Pintura</span>
            <div class="swatch-row">
              ${PAINT_SWATCHES.map(
                (s) =>
                  `<button type="button" class="dot-swatch ${c.paintHex.toLowerCase() === s.hex.toLowerCase() ? 'is-active' : ''}" title="${s.name}" style="background:${s.hex}" data-action="paint" data-hex="${s.hex}"></button>`
              ).join('')}
              <input type="color" class="color-picker" value="${c.paintHex}" data-bind="paintHex" title="Color personalizado" />
            </div>
          </div>
          <div class="tune-row">
            <span class="tune-label">Acabado</span>
            <div class="stage-pills">
              ${FINISH_OPTIONS.map(
                (o) =>
                  `<button type="button" class="pill-btn ${c.finish === o.id ? 'is-active' : ''}" data-action="finish" data-val="${o.id}">${o.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="tune-row">
            <span class="tune-label">Vinilos</span>
            <div class="stage-pills">
              ${LIVERY_OPTIONS.map(
                (o) =>
                  `<button type="button" class="pill-btn ${c.livery === o.id ? 'is-active' : ''}" data-action="livery" data-val="${o.id}">${o.label}</button>`
              ).join('')}
            </div>
          </div>
        </div>
        <div class="tune-col">
          <div class="tune-row">
            <span class="tune-label">Alerón</span>
            <div class="stage-pills">
              ${SPOILER_OPTIONS.map(
                (o) =>
                  `<button type="button" class="pill-btn ${c.spoiler === o.id ? 'is-active' : ''}" data-action="spoiler" data-val="${o.id}">${o.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="tune-row">
            <span class="tune-label">Splitter</span>
            <div class="stage-pills">
              ${SPLITTER_OPTIONS.map(
                (o) =>
                  `<button type="button" class="pill-btn ${c.splitter === o.id ? 'is-active' : ''}" data-action="splitter" data-val="${o.id}">${o.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="tune-row">
            <span class="tune-label">Neón Underglow</span>
            <div class="swatch-row">
              ${UNDERGLOW_OPTIONS.map((o) => {
                const isAct = (c.underglow || null) === o.hex;
                return o.hex
                  ? `<button type="button" class="dot-swatch ${isAct ? 'is-active' : ''}" title="${o.name}" style="background:${o.hex}" data-action="underglow" data-hex="${o.hex}"></button>`
                  : `<button type="button" class="pill-btn ${isAct ? 'is-active' : ''}" data-action="underglow" data-hex="null">Off</button>`;
              }).join('')}
              <button type="button" class="pill-btn ghost" data-action="reset-custom" title="Restaurar coche de serie">Reset</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    const spec = this.state.tunedSpec;
    if (!spec) return;
    const lvl = getLevelInfo(this.state.xp);

    const tabs = [
      { id: 'cars', label: `Coches (${CAR_CATALOG.length})` },
      { id: 'upgrades', label: 'Mejoras & Curva' },
      { id: 'wheels', label: 'Ruedas & Camber' },
      { id: 'visuals', label: 'Estética & Neón' },
    ];

    const dc = this.state.dailyChallenge;
    const modes = [
      { id: 'time', label: 'Crono + Fantasma' },
      { id: 'race', label: 'Carrera vs IA (4)' },
      { id: 'drift', label: 'Drift Attack' },
      { id: 'daily', label: dc ? `⚡ Diario #${dc.dayNumber}` : '⚡ Reto Diario' },
    ];

    const ch = this.state.incomingChallenge;
    const challengeBannerHtml = ch
      ? `
      <div class="challenge-banner">
        <span class="ch-pill">⚔️ DUELO 1v1</span>
        <strong>${ch.driverName}</strong>
        <span>marcó <b>${formatTimeStr(ch.timeMs)}</b> en ${ch.carName}</span>
        <button type="button" class="pill-btn accent" data-action="accept-challenge">ACEPTAR DUELO ▶</button>
        <button type="button" class="pill-btn ghost" data-action="dismiss-challenge" title="Descartar">✕</button>
      </div>`
      : '';

    const dailyStripHtml = dc
      ? `
      <div class="daily-strip ${this.state.mode === 'daily' ? 'is-active' : ''}">
        <div class="daily-strip-top">
          <span>⚡ RETO HOY #${dc.dayNumber} · ${dc.title}</span>
          <strong class="daily-streak">🔥 RACHA ${this.state.dailyStreak || 0}d</strong>
        </div>
        <div class="daily-strip-meta">
          <span>${dc.carName} · ${dc.weatherIcon} ${dc.weatherLabel}</span>
          <span>🥇 Oro ${formatTimeStr(dc.goldMs)}</span>
          ${this.state.dailyBestMs ? `<span>Tu mejor: <b>${formatTimeStr(this.state.dailyBestMs)}</b></span>` : ''}
        </div>
      </div>`
      : '';

    this.el.innerHTML = `
      <div class="garage-top-row">
        <div class="garage-spec-card">
          <div class="garage-brand-line">
            <span class="brand-tag">CARRETERA DE L'ARRABASSADA · BP-1417</span>
            <span class="xp-pill-mini">&gt;&gt; LVL ${lvl.level} · ${lvl.xp} XP</span>
          </div>
          <div class="spec-title-row">
            <span class="class-badge big class-${spec.classBadge.replace('+', 'p').toLowerCase()}">${spec.classBadge}</span>
            <div>
              <h2>${spec.name}</h2>
              <p>${spec.subtitle} · Índice ${spec.rating}</p>
            </div>
          </div>
          <div class="spec-metrics-grid">
            <div><span>POTENCIA</span><strong>${spec.hp} CV</strong></div>
            <div><span>PESO</span><strong>${spec.weightKg} kg</strong></div>
            <div><span>0–100</span><strong>${spec.zeroTo100}s</strong></div>
            <div><span>VEL. MÁX</span><strong>${spec.topKmh} km/h</strong></div>
          </div>
          <div class="spec-bars">
            <div class="sbar"><span>VELOCIDAD</span><div><i style="width:${spec.stats.speed}%"></i></div><em>${spec.stats.speed}</em></div>
            <div class="sbar"><span>AGARRE</span><div><i style="width:${spec.stats.grip}%"></i></div><em>${spec.stats.grip}</em></div>
            <div class="sbar"><span>DRIFT</span><div><i style="width:${spec.stats.drift}%"></i></div><em>${spec.stats.drift}</em></div>
          </div>
          <div class="spec-pb">Mejor Subida Completa: <strong>${this.state.bestTimeText}</strong></div>
          <label class="driver-name-row">
            <span>PILOTO · MATRÍCULA</span>
            <input type="text" maxlength="12" value="${this.state.driverName || 'PILOTO BCN'}" placeholder="PILOTO BCN" data-bind="driverName" />
          </label>
        </div>

        <div class="garage-event-card">
          <div class="event-group">
            <div class="ev-head">
              <span>MODALIDAD</span>
              <div class="ev-head-tools">
                <button type="button" class="pill-btn" data-action="share-game" title="Copiar enlace del juego">${this.state.shareNotice || '🔗 Compartir'}</button>
                <button type="button" class="pill-btn" data-action="mute">${this.state.muted ? '🔇 Mudo' : '🔊 Sonido'}</button>
              </div>
            </div>
            <div class="stage-pills">
              ${modes
                .map(
                  (m) =>
                    `<button type="button" class="pill-btn ${this.state.mode === m.id ? 'is-active' : ''}" data-action="mode" data-mode="${m.id}">${m.label}</button>`
                )
                .join('')}
            </div>
          </div>
          ${dailyStripHtml}
          <div class="event-group">
            <span class="ev-head-label">ATMÓSFERA BARCELONA</span>
            <div class="stage-pills">
              ${WEATHER_ORDER.map((id) => {
                const p = WEATHER_PRESETS[id];
                return `<button type="button" class="pill-btn ${this.state.weather === id ? 'is-active' : ''}" data-action="weather" data-weather="${id}">${p.icon} ${p.label}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="event-group">
            <span class="ev-head-label">PUNTO DE SALIDA (BP-1417)</span>
            <div class="stage-pills wrap">
              ${(this.state.spawnPresets || [])
                .map(
                  (sp) =>
                    `<button type="button" class="pill-btn ${Math.abs(this.state.spawnDist - sp.distance) < 30 ? 'is-active' : ''}" data-action="spawn" data-dist="${sp.distance}">${sp.label}</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="garage-orbit-hint">Arrastra el coche para rotar · Rueda para zoom</div>
        </div>
      </div>

      ${challengeBannerHtml}

      <div class="garage-bottom-dock">
        <div class="garage-tabs-header">
          <div class="garage-tabs">
            ${tabs
              .map(
                (t) =>
                  `<button type="button" class="tab-btn ${this.activeTab === t.id ? 'is-active' : ''}" data-action="tab" data-tab="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          <button type="button" class="launch-cta" data-action="launch">SALIR A LA ARRABASSADA ▶</button>
        </div>
        <div class="garage-tab-content">
          ${this._renderTabBody(spec)}
        </div>
      </div>
    `;
  }

  dispose() {
    this.el.remove();
  }
}
