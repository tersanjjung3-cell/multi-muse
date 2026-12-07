import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AudioTrackStore,
  deriveTrackTitle,
  inferAudioExtension,
  inferAudioMimeType,
} from '../electron/audio-store';

describe('AudioTrackStore & helpers', () => {
  it('derives readable titles and validates extensions/mime types', () => {
    expect(deriveTrackTitle('my_favorite_song.mp3')).toBe('my favorite song');
    expect(inferAudioExtension('track.MP3')).toBe('.mp3');
    expect(inferAudioExtension('unknown', 'audio/ogg; codecs=opus')).toBe('.ogg');
    expect(inferAudioMimeType('.mp3')).toBe('audio/mpeg');
    expect(() => inferAudioExtension('malware.exe', 'application/octet-stream')).toThrow();
  });

  it('saves, reloads, replaces extension, and clears audio tracks in userData', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'multi-muse-audio-'));
    try {
      const store = new AudioTrackStore(tmpDir);
      expect(await store.loadTrack()).toBeNull();

      const mp3Bytes = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00]);
      await store.saveTrack({
        fileName: 'Chill_Beat.mp3',
        mimeType: 'audio/mpeg',
        bytes: mp3Bytes,
      });

      const loaded = await store.loadTrack();
      expect(loaded).not.toBeNull();
      expect(loaded?.title).toBe('Chill Beat');
      expect(loaded?.fileName).toBe('Chill_Beat.mp3');
      expect(loaded?.mimeType).toBe('audio/mpeg');
      expect(Array.from(loaded?.bytes ?? [])).toEqual([0x49, 0x44, 0x33, 0x03, 0x00]);

      // Replace with a .wav track and verify old .mp3 file is cleaned up
      const wavBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
      await store.saveTrack({
        fileName: 'Studio_Loop.wav',
        bytes: wavBytes,
      });

      const files = await fs.readdir(path.join(tmpDir, 'live-audio'));
      expect(files).toContain('live-track.wav');
      expect(files).not.toContain('live-track.mp3');

      const reloaded = await store.loadTrack();
      expect(reloaded?.title).toBe('Studio Loop');
      expect(reloaded?.mimeType).toBe('audio/wav');

      expect(await store.clearTrack()).toBe(true);
      expect(await store.loadTrack()).toBeNull();
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects empty or path-traversal file names safely', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'multi-muse-audio-guard-'));
    try {
      const store = new AudioTrackStore(tmpDir);
      await expect(
        store.saveTrack({
          fileName: 'empty.mp3',
          bytes: new Uint8Array([]),
        })
      ).rejects.toThrow();

      const saved = await store.saveTrack({
        fileName: '../../evil_song.mp3',
        bytes: new Uint8Array([1, 2, 3]),
      });
      expect(saved.fileName).toBe('evil_song.mp3');
      expect(saved.title).toBe('evil song');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
