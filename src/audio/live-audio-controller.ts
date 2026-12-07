import type { LiveAudioTrackMeta } from '../types/app';
import type { AudioTrackPayload } from '../types/webview';

const bundledTracks = import.meta.glob('../assets/audio/*.{mp3,wav,ogg,m4a,aac,flac}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export interface BundledTrackEntry {
  url: string;
  fileName: string;
  title: string;
}

function formatBundledTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const withoutIndex = withoutExt.replace(/^\d+\s*-\s*/, '');
  const cleaned = withoutIndex.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Live Track';
}

export function getBundledPlaylist(): BundledTrackEntry[] {
  return Object.entries(bundledTracks)
    .map(([rawPath, url]) => {
      const fileName = rawPath.split('/').pop() ?? 'live-track.mp3';
      return {
        url,
        fileName,
        title: formatBundledTitle(fileName),
      };
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { numeric: true }));
}

export function getBundledDefaultTrack(): BundledTrackEntry | null {
  return getBundledPlaylist()[0] ?? null;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Manages live MP3 audio playback, Web Audio FFT spectrum analysis,
 * and an optional real-time studio ambient synth fallback.
 */
export class LiveAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private currentObjectUrl: string | null = null;
  private freqBins = new Uint8Array(32);

  // Ambient live synth nodes
  private ambientTimer: number | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientGain: GainNode | null = null;
  private ambientPlaying = false;

  private volume = 0.72;
  private loop = true;
  private activeSourceKind: LiveAudioTrackMeta['sourceKind'] = 'ambient';

  attachAudioElement(el: HTMLAudioElement | null): void {
    if (!el || this.audioEl === el) return;
    this.audioEl = el;
    el.loop = this.loop;
    el.crossOrigin = 'anonymous';
    el.volume = 1; // Volume controlled by GainNode when graph is connected
  }

  private ensureGraph(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.audioEl && !this.mediaSource && this.analyser) {
      try {
        this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.analyser);
      } catch {
        // Already attached or unsupported environment
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    } else if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
  }

  setLoop(enabled: boolean): void {
    this.loop = enabled;
    if (this.audioEl) {
      this.audioEl.loop = enabled;
    }
  }

  loadFromPayload(payload: AudioTrackPayload, sourceKind: 'custom' | 'bundled' = 'custom'): string {
    this.stopAmbient();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    const rawBytes = new Uint8Array(payload.bytes.byteLength);
    rawBytes.set(payload.bytes);
    const blob = new Blob([rawBytes.buffer], {
      type: payload.mimeType || 'audio/mpeg',
    });
    const url = URL.createObjectURL(blob);
    this.currentObjectUrl = url;
    this.activeSourceKind = sourceKind;
    if (this.audioEl) {
      this.audioEl.src = url;
      this.audioEl.load();
    }
    return url;
  }

  loadFromUrl(url: string, sourceKind: 'bundled' | 'custom' = 'bundled'): void {
    this.stopAmbient();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    this.activeSourceKind = sourceKind;
    if (this.audioEl) {
      this.audioEl.src = url;
      this.audioEl.load();
    }
  }

  async playTrack(): Promise<boolean> {
    this.ensureGraph();
    if (this.activeSourceKind === 'ambient') {
      return this.startAmbient();
    }
    if (!this.audioEl || !this.audioEl.src) return false;
    this.stopAmbient();
    try {
      await this.audioEl.play();
      return true;
    } catch {
      return false;
    }
  }

  pause(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    this.stopAmbient();
  }

  seek(timeSec: number): void {
    if (!this.audioEl || !Number.isFinite(timeSec)) return;
    const duration = this.audioEl.duration;
    if (Number.isFinite(duration) && duration > 0) {
      this.audioEl.currentTime = Math.max(0, Math.min(duration, timeSec));
    }
  }

  useAmbientMode(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    this.activeSourceKind = 'ambient';
  }

  private startAmbient(): boolean {
    if (!this.ensureGraph() || !this.ctx || !this.analyser) return false;
    if (this.ambientPlaying) return true;

    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 1.4;

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    padGain.gain.exponentialRampToValueAtTime(0.24, ctx.currentTime + 0.8);

    filter.connect(padGain);
    padGain.connect(this.analyser);

    // Warm Fmaj9 -> Dm9 studio chord frequencies
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [146.83, 174.61, 220.0, 261.63, 329.63],
    ];
    let chordIdx = 0;

    const oscs = chords[0]!.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 2) * 5;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    this.ambientOscs = oscs;
    this.ambientGain = padGain;
    this.ambientPlaying = true;

    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.ambientPlaying) return;
      chordIdx = (chordIdx + 1) % chords.length;
      const next = chords[chordIdx]!;
      const t = this.ctx.currentTime;
      this.ambientOscs.forEach((osc, idx) => {
        osc.frequency.setTargetAtTime(next[idx] ?? 220, t, 0.9);
      });
      filter.frequency.setTargetAtTime(chordIdx === 0 ? 740 : 520, t, 1.1);
    }, 4500);

    return true;
  }

  private stopAmbient(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    const oscs = this.ambientOscs;
    const g = this.ambientGain;
    this.ambientOscs = [];
    this.ambientGain = null;
    this.ambientPlaying = false;

    if (this.ctx && g) {
      const t = this.ctx.currentTime;
      try {
        g.gain.setTargetAtTime(0.0001, t, 0.06);
      } catch {
        // Ignore ramp error on teardown
      }
      window.setTimeout(() => {
        oscs.forEach((osc) => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Already stopped
          }
        });
        try {
          g.disconnect();
        } catch {
          // Ignore
        }
      }, 180);
    } else {
      oscs.forEach((osc) => {
        try {
          osc.stop();
        } catch {
          // Ignore
        }
      });
    }
  }

  /**
   * Sample normalized spectrum levels [0..1] for live equalizer visualization.
   */
  sampleSpectrum(barCount = 24): { bars: number[]; bassEnergy: number } {
    if (!this.analyser) {
      return { bars: new Array(barCount).fill(0.08), bassEnergy: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    const bars: number[] = [];
    const usableBins = Math.max(1, Math.min(this.freqBins.length, 28));
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.min(
        usableBins - 1,
        Math.floor((i / barCount) * usableBins)
      );
      const val = (this.freqBins[binIdx] ?? 0) / 255;
      bars.push(Math.max(0.06, Math.min(1, val)));
    }
    const bassEnergy =
      ((this.freqBins[0] ?? 0) + (this.freqBins[1] ?? 0) + (this.freqBins[2] ?? 0)) /
      (3 * 255);
    return { bars, bassEnergy };
  }

  dispose(): void {
    this.pause();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
