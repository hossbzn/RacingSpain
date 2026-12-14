import { captureWebglSnapshot, shareOrDownloadCard } from './shareCard.js';

export class ClipStudioController {
  constructor(rootEl, hooks = {}) {
    this.root = rootEl;
    this.hooks = hooks;
    this.photoActive = false;
    this.cleanHud = false;
    this.verticalGuide = false;
    this.recording = false;
    this.recorder = null;
    this.recordedChunks = [];
    this.recStartTs = 0;
    this.recTimerId = null;

    this._buildDom();
  }

  _buildDom() {
    this.guideEl = document.createElement('div');
    this.guideEl.className = 'clip-vertical-guide is-hidden';
    this.guideEl.innerHTML = `
      <div class="clip-guide-shade left"></div>
      <div class="clip-guide-frame">
        <span class="clip-guide-tag">TIKTOK · REELS · SHORTS 9:16</span>
      </div>
      <div class="clip-guide-shade right"></div>
    `;

    this.recPillEl = document.createElement('button');
    this.recPillEl.type = 'button';
    this.recPillEl.className = 'clip-rec-pill is-hidden';
    this.recPillEl.innerHTML = `<i></i><span data-rec-time>REC 00:00</span>`;
    this.recPillEl.addEventListener('click', () => this.hooks.onToggleRecord?.());

    this.restoreHudBtn = document.createElement('button');
    this.restoreHudBtn.type = 'button';
    this.restoreHudBtn.className = 'hud-clean-restore is-hidden';
    this.restoreHudBtn.textContent = '👁️ Mostrar HUD [H]';
    this.restoreHudBtn.addEventListener('click', () => this.hooks.onToggleCleanHud?.());

    this.dockEl = document.createElement('div');
    this.dockEl.className = 'clip-studio-dock is-hidden';
    this.dockEl.innerHTML = `
      <div class="clip-dock-row">
        <span class="clip-dock-title">🎬 STUDIO CLIP & FOTO</span>
        <span class="clip-dock-hint">Arrastra cámara libre · Rueda para zoom</span>
        <span class="clip-dock-status is-hidden" data-ref="status"></span>
      </div>
      <div class="clip-dock-actions">
        <button type="button" class="pill-btn" data-clip-act="guide" data-ref="guideBtn">📱 Guía 9:16</button>
        <button type="button" class="pill-btn" data-clip-act="hud" data-ref="hudBtn">👁️ HUD Limpio [H]</button>
        <button type="button" class="pill-btn accent" data-clip-act="snap">📸 Capturar PNG</button>
        <button type="button" class="pill-btn rec-btn" data-clip-act="rec" data-ref="recBtn">🔴 Grabar Clip</button>
        <button type="button" class="pill-btn ghost" data-clip-act="close">▶ Reanudar [P]</button>
      </div>
    `;

    this.dockEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-clip-act]');
      if (!btn) return;
      const act = btn.dataset.clipAct;
      if (act === 'guide') this.toggleVerticalGuide();
      else if (act === 'hud') this.hooks.onToggleCleanHud?.();
      else if (act === 'snap') this.hooks.onSnapPhoto?.();
      else if (act === 'rec') this.hooks.onToggleRecord?.();
      else if (act === 'close') this.hooks.onClosePhotoMode?.();
    });

    this.root.appendChild(this.guideEl);
    this.root.appendChild(this.recPillEl);
    this.root.appendChild(this.restoreHudBtn);
    this.root.appendChild(this.dockEl);

    this.statusEl = this.dockEl.querySelector('[data-ref="status"]');
    this.guideBtn = this.dockEl.querySelector('[data-ref="guideBtn"]');
    this.hudBtn = this.dockEl.querySelector('[data-ref="hudBtn"]');
    this.recBtn = this.dockEl.querySelector('[data-ref="recBtn"]');
    this.recTimeSpan = this.recPillEl.querySelector('[data-rec-time]');
  }

  setPhotoActive(active) {
    this.photoActive = Boolean(active);
    this.dockEl.classList.toggle('is-hidden', !this.photoActive);
    this._syncButtons();
  }

  setCleanHud(clean) {
    this.cleanHud = Boolean(clean);
    this.restoreHudBtn.classList.toggle('is-hidden', !this.cleanHud || this.photoActive);
    this._syncButtons();
  }

  toggleVerticalGuide(force) {
    this.verticalGuide = typeof force === 'boolean' ? force : !this.verticalGuide;
    this.guideEl.classList.toggle('is-hidden', !this.verticalGuide);
    this._syncButtons();
    return this.verticalGuide;
  }

  resetAll() {
    if (this.recording) this.stopRecording();
    this.setPhotoActive(false);
    this.setCleanHud(false);
    this.toggleVerticalGuide(false);
  }

  showStatus(msg) {
    if (!this.statusEl) return;
    if (!msg) {
      this.statusEl.classList.add('is-hidden');
      return;
    }
    this.statusEl.textContent = msg;
    this.statusEl.classList.remove('is-hidden');
    clearTimeout(this._statusTimeout);
    this._statusTimeout = setTimeout(() => {
      this.statusEl?.classList.add('is-hidden');
    }, 3000);
  }

  async snapPhoto(renderer, renderFn) {
    const prevGuide = this.verticalGuide;
    const prevDockHidden = this.dockEl.classList.contains('is-hidden');
    this.dockEl.classList.add('is-hidden');
    this.guideEl.classList.add('is-hidden');
    this.restoreHudBtn.classList.add('is-hidden');

    const dataUrl = captureWebglSnapshot(renderer, renderFn);

    if (prevGuide) this.guideEl.classList.remove('is-hidden');
    if (!prevDockHidden) this.dockEl.classList.remove('is-hidden');
    if (this.cleanHud && !this.photoActive) this.restoreHudBtn.classList.remove('is-hidden');

    if (!dataUrl) {
      this.showStatus('No se pudo capturar la escena');
      return null;
    }

    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await shareOrDownloadCard({
      blob,
      filename: `arrabassada_foto_${Date.now()}.png`,
      title: 'Racing Spain · La Arrabassada',
      text: 'Foto en la BP-1417 (Barcelona) · Racing Spain',
    });
    this.showStatus('📸 Foto PNG guardada');
    return dataUrl;
  }

  toggleRecording(canvas) {
    if (this.recording) {
      this.stopRecording();
      return false;
    }
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      this.showStatus('Grabación WebM no soportada aquí');
      return false;
    }

    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';

    try {
      const stream = canvas.captureStream(60);
      this.recordedChunks = [];
      this.recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      this.recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      this.recorder.onstop = () => {
        if (this.recordedChunks.length > 0) {
          const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `arrabassada_clip_${Date.now()}.webm`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          this.showStatus('🎥 Clip .webm guardado');
        }
        this.recordedChunks = [];
        stream.getTracks().forEach((t) => t.stop());
      };

      this.recorder.start(250);
      this.recording = true;
      this.recStartTs = Date.now();
      this.recPillEl.classList.remove('is-hidden');
      this._updateRecTime();
      this.recTimerId = setInterval(() => this._updateRecTime(), 500);
      this._syncButtons();
      return true;
    } catch {
      this.showStatus('Error al iniciar grabación');
      return false;
    }
  }

  stopRecording() {
    this.recording = false;
    clearInterval(this.recTimerId);
    this.recPillEl.classList.add('is-hidden');
    this._syncButtons();
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
  }

  _updateRecTime() {
    if (!this.recTimeSpan) return;
    const sec = Math.max(0, Math.floor((Date.now() - this.recStartTs) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    this.recTimeSpan.textContent = `REC ${mm}:${ss}`;
  }

  _syncButtons() {
    this.guideBtn?.classList.toggle('is-active', this.verticalGuide);
    this.hudBtn?.classList.toggle('is-active', this.cleanHud);
    if (this.recBtn) {
      this.recBtn.classList.toggle('is-recording', this.recording);
      this.recBtn.textContent = this.recording ? '⏹ Parar Clip' : '🔴 Grabar Clip';
    }
  }

  dispose() {
    this.resetAll();
    this.guideEl.remove();
    this.recPillEl.remove();
    this.restoreHudBtn.remove();
    this.dockEl.remove();
  }
}
