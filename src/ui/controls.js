export class ControlsManager {
  constructor(rootElement, { onRestart } = {}) {
    this.root = rootElement;
    this.onRestart = onRestart;

    this.enabled = true;
    this.keys = new Set();
    this.touchState = {
      left: false,
      right: false,
      gas: false,
      driftBrake: false,
      boost: false
    };

    this.buttons = {};
    this._activePointers = new Map();

    this._buildTouchUI();
    this._bindEvents();
  }

  _buildTouchUI() {
    const container = document.createElement('div');
    container.id = 'touch-controls';
    container.className = 'touch-controls';
    this.container = container;

    const leftCluster = document.createElement('div');
    leftCluster.className = 'touch-cluster touch-cluster--left';

    const btnLeft = this._createButton('btn-left', 'left', '◀', 'IZQ', 'touch-btn--steer');
    const btnRight = this._createButton('btn-right', 'right', '▶', 'DER', 'touch-btn--steer');
    leftCluster.append(btnLeft, btnRight);

    const rightCluster = document.createElement('div');
    rightCluster.className = 'touch-cluster touch-cluster--right';

    const btnBoost = this._createButton('btn-boost', 'boost', 'NITRO', 'SHIFT', 'touch-btn--boost');
    const btnDriftBrake = this._createButton(
      'btn-drift-brake',
      'driftBrake',
      'FRENO',
      'DRIFT',
      'touch-btn--brake'
    );
    const btnGas = this._createButton('btn-gas', 'gas', 'GAS', 'W / ↑', 'touch-btn--gas');

    rightCluster.append(btnBoost, btnDriftBrake, btnGas);
    container.append(leftCluster, rightCluster);
    this.root.appendChild(container);
  }

  _createButton(id, actionKey, label, subLabel, extraClass) {
    const btn = document.createElement('button');
    btn.id = id;
    btn.type = 'button';
    btn.className = `touch-btn ${extraClass}`;
    btn.setAttribute('aria-label', label);
    btn.dataset.action = actionKey;

    const mainSpan = document.createElement('span');
    mainSpan.className = 'touch-btn__label';
    mainSpan.textContent = label;

    const subSpan = document.createElement('span');
    subSpan.className = 'touch-btn__sub';
    subSpan.textContent = subLabel;

    btn.append(mainSpan, subSpan);
    this.buttons[actionKey] = btn;
    this._activePointers.set(actionKey, new Set());
    return btn;
  }

  _clearInputs() {
    this.keys.clear();
    for (const [key, set] of this._activePointers.entries()) {
      set.clear();
      this.touchState[key] = false;
    }
    this._syncButtonVisuals();
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.container.classList.toggle('is-hidden', !this.enabled);
    if (!this.enabled) {
      this._clearInputs();
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.enabled) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyR' && !e.repeat && typeof this.onRestart === 'function') {
        this.onRestart();
      }
      this.keys.add(e.code);
      this._syncButtonVisuals();
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
      this._syncButtonVisuals();
    };

    this._onBlur = () => {
      this._clearInputs();
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    Object.entries(this.buttons).forEach(([actionKey, btn]) => {
      const pointerSet = this._activePointers.get(actionKey);

      const releasePointer = (e) => {
        if (!pointerSet.has(e.pointerId)) return;
        pointerSet.delete(e.pointerId);
        this.touchState[actionKey] = pointerSet.size > 0;
        this._syncButtonVisuals();
      };

      btn.addEventListener(
        'pointerdown',
        (e) => {
          if (!this.enabled) return;
          e.preventDefault();
          btn.blur();
          pointerSet.add(e.pointerId);
          this.touchState[actionKey] = true;
          try {
            btn.setPointerCapture(e.pointerId);
          } catch {
            // Ignorar si el navegador no soporta captura en este puntero
          }
          this._syncButtonVisuals();
        },
        { passive: false }
      );

      btn.addEventListener('pointerup', releasePointer);
      btn.addEventListener('pointercancel', releasePointer);
      btn.addEventListener('lostpointercapture', releasePointer);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  _syncButtonVisuals() {
    const state = this.getInput();
    this.buttons.left.classList.toggle('is-active', state.steer > 0.1);
    this.buttons.right.classList.toggle('is-active', state.steer < -0.1);
    this.buttons.gas.classList.toggle('is-active', state.throttle > 0.1);
    this.buttons.driftBrake.classList.toggle(
      'is-active',
      state.brake > 0.1 || state.drift || state.touchDriftBrake
    );
    this.buttons.boost.classList.toggle('is-active', state.boost);
  }

  getInput() {
    if (!this.enabled) {
      return {
        throttle: 0,
        brake: 0,
        steer: 0,
        drift: false,
        touchDriftBrake: false,
        boost: false
      };
    }

    const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const keyDrift = this.keys.has('Space');
    const keyBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const left = keyLeft || this.touchState.left;
    const right = keyRight || this.touchState.right;

    // +1 gira hacia la izquierda, -1 hacia la derecha
    const steer = (left ? 1 : 0) - (right ? 1 : 0);

    return {
      throttle: Math.max(keyThrottle, this.touchState.gas ? 1 : 0),
      brake: keyBrake,
      steer,
      drift: keyDrift,
      touchDriftBrake: this.touchState.driftBrake,
      boost: keyBoost || this.touchState.boost
    };
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
