import { describe, expect, it } from 'vitest';
import {
  formatAudioTime,
  getBundledDefaultTrack,
  getBundledPlaylist,
} from '../src/audio/live-audio-controller';
import { soundEngine } from '../src/audio/sound-engine';

describe('live-audio-controller & sound-engine helpers', () => {
  it('formats audio durations cleanly and handles invalid numbers', () => {
    expect(formatAudioTime(0)).toBe('0:00');
    expect(formatAudioTime(54)).toBe('0:54');
    expect(formatAudioTime(125.9)).toBe('2:05');
    expect(formatAudioTime(-3)).toBe('0:00');
    expect(formatAudioTime(Number.NaN)).toBe('0:00');
  });

  it('clamps sound engine volume and respects enabled flag safely in Node/non-DOM env', () => {
    soundEngine.setConfig(true, 1.5);
    expect(soundEngine.isEnabled()).toBe(true);
    expect(soundEngine.getVolume()).toBe(1);

    soundEngine.setConfig(false, -0.4);
    expect(soundEngine.isEnabled()).toBe(false);
    expect(soundEngine.getVolume()).toBe(0);

    // Calling play() in headless test environment should no-op safely without throwing
    expect(() => soundEngine.play('click')).not.toThrow();

    // Restore default config
    soundEngine.setConfig(true, 0.7);
  });

  it('discovers all 4 bundled MP3 tracks in playlist order', () => {
    const playlist = getBundledPlaylist();
    expect(playlist).toHaveLength(4);
    expect(playlist.map((t) => t.title)).toEqual([
      'Kopi Susu Karamel',
      'Lupa Daratan',
      'Ratu PHP',
      'Menata Hari Bahagia',
    ]);

    const first = getBundledDefaultTrack();
    expect(first?.title).toBe('Kopi Susu Karamel');
  });
});
