import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Disc3,
  ListMusic,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  formatAudioTime,
  getBundledPlaylist,
  LiveAudioController,
} from '../audio/live-audio-controller';
import { soundEngine } from '../audio/sound-engine';
import type { LiveAudioTrackMeta } from '../types/app';
import type { AudioTrackPayload } from '../types/webview';
import { Tilt3DCard } from './Tilt3DCard';

const ALLOWED_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i;

interface PlaylistTrack extends LiveAudioTrackMeta {
  url?: string;
  payload?: AudioTrackPayload;
}

function buildInitialPlaylist(): PlaylistTrack[] {
  const bundled = getBundledPlaylist();
  return bundled.map((entry, idx) => ({
    id: `bundled-${idx}-${entry.fileName}`,
    title: entry.title,
    artist: `Track ${idx + 1} · Live Playlist`,
    fileName: entry.fileName,
    mimeType: 'audio/mpeg',
    sourceKind: 'bundled',
    url: entry.url,
  }));
}

export function LiveMusicPlayer() {
  const controllerRef = useRef<LiveAudioController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new LiveAudioController();
  }
  const controller = controllerRef.current;

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userPausedRef = useRef(false);

  const [playlist, setPlaylist] = useState<PlaylistTrack[]>(() => buildInitialPlaylist());
  const [activeIndex, setActiveIndex] = useState(0);
  const [ambientActive, setAmbientActive] = useState(() => buildInitialPlaylist().length === 0);

  const [expanded, setExpanded] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopOne, setLoopOne] = useState(false);
  const [volume, setVolume] = useState(0.68);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dragHover, setDragHover] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [spectrum, setSpectrum] = useState<number[]>(() => new Array(24).fill(0.08));
  const [bassEnergy, setBassEnergy] = useState(0);

  const currentTrack: LiveAudioTrackMeta = ambientActive || playlist.length === 0
    ? {
        id: 'ambient-studio',
        title: 'Studio Ambient Live',
        artist: 'Apple Studio Synth Pad',
        fileName: '',
        mimeType: 'audio/mpeg',
        sourceKind: 'ambient',
      }
    : playlist[activeIndex] ?? playlist[0]!;

  const playlistRef = useRef(playlist);
  playlistRef.current = playlist;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const loopOneRef = useRef(loopOne);
  loopOneRef.current = loopOne;
  const ambientActiveRef = useRef(ambientActive);
  ambientActiveRef.current = ambientActive;

  const loadAndPlayTrack = useCallback(
    async (targetTrack: PlaylistTrack, autoPlay = true): Promise<boolean> => {
      setStatusError(null);
      setCurrentTime(0);
      setDuration(0);
      setAmbientActive(false);

      if (targetTrack.payload) {
        controller.loadFromPayload(targetTrack.payload, 'custom');
      } else if (targetTrack.url) {
        controller.loadFromUrl(targetTrack.url, 'bundled');
      } else {
        return false;
      }

      if (!autoPlay) return false;
      const ok = await controller.playTrack();
      if (ok) {
        userPausedRef.current = false;
        setIsPlaying(true);
      }
      return ok;
    },
    [controller]
  );

  const selectTrackByIndex = useCallback(
    async (nextIndex: number, autoPlay = true) => {
      const list = playlistRef.current;
      if (list.length === 0) return;
      const normalized = ((nextIndex % list.length) + list.length) % list.length;
      setActiveIndex(normalized);
      const target = list[normalized];
      if (target) {
        await loadAndPlayTrack(target, autoPlay);
      }
    },
    [loadAndPlayTrack]
  );

  // Mount audio element, load saved custom track or bundled playlist, and auto-start live
  useEffect(() => {
    const el = audioElRef.current;
    if (!el) return;
    controller.attachAudioElement(el);
    controller.setLoop(loopOneRef.current);

    let cancelled = false;
    let gestureRetryCleanup: (() => void) | null = null;

    const attachAutoplayUnlock = () => {
      const retryOnGesture = () => {
        gestureRetryCleanup?.();
        gestureRetryCleanup = null;
        if (cancelled || userPausedRef.current) return;
        void controller.playTrack().then((ok) => {
          if (!cancelled && ok) setIsPlaying(true);
        });
      };
      window.addEventListener('pointerdown', retryOnGesture, { once: true, passive: true });
      window.addEventListener('keydown', retryOnGesture, { once: true, passive: true });
      gestureRetryCleanup = () => {
        window.removeEventListener('pointerdown', retryOnGesture);
        window.removeEventListener('keydown', retryOnGesture);
      };
    };

    async function initTrack() {
      let initialList = buildInitialPlaylist();
      if (window.multiMuse) {
        const saved = await window.multiMuse.loadSavedAudioTrack();
        if (!cancelled && saved) {
          const customTrack: PlaylistTrack = {
            id: `custom-${saved.fileName}`,
            title: saved.title,
            artist: 'MP3 Kustom • Tersimpan',
            fileName: saved.fileName,
            mimeType: saved.mimeType,
            sourceKind: 'custom',
            payload: saved,
          };
          initialList = [customTrack, ...initialList];
          setPlaylist(initialList);
          setActiveIndex(0);
        }
      }

      if (cancelled) return;
      const first = initialList[0];
      if (first) {
        const ok = await loadAndPlayTrack(first, true);
        if (!cancelled && !ok) {
          attachAutoplayUnlock();
        }
      } else {
        controller.useAmbientMode();
      }
    }
    void initTrack();

    const onTimeUpdate = () => setCurrentTime(el.currentTime || 0);
    const onLoadedMeta = () => setDuration(el.duration || 0);
    const onEnded = () => {
      if (loopOneRef.current) return;
      const list = playlistRef.current;
      if (list.length > 0) {
        void selectTrackByIndex(activeIndexRef.current + 1, true);
      } else {
        setIsPlaying(false);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      if (!ambientActiveRef.current) {
        setIsPlaying(false);
      }
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMeta);
    el.addEventListener('durationchange', onLoadedMeta);
    el.addEventListener('ended', onEnded);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);

    return () => {
      cancelled = true;
      gestureRetryCleanup?.();
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMeta);
      el.removeEventListener('durationchange', onLoadedMeta);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
    };
  }, [controller, loadAndPlayTrack, selectTrackByIndex]);

  useEffect(() => {
    return () => {
      controller.dispose();
    };
  }, [controller]);

  useEffect(() => {
    controller.setVolume(muted ? 0 : volume);
  }, [controller, muted, volume]);

  useEffect(() => {
    controller.setLoop(loopOne);
  }, [controller, loopOne]);

  // Live 60fps spectrum analyzer loop while playing
  useEffect(() => {
    if (!isPlaying) {
      setSpectrum(new Array(24).fill(0.08));
      setBassEnergy(0);
      return;
    }

    let rafId = 0;
    let lastTick = 0;
    const step = (now: number) => {
      if (now - lastTick >= 33) {
        lastTick = now;
        const sample = controller.sampleSpectrum(24);
        setSpectrum(sample.bars);
        setBassEnergy(sample.bassEnergy);
      }
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [controller, isPlaying]);

  const togglePlay = useCallback(async () => {
    setStatusError(null);
    if (isPlaying) {
      userPausedRef.current = true;
      controller.pause();
      setIsPlaying(false);
      return;
    }
    userPausedRef.current = false;
    const ok = await controller.playTrack();
    if (ok) {
      setIsPlaying(true);
    } else {
      setStatusError('Tidak bisa memutar audio. Pilih file MP3 yang valid.');
      soundEngine.play('error');
    }
  }, [controller, isPlaying]);

  const addAndPlayCustomPayload = useCallback(
    async (payload: AudioTrackPayload) => {
      const customTrack: PlaylistTrack = {
        id: `custom-${Date.now()}`,
        title: payload.title,
        artist: 'MP3 Kustom • Tersimpan',
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        sourceKind: 'custom',
        payload,
      };
      setPlaylist((prev) => {
        const withoutOldCustom = prev.filter((t) => t.sourceKind !== 'custom');
        return [customTrack, ...withoutOldCustom];
      });
      setActiveIndex(0);
      const ok = await loadAndPlayTrack(customTrack, true);
      if (ok) soundEngine.play('success');
    },
    [loadAndPlayTrack]
  );

  const loadUserFile = useCallback(
    async (file: File) => {
      setStatusError(null);
      if (!ALLOWED_EXT_REGEX.test(file.name) && !file.type.startsWith('audio/')) {
        setStatusError('Format file harus audio (.mp3, .wav, .m4a, .ogg, .flac).');
        soundEngine.play('error');
        return;
      }
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let payload: AudioTrackPayload = {
        title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Live MP3',
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        bytes,
      };

      if (window.multiMuse) {
        try {
          const saved = await window.multiMuse.saveAudioTrack({
            fileName: payload.fileName,
            mimeType: payload.mimeType,
            bytes: payload.bytes,
          });
          if (saved) payload = saved;
        } catch (err) {
          setStatusError(
            err instanceof Error ? err.message : 'Gagal menyimpan file MP3.'
          );
          soundEngine.play('error');
          return;
        }
      }

      await addAndPlayCustomPayload(payload);
    },
    [addAndPlayCustomPayload]
  );

  const handlePickAudio = useCallback(async () => {
    setStatusError(null);
    if (window.multiMuse) {
      try {
        const picked = await window.multiMuse.pickAudioFile();
        if (!picked) return;
        await addAndPlayCustomPayload(picked);
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'Gagal membuka file audio.');
        soundEngine.play('error');
      }
      return;
    }
    fileInputRef.current?.click();
  }, [addAndPlayCustomPayload]);

  const handleSwitchAmbient = useCallback(async () => {
    setStatusError(null);
    userPausedRef.current = false;
    controller.useAmbientMode();
    setAmbientActive(true);
    setCurrentTime(0);
    setDuration(0);
    const ok = await controller.playTrack();
    setIsPlaying(ok);
    if (ok) soundEngine.play('tab');
  }, [controller]);

  const handleClearCustom = useCallback(async () => {
    if (window.multiMuse) {
      await window.multiMuse.clearSavedAudioTrack();
    }
    const baseList = buildInitialPlaylist();
    setPlaylist(baseList);
    setActiveIndex(0);
    if (baseList[0]) {
      await loadAndPlayTrack(baseList[0], isPlaying);
    } else {
      controller.pause();
      setIsPlaying(false);
      setAmbientActive(true);
      controller.useAmbientMode();
    }
    soundEngine.play('modalClose');
  }, [controller, isPlaying, loadAndPlayTrack]);

  const hasCustomTrack = playlist.some((t) => t.sourceKind === 'custom');
  const remaining = duration > 0 ? Math.max(0, duration - currentTime) : 0;

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragHover(true);
      }}
      onDragLeave={() => setDragHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragHover(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
          void loadUserFile(file);
        }
      }}
    >
      <audio ref={audioElRef} preload="auto" className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void loadUserFile(file);
          e.target.value = '';
        }}
      />

      {/* Dynamic Island Live Pill inside TopBar */}
      <div
        className={`h-8 rounded-full border pl-1.5 pr-2 flex items-center gap-1.5 transition-all duration-300 ${
          dragHover ? 'ring-2 ring-orange-500 scale-105' : ''
        }`}
        style={{
          backgroundColor: isPlaying ? '#10131c' : 'var(--bg-elevated)',
          borderColor: isPlaying
            ? 'rgba(249, 115, 22, 0.45)'
            : 'var(--border-subtle)',
          color: isPlaying ? '#f8fafc' : 'var(--text-primary)',
          boxShadow: isPlaying
            ? '0 8px 24px -6px rgba(249, 115, 22, 0.35)'
            : undefined,
        }}
      >
        <button
          type="button"
          onClick={() => void togglePlay()}
          data-sfx="primary"
          title={isPlaying ? 'Pause Live MP3' : 'Putar Live MP3'}
          className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer btn-apple"
          style={{
            background: isPlaying
              ? 'linear-gradient(135deg, #f97316, #ec4899 60%, #8b5cf6)'
              : 'var(--accent-soft)',
            color: isPlaying ? '#ffffff' : 'var(--accent)',
          }}
        >
          {isPlaying ? (
            <Pause className="w-2.5 h-2.5 fill-current" />
          ) : (
            <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
          )}
        </button>

        {/* Mini 5-bar live equalizer */}
        <div className="flex items-end gap-[2px] h-3.5 shrink-0" aria-hidden="true">
          {[1, 4, 8, 12, 16].map((bin, idx) => {
            const level = isPlaying ? Math.max(0.22, spectrum[bin] ?? 0.3) : 0.22;
            return (
              <span
                key={idx}
                className="w-[2px] rounded-full transition-transform duration-75"
                style={{
                  height: '12px',
                  transform: `scaleY(${level})`,
                  transformOrigin: 'bottom',
                  background: isPlaying
                    ? 'linear-gradient(to top, #f97316, #a855f7)'
                    : 'var(--text-muted)',
                }}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.play(expanded ? 'modalClose' : 'modalOpen');
            setExpanded((v) => !v);
          }}
          data-no-sfx
          className="flex items-center gap-1.5 max-w-[148px] cursor-pointer text-left"
          title="Buka Player 3D & Daftar Lagu MP3"
        >
          <span className="text-[11px] font-semibold truncate">{currentTrack.title}</span>
          {isPlaying && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          )}
          <ChevronDown
            className={`w-3 h-3 opacity-70 transition-transform duration-300 shrink-0 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {playlist.length > 1 && (
          <button
            type="button"
            onClick={() => {
              soundEngine.play('tab');
              void selectTrackByIndex(activeIndex + 1, true);
            }}
            data-no-sfx
            title="Lagu Berikutnya"
            className="w-5 h-5 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer btn-apple opacity-75 hover:opacity-100"
          >
            <SkipForward className="w-2.5 h-2.5" />
          </button>
        )}
      </div>

      {/* Expandable 3D Apple Floating Studio Audio Deck */}
      {expanded && (
        <div className="fixed right-4 top-14 z-50 w-[348px] animate-modal-enter">
          <Tilt3DCard
            intensity={7}
            liftPx={10}
            swipeSfx
            className={`rounded-[24px] p-4 border text-white overflow-hidden ${
              dragHover ? 'ring-2 ring-orange-400' : ''
            }`}
            style={{
              background:
                'linear-gradient(155deg, rgba(16, 18, 26, 0.96) 0%, rgba(10, 12, 18, 0.98) 100%)',
              borderColor: 'rgba(255, 255, 255, 0.14)',
              boxShadow:
                '0 32px 64px -16px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.06) inset',
              backdropFilter: 'blur(26px)',
            }}
          >
            {/* Ambient reactive top glow */}
            <div
              className="pointer-events-none absolute -top-20 -left-12 w-56 h-56 rounded-full blur-3xl transition-opacity duration-300"
              style={{
                background:
                  'radial-gradient(circle, rgba(249,115,22,0.34), rgba(139,92,246,0.22), transparent 70%)',
                opacity: isPlaying ? 0.55 + bassEnergy * 0.45 : 0.25,
              }}
            />

            {/* Header Row */}
            <div className="relative flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/8 border border-white/10 text-[10px] font-bold tracking-wider uppercase">
                <Radio
                  className={`w-3 h-3 ${
                    isPlaying ? 'text-orange-400 animate-pulse' : 'text-slate-400'
                  }`}
                />
                <span>
                  {isPlaying
                    ? `Live Audio · ${playlist.length > 0 && !ambientActive ? `${activeIndex + 1}/${playlist.length}` : 'Synth'}`
                    : 'Standby'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {playlist.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPlaylist((v) => !v)}
                    data-sfx="tab"
                    className={`h-6 px-2 rounded-full border text-[10px] font-semibold flex items-center gap-1 cursor-pointer btn-apple ${
                      showPlaylist
                        ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
                        : 'bg-white/8 border-white/10 text-slate-300'
                    }`}
                    title="Tampilkan / sembunyikan daftar lagu"
                  >
                    <ListMusic className="w-3 h-3" />
                    <span>{playlist.length}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('modalClose');
                    setExpanded(false);
                  }}
                  data-no-sfx
                  className="w-6 h-6 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer btn-apple"
                  title="Tutup mini player"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Artwork + Track Info */}
            <div className="relative flex items-center gap-3.5">
              <div
                className="w-14 h-14 rounded-2xl shrink-0 relative flex items-center justify-center shadow-lg overflow-hidden transition-transform duration-150"
                style={{
                  background:
                    'linear-gradient(135deg, #f97316 0%, #ec4899 52%, #7c3aed 100%)',
                  transform: `scale(${1 + bassEnergy * 0.08})`,
                  boxShadow: isPlaying
                    ? '0 12px 28px -6px rgba(249, 115, 22, 0.55)'
                    : '0 8px 18px -6px rgba(0, 0, 0, 0.6)',
                }}
              >
                <Disc3
                  className={`w-7 h-7 text-white/95 ${
                    isPlaying ? 'animate-vinyl-spin' : ''
                  }`}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold tracking-tight truncate text-white">
                  {currentTrack.title}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {currentTrack.artist}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-medium text-orange-300">
                    {currentTrack.sourceKind === 'custom'
                      ? 'MP3 Kustom'
                      : currentTrack.sourceKind === 'bundled'
                        ? 'MP3 Live'
                        : 'Ambient Live'}
                  </span>
                </div>
              </div>
            </div>

            {/* Live 24-Bar Spectrum Visualizer */}
            <div className="relative mt-4 h-11 px-2 py-1.5 rounded-xl bg-black/40 border border-white/8 flex items-end justify-between gap-[3px]">
              {spectrum.map((val, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-full transition-transform duration-75"
                  style={{
                    height: '28px',
                    transform: `scaleY(${val})`,
                    transformOrigin: 'bottom',
                    background:
                      idx % 3 === 0
                        ? 'linear-gradient(to top, #f97316, #fb923c)'
                        : 'linear-gradient(to top, #7c3aed, #ec4899)',
                    opacity: isPlaying ? 0.95 : 0.35,
                  }}
                />
              ))}
            </div>

            {/* Scrub Bar */}
            <div className="relative mt-3">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.1}
                disabled={currentTrack.sourceKind === 'ambient' || duration <= 0}
                value={duration > 0 ? currentTime : 0}
                onChange={(e) => controller.seek(Number(e.target.value))}
                className="w-full h-1.5 accent-orange-500 cursor-pointer disabled:opacity-40"
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-1">
                <span>{formatAudioTime(currentTime)}</span>
                <span>
                  {duration > 0 ? `-${formatAudioTime(remaining)}` : '∞ Live'}
                </span>
              </div>
            </div>

            {/* Primary Transport & Volume Controls */}
            <div className="relative mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLoopOne((v) => !v)}
                  title={loopOne ? 'Ulangi 1 Lagu' : 'Putar Berurutan (Playlist Loop)'}
                  className={`w-7 h-7 rounded-full flex items-center justify-center border cursor-pointer btn-apple ${
                    loopOne
                      ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {loopOne ? (
                    <Repeat1 className="w-3.5 h-3.5" />
                  ) : (
                    <Repeat className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={playlist.length <= 1}
                  onClick={() => void selectTrackByIndex(activeIndex - 1, true)}
                  data-sfx="tab"
                  title="Lagu Sebelumnya"
                  className="w-7 h-7 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 disabled:opacity-35 cursor-pointer btn-apple"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  data-sfx="primary"
                  className="w-10 h-10 rounded-full bg-white text-black hover:bg-orange-50 flex items-center justify-center shadow-lg cursor-pointer btn-apple"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={playlist.length <= 1}
                  onClick={() => void selectTrackByIndex(activeIndex + 1, true)}
                  data-sfx="tab"
                  title="Lagu Berikutnya"
                  className="w-7 h-7 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 disabled:opacity-35 cursor-pointer btn-apple"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 flex-1 max-w-[116px]">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="p-1.5 rounded-full text-slate-300 hover:bg-white/10 cursor-pointer"
                  title={muted ? 'Unmute' : 'Mute'}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-full h-1 accent-white cursor-pointer"
                />
              </div>
            </div>

            {/* Interactive Live Playlist Drawer */}
            {showPlaylist && playlist.length > 0 && (
              <div
                className="relative mt-3 pt-2.5 border-t border-white/10 max-h-36 overflow-y-auto space-y-1 pr-0.5"
                data-sfx-swipe="true"
              >
                {playlist.map((item, idx) => {
                  const isCurrent = !ambientActive && idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void selectTrackByIndex(idx, true)}
                      data-sfx="tab"
                      className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-orange-500/20 border border-orange-400/40 text-white'
                          : 'bg-white/4 hover:bg-white/10 border border-transparent text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-4 text-[10px] font-mono text-slate-400 shrink-0">
                          {isCurrent && isPlaying ? '▶' : `${idx + 1}.`}
                        </span>
                        <span className="font-semibold truncate">{item.title}</span>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/10 text-slate-300 shrink-0">
                        {item.sourceKind === 'custom' ? 'Kustom' : 'MP3'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* MP3 Upload / Drop Zone + Ambient Switch */}
            <div className="relative mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePickAudio()}
                data-sfx="primary"
                className="flex-1 h-8 px-3 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer btn-apple shadow-md"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Tambah / Drop MP3</span>
              </button>

              {hasCustomTrack && (
                <button
                  type="button"
                  onClick={() => void handleClearCustom()}
                  title="Hapus MP3 kustom tersimpan"
                  className="h-8 px-2.5 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer btn-apple"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleSwitchAmbient()}
                title="Mode Ambient Studio Synth"
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 cursor-pointer btn-apple ${
                  ambientActive
                    ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
                    : 'bg-white/8 hover:bg-white/15 border-white/10 text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                <span>Synth</span>
              </button>
            </div>

            {statusError && (
              <div className="mt-2 text-[11px] text-rose-400 flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 shrink-0" />
                <span>{statusError}</span>
              </div>
            )}
          </Tilt3DCard>
        </div>
      )}
    </div>
  );
}
