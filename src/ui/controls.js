export class ControlsManager {
  constructor(rootEl, hooks = {}) {
    this.rootEl = rootEl;
    this.hooks = hooks;
    this.enabled = false;
    this.keys = new Set();

    this.touchState = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      driftBrake: false,
      boost: false,
    };

    const isCoarse =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches ||
        'ontouchstart' in window ||
        window.innerWidth <= 860 ||
        window.innerHeight <= 500);
    this.touchVisible = isCoarse;

    this._onKeyDown = (e) => this._handleKey(e, true);
    this._onKeyUp = (e) => this._handleKey(e, false);
    this._onBlur = () => {
      this.keys.clear();
      Object.keys(this.touchState).forEach((k) => {
        this.touchState[k] = false;
      });
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    this.touchContainer = this._buildTouchControls();
    this.rootEl.appendChild(this.touchContainer);
    this._syncTouchVisibility();
  }

  setHooks(hooks) {
    this.hooks = hooks;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.keys.clear();
      Object.keys(this.touchState).forEach((k) => {
        this.touchState[k] = false;
      });
    }
    this._syncTouchVisibility();
  }

  setTouchVisible(visible) {
    this.touchVisible = Boolean(visible);
    this._syncTouchVisibility();
  }

  _syncTouchVisibility() {
    this.touchContainer.classList.toggle('is-hidden', !this.enabled || !this.touchVisible);
  }

  _handleKey(e, isDown) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.enabled) e.preventDefault();
    }

    const k = (e.key || '').toLowerCase();
    if (isDown) {
      if (!this.keys.has(code)) {
        // Creator photo/clean-HUD hotkeys work even while paused in Photo Mode
        if (code === 'KeyP' || k === 'p') this.hooks.onTogglePhotoMode?.();
        else if (code === 'KeyH' || k === 'h') this.hooks.onToggleCleanHud?.();
        // Driving one-shot hotkeys
        if (this.enabled) {
          if (code === 'KeyT' || k === 't') this.hooks.onToggleEsp?.();
          else if (code === 'KeyC' || k === 'c') this.hooks.onCycleCamera?.();
          else if (code === 'KeyV' || k === 'v') this.hooks.onToggleOrbit?.();
          else if (code === 'KeyL' || k === 'l') this.hooks.onCycleWeather?.();
          else if (code === 'KeyR' || k === 'r') this.hooks.onRestart?.();
          else if (code === 'KeyM' || k === 'm') this.hooks.onToggleMute?.();
          else if (code === 'Escape' || code === 'KeyG' || k === 'g') this.hooks.onOpenGarage?.();
        }
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  _buildTouchControls() {
    const wrap = document.createElement('div');
    wrap.className = 'touch-controls is-hidden';

    const leftPad = document.createElement('div');
    leftPad.className = 'touch-group';
    const rightPad = document.createElement('div');
    rightPad.className = 'touch-group touch-group-right';

    const bindBtn = (cls, label, key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `touch-btn ${cls}`;
      btn.textContent = label;
      const pointerIds = new Set();

      const updateState = () => {
        const active = pointerIds.size > 0;
        this.touchState[key] = active;
        btn.classList.toggle('is-pressed', active);
      };

      const onDown = (e) => {
        e.preventDefault();
        pointerIds.add(e.pointerId);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unavailable
        }
        updateState();
      };

      const onUpOrCancel = (e) => {
        e.preventDefault();
        pointerIds.delete(e.pointerId);
        updateState();
      };

      btn.addEventListener('pointerdown', onDown);
      btn.addEventListener('pointerup', onUpOrCancel);
      btn.addEventListener('pointercancel', onUpOrCancel);
      btn.addEventListener('lostpointercapture', onUpOrCancel);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      return btn;
    };

    leftPad.appendChild(bindBtn('btn-left', '◀', 'left'));
    leftPad.appendChild(bindBtn('btn-right', '▶', 'right'));

    rightPad.appendChild(bindBtn('btn-boost', 'TURBO', 'boost'));
    rightPad.appendChild(bindBtn('btn-brake', 'FRENO', 'brake'));
    rightPad.appendChild(bindBtn('btn-drift-brake', 'DRIFT', 'driftBrake'));
    rightPad.appendChild(bindBtn('btn-gas', 'GAS', 'gas'));

    wrap.appendChild(leftPad);
    wrap.appendChild(rightPad);
    return wrap;
  }

  getInput() {
    if (!this.enabled) {
      return {
        throttle: 0,
        brake: 0,
        steer: 0,
        drift: false,
        handbrake: false,
        boost: false,
      };
    }

    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchState.gas;
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchState.brake;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchState.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchState.right;
    const handbrake = this.keys.has('Space') || this.touchState.driftBrake;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchState.boost;

    let steer = 0;
    if (left) steer -= 1;
    if (right) steer += 1;

    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer,
      drift: handbrake,
      handbrake,
      boost,
    };
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.touchContainer.remove();
  }
}
