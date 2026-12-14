export class CarSelectorManager {
  constructor(rootElement, cars, { initialCarId, onSelectCar, onStart } = {}) {
    this.root = rootElement;
    this.cars = cars;
    this.onSelectCar = onSelectCar;
    this.onStart = onStart;

    this.selectedId = initialCarId || cars[0]?.id;
    this.open = true;
    this.refs = {};
    this.pillButtons = new Map();

    this._render();
    this._bindEvents();
    this.setSelectedCar(this.selectedId, false);
  }

  _render() {
    const overlay = document.createElement('section');
    overlay.id = 'car-selector';
    overlay.className = 'car-selector-overlay';
    overlay.setAttribute('aria-label', 'Selección de coche');

    const pillsMarkup = this.cars
      .map(
        (car, idx) => `
          <button
            type="button"
            class="car-pill"
            data-car-id="${car.id}"
            title="${idx + 1}. ${car.name}"
          >
            <span class="car-pill__dot" style="background:${car.swatch}"></span>
            <span class="car-pill__name">${car.shortName}</span>
          </button>
        `
      )
      .join('');

    overlay.innerHTML = `
      <div class="car-selector-panel">
        <div class="car-selector__eyebrow">RACING SPAIN · BP-1417 L'ARRABASSADA</div>
        <h1 class="car-selector__title">Selecciona tu coche</h1>

        <div class="car-picker-row">
          <button type="button" class="car-arrow-btn" id="btn-car-prev" data-ref="prevBtn" aria-label="Coche anterior">
            ◀
          </button>
          <div class="car-pills" data-ref="pillsWrap">
            ${pillsMarkup}
          </div>
          <button type="button" class="car-arrow-btn" id="btn-car-next" data-ref="nextBtn" aria-label="Siguiente coche">
            ▶
          </button>
        </div>

        <div class="car-info-card">
          <div class="car-info-card__head">
            <h2 class="car-info-card__name" data-ref="carName"></h2>
            <span class="car-drivetrain-badge" data-ref="carDrivetrain"></span>
          </div>
          <p class="car-info-card__tagline" data-ref="carTagline"></p>

          <div class="car-stats">
            <div class="car-stat-row">
              <span class="car-stat-row__label">Velocidad</span>
              <div class="car-stat-row__track">
                <div class="car-stat-row__fill car-stat-row__fill--speed" data-ref="barSpeed"></div>
              </div>
              <span class="car-stat-row__val" data-ref="valSpeed">0</span>
            </div>

            <div class="car-stat-row">
              <span class="car-stat-row__label">Agarre</span>
              <div class="car-stat-row__track">
                <div class="car-stat-row__fill car-stat-row__fill--grip" data-ref="barGrip"></div>
              </div>
              <span class="car-stat-row__val" data-ref="valGrip">0</span>
            </div>

            <div class="car-stat-row">
              <span class="car-stat-row__label">Drift</span>
              <div class="car-stat-row__track">
                <div class="car-stat-row__fill car-stat-row__fill--drift" data-ref="barDrift"></div>
              </div>
              <span class="car-stat-row__val" data-ref="valDrift">0</span>
            </div>
          </div>
        </div>

        <button type="button" class="car-start-btn" id="btn-start-race" data-ref="startBtn">
          CORRER EN L'ARRABASSADA
        </button>

        <div class="car-selector__hint">
          Usa <strong>◀ / ▶</strong> o teclas <strong>1 · 2 · 3</strong> y pulsa <strong>Enter</strong>
        </div>
      </div>
    `;

    this.root.appendChild(overlay);
    this.overlay = overlay;

    overlay.querySelectorAll('[data-ref]').forEach((el) => {
      this.refs[el.dataset.ref] = el;
    });
    overlay.querySelectorAll('[data-car-id]').forEach((btn) => {
      this.pillButtons.set(btn.dataset.carId, btn);
    });
  }

  _bindEvents() {
    this.refs.prevBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._cycle(-1);
    });
    this.refs.nextBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this._cycle(1);
    });

    this.pillButtons.forEach((btn, carId) => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.setSelectedCar(carId, true);
      });
    });

    this.refs.startBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (typeof this.onStart === 'function') this.onStart();
    });

    this._onKeyDown = (e) => {
      if (!this.open) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this._cycle(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this._cycle(1);
      } else if (e.code === 'Digit1' && this.cars[0]) {
        this.setSelectedCar(this.cars[0].id, true);
      } else if (e.code === 'Digit2' && this.cars[1]) {
        this.setSelectedCar(this.cars[1].id, true);
      } else if (e.code === 'Digit3' && this.cars[2]) {
        this.setSelectedCar(this.cars[2].id, true);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (typeof this.onStart === 'function') this.onStart();
      }
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
  }

  _cycle(delta) {
    const idx = this.cars.findIndex((c) => c.id === this.selectedId);
    const current = idx >= 0 ? idx : 0;
    const nextIdx = (current + delta + this.cars.length) % this.cars.length;
    this.setSelectedCar(this.cars[nextIdx].id, true);
  }

  setSelectedCar(carId, notify = false) {
    const car = this.cars.find((c) => c.id === carId) || this.cars[0];
    if (!car) return;

    this.selectedId = car.id;
    this.refs.carName.textContent = car.name;
    this.refs.carDrivetrain.textContent = car.drivetrainLabel;
    this.refs.carTagline.textContent = car.tagline;

    this.refs.barSpeed.style.width = `${car.stats.speed}%`;
    this.refs.barGrip.style.width = `${car.stats.grip}%`;
    this.refs.barDrift.style.width = `${car.stats.drift}%`;
    this.refs.valSpeed.textContent = String(car.stats.speed);
    this.refs.valGrip.textContent = String(car.stats.grip);
    this.refs.valDrift.textContent = String(car.stats.drift);

    this.pillButtons.forEach((btn, id) => {
      btn.classList.toggle('is-selected', id === car.id);
    });

    if (notify && typeof this.onSelectCar === 'function') {
      this.onSelectCar(car.id);
    }
  }

  show() {
    this.open = true;
    this.overlay.classList.remove('is-hidden');
  }

  hide() {
    this.open = false;
    this.overlay.classList.add('is-hidden');
  }

  isOpen() {
    return this.open;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
  }
}
