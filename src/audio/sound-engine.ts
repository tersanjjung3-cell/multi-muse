export type SfxKind =
  | 'hover'
  | 'swipe'
  | 'click'
  | 'primary'
  | 'toggleOn'
  | 'toggleOff'
  | 'tab'
  | 'modalOpen'
  | 'modalClose'
  | 'send'
  | 'success'
  | 'notify'
  | 'error';

const INTERACTIVE_SELECTOR =
  '[data-sfx], button, a, select, input, label, [role="button"], .card-3d, [draggable="true"]';

class AppleSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.7;
  private lastPlayedAt: Partial<Record<SfxKind, number>> = {};
  private listenersInstalled = false;

  setConfig(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.7));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume * 0.55 : 0,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 12;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.06;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume * 0.55 : 0;

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Browser autoplay policy until user gesture
      });
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    return buf;
  }

  private shouldThrottle(kind: SfxKind, minIntervalMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt[kind] ?? 0;
    if (now - prev < minIntervalMs) return true;
    this.lastPlayedAt[kind] = now;
    return false;
  }

  private playTone(options: {
    type?: OscillatorType;
    startFreq: number;
    endFreq: number;
    durationSec: number;
    gain: number;
    delaySec?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const startAt = ctx.currentTime + (options.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(options.startFreq, startAt);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(24, options.endFreq),
      startAt + options.durationSec
    );

    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(options.gain, startAt + Math.min(0.004, options.durationSec * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + options.durationSec);

    osc.connect(g);
    g.connect(master);

    osc.start(startAt);
    osc.stop(startAt + options.durationSec + 0.01);
  }

  private playAirClick(centerFreq: number, q: number, durationSec: number, gain: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(q, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);

    src.start(now);
    src.stop(now + durationSec + 0.01);
  }

  play(kind: SfxKind): void {
    if (!this.enabled || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    switch (kind) {
      case 'hover': {
        if (this.shouldThrottle('hover', 65)) return;
        this.playTone({
          type: 'sine',
          startFreq: 2450,
          endFreq: 3150,
          durationSec: 0.018,
          gain: 0.032,
        });
        this.playAirClick(4200, 3.5, 0.014, 0.025);
        break;
      }
      case 'swipe': {
        if (this.shouldThrottle('swipe', 36)) return;
        this.playTone({
          type: 'sine',
          startFreq: 1320,
          endFreq: 760,
          durationSec: 0.012,
          gain: 0.065,
        });
        this.playAirClick(2800, 2.8, 0.012, 0.055);
        break;
      }
      case 'click': {
        if (this.shouldThrottle('click', 25)) return;
        // Apple trackpad Taptic body + crisp transient
        this.playTone({
          type: 'sine',
          startFreq: 210,
          endFreq: 74,
          durationSec: 0.024,
          gain: 0.16,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 2600,
          endFreq: 1350,
          durationSec: 0.009,
          gain: 0.055,
        });
        break;
      }
      case 'primary': {
        if (this.shouldThrottle('primary', 35)) return;
        this.playTone({
          type: 'sine',
          startFreq: 310,
          endFreq: 620,
          durationSec: 0.028,
          gain: 0.14,
        });
        this.playTone({
          type: 'sine',
          startFreq: 185,
          endFreq: 85,
          durationSec: 0.024,
          gain: 0.14,
        });
        this.playAirClick(3200, 2.2, 0.016, 0.045);
        break;
      }
      case 'toggleOn': {
        this.playTone({
          type: 'sine',
          startFreq: 520,
          endFreq: 840,
          durationSec: 0.032,
          gain: 0.11,
        });
        this.playTone({
          type: 'sine',
          startFreq: 840,
          endFreq: 1120,
          durationSec: 0.036,
          gain: 0.075,
          delaySec: 0.016,
        });
        break;
      }
      case 'toggleOff': {
        this.playTone({
          type: 'sine',
          startFreq: 620,
          endFreq: 390,
          durationSec: 0.03,
          gain: 0.1,
        });
        break;
      }
      case 'tab': {
        if (this.shouldThrottle('tab', 45)) return;
        this.playTone({
          type: 'sine',
          startFreq: 420,
          endFreq: 640,
          durationSec: 0.028,
          gain: 0.095,
        });
        this.playAirClick(3600, 2.5, 0.02, 0.04);
        break;
      }
      case 'modalOpen': {
        this.playTone({
          type: 'sine',
          startFreq: 280,
          endFreq: 560,
          durationSec: 0.055,
          gain: 0.09,
        });
        this.playTone({
          type: 'sine',
          startFreq: 560,
          endFreq: 840,
          durationSec: 0.06,
          gain: 0.055,
          delaySec: 0.02,
        });
        break;
      }
      case 'modalClose': {
        this.playTone({
          type: 'sine',
          startFreq: 520,
          endFreq: 250,
          durationSec: 0.048,
          gain: 0.085,
        });
        break;
      }
      case 'send': {
        this.playTone({
          type: 'sine',
          startFreq: 587.33,
          endFreq: 610,
          durationSec: 0.065,
          gain: 0.1,
        });
        this.playTone({
          type: 'sine',
          startFreq: 880,
          endFreq: 888,
          durationSec: 0.09,
          gain: 0.09,
          delaySec: 0.045,
        });
        break;
      }
      case 'success': {
        this.playTone({
          type: 'sine',
          startFreq: 523.25,
          endFreq: 523.25,
          durationSec: 0.09,
          gain: 0.09,
        });
        this.playTone({
          type: 'sine',
          startFreq: 659.25,
          endFreq: 659.25,
          durationSec: 0.11,
          gain: 0.08,
          delaySec: 0.045,
        });
        this.playTone({
          type: 'sine',
          startFreq: 783.99,
          endFreq: 783.99,
          durationSec: 0.15,
          gain: 0.08,
          delaySec: 0.09,
        });
        break;
      }
      case 'notify': {
        this.playTone({
          type: 'sine',
          startFreq: 659.25,
          endFreq: 659.25,
          durationSec: 0.085,
          gain: 0.075,
        });
        this.playTone({
          type: 'sine',
          startFreq: 987.77,
          endFreq: 987.77,
          durationSec: 0.13,
          gain: 0.065,
          delaySec: 0.055,
        });
        break;
      }
      case 'error': {
        this.playTone({
          type: 'triangle',
          startFreq: 220,
          endFreq: 160,
          durationSec: 0.045,
          gain: 0.11,
        });
        this.playTone({
          type: 'triangle',
          startFreq: 170,
          endFreq: 120,
          durationSec: 0.055,
          gain: 0.1,
          delaySec: 0.065,
        });
        break;
      }
    }
  }

  /**
   * Wire lightweight delegated hover, swipe/scrub, and click acoustics across the app.
   */
  installGlobalListeners(): () => void {
    if (this.listenersInstalled || typeof document === 'undefined') {
      return () => {};
    }
    this.listenersInstalled = true;

    let lastHovered: Element | null = null;
    let lastSwipeX = 0;
    let lastSwipeY = 0;

    const findInteractive = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof Element)) return null;
      const el = target.closest(INTERACTIVE_SELECTOR);
      if (!(el instanceof HTMLElement)) return null;
      if (el.hasAttribute('data-no-sfx')) return null;
      if (el instanceof HTMLButtonElement && el.disabled) return null;
      return el;
    };

    const handleFirstGesture = () => {
      this.ensureContext();
    };

    const handlePointerOver = (e: PointerEvent) => {
      const el = findInteractive(e.target);
      if (!el) {
        lastHovered = null;
        return;
      }
      if (el === lastHovered) return;
      lastHovered = el;
      if (el.hasAttribute('data-no-hover-sfx')) return;
      this.play('hover');
    };

    const handlePointerDown = (e: PointerEvent) => {
      this.ensureContext();
      lastSwipeX = e.clientX;
      lastSwipeY = e.clientY;
      const el = findInteractive(e.target);
      if (!el) return;
      if (el instanceof HTMLInputElement && el.type === 'checkbox') return;
      const customKind = el.dataset.sfx as SfxKind | undefined;
      if (customKind) {
        this.play(customKind);
        return;
      }
      if (el.tagName === 'SELECT') {
        this.play('tab');
        return;
      }
      this.play('click');
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const swipeZone = e.target.closest('[data-sfx-swipe], .card-3d');
      if (!swipeZone) return;
      const dx = e.clientX - lastSwipeX;
      const dy = e.clientY - lastSwipeY;
      const dist = Math.hypot(dx, dy);
      if (dist >= 68) {
        lastSwipeX = e.clientX;
        lastSwipeY = e.clientY;
        // Subtle Apple brush/swipe detent when sweeping across 3D cards or swipeable surfaces
        if (e.buttons > 0 || swipeZone.hasAttribute('data-sfx-swipe')) {
          this.play('swipe');
        }
      }
    };

    const handleInput = (e: Event) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'range') {
        this.play('swipe');
      }
    };

    const handleChange = (e: Event) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'checkbox') {
        if (e.target.hasAttribute('data-no-sfx')) return;
        this.play(e.target.checked ? 'toggleOn' : 'toggleOff');
      }
    };

    const handleDragEnter = (e: DragEvent) => {
      if (e.target instanceof Element && e.target.closest('[data-sfx-dropzone]')) {
        this.play('swipe');
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('input', handleInput, { passive: true });
    document.addEventListener('change', handleChange, { passive: true });
    document.addEventListener('dragenter', handleDragEnter, { passive: true });

    return () => {
      this.listenersInstalled = false;
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('input', handleInput);
      document.removeEventListener('change', handleChange);
      document.removeEventListener('dragenter', handleDragEnter);
    };
  }
}

export const soundEngine = new AppleSoundEngine();
