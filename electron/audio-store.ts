import fs from 'node:fs/promises';
import path from 'node:path';

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.aac',
  '.flac',
  '.webm',
]);

export const MAX_AUDIO_BYTES = 60 * 1024 * 1024;

export interface StoredAudioTrack {
  title: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface StoredAudioMeta {
  title: string;
  fileName: string;
  mimeType: string;
  ext: string;
}

const MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm',
};

const EXT_BY_MIME: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/wave': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/webm': '.webm',
};

export function inferAudioExtension(fileName: string, mimeType?: string): string {
  const rawExt = path.extname(path.basename(fileName)).toLowerCase();
  if (ALLOWED_AUDIO_EXTENSIONS.has(rawExt)) {
    return rawExt;
  }
  const normalizedMime = (mimeType ?? '').toLowerCase().split(';')[0]?.trim() ?? '';
  const mapped = EXT_BY_MIME[normalizedMime];
  if (mapped && ALLOWED_AUDIO_EXTENSIONS.has(mapped)) {
    return mapped;
  }
  throw new Error('Format audio tidak didukung. Gunakan file MP3, WAV, OGG, M4A, AAC, FLAC, atau WEBM.');
}

export function inferAudioMimeType(ext: string, fallbackMime?: string): string {
  const normalized = ext.toLowerCase();
  if (MIME_BY_EXT[normalized]) {
    return MIME_BY_EXT[normalized]!;
  }
  if (fallbackMime && fallbackMime.startsWith('audio/')) {
    return fallbackMime;
  }
  return 'audio/mpeg';
}

export function deriveTrackTitle(fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName));
  const cleaned = base.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Live Track';
}

/**
 * Persists a single user-chosen audio track inside Electron userData so it survives app restarts.
 */
export class AudioTrackStore {
  private readonly dirPath: string;
  private readonly metaPath: string;

  constructor(userDataDir: string) {
    this.dirPath = path.join(userDataDir, 'live-audio');
    this.metaPath = path.join(this.dirPath, 'meta.json');
  }

  async saveTrack(input: {
    fileName: string;
    mimeType?: string;
    bytes: Uint8Array;
  }): Promise<StoredAudioTrack> {
    if (!(input.bytes instanceof Uint8Array) || input.bytes.byteLength === 0) {
      throw new Error('File audio kosong atau tidak valid.');
    }
    if (input.bytes.byteLength > MAX_AUDIO_BYTES) {
      throw new Error('Ukuran file audio melebihi batas 60 MB.');
    }

    const safeFileName = path.basename(input.fileName || 'live-track.mp3');
    const ext = inferAudioExtension(safeFileName, input.mimeType);
    const mimeType = inferAudioMimeType(ext, input.mimeType);
    const title = deriveTrackTitle(safeFileName);
    const dataPath = path.join(this.dirPath, `live-track${ext}`);

    await fs.mkdir(this.dirPath, { recursive: true });

    // Remove previous audio files if extension changed
    const existing = await fs.readdir(this.dirPath).catch(() => [] as string[]);
    await Promise.all(
      existing
        .filter((name) => name.startsWith('live-track.') && name !== `live-track${ext}`)
        .map((name) => fs.rm(path.join(this.dirPath, name), { force: true }))
    );

    const tempData = `${dataPath}.${Date.now()}.tmp`;
    await fs.writeFile(tempData, input.bytes);
    await fs.rename(tempData, dataPath);

    const meta: StoredAudioMeta = {
      title,
      fileName: safeFileName,
      mimeType,
      ext,
    };
    const tempMeta = `${this.metaPath}.${Date.now()}.tmp`;
    await fs.writeFile(tempMeta, JSON.stringify(meta, null, 2), 'utf8');
    await fs.rename(tempMeta, this.metaPath);

    return {
      title,
      fileName: safeFileName,
      mimeType,
      bytes: input.bytes,
    };
  }

  async loadTrack(): Promise<StoredAudioTrack | null> {
    try {
      const rawMeta = await fs.readFile(this.metaPath, 'utf8');
      const meta = JSON.parse(rawMeta) as Partial<StoredAudioMeta>;
      if (!meta || typeof meta.ext !== 'string' || !ALLOWED_AUDIO_EXTENSIONS.has(meta.ext)) {
        return null;
      }
      const dataPath = path.join(this.dirPath, `live-track${meta.ext}`);
      const buf = await fs.readFile(dataPath);
      if (buf.byteLength === 0) return null;

      return {
        title: typeof meta.title === 'string' && meta.title ? meta.title : 'Live Track',
        fileName: typeof meta.fileName === 'string' && meta.fileName ? meta.fileName : `live-track${meta.ext}`,
        mimeType:
          typeof meta.mimeType === 'string' && meta.mimeType
            ? meta.mimeType
            : inferAudioMimeType(meta.ext),
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      };
    } catch {
      return null;
    }
  }

  async clearTrack(): Promise<boolean> {
    try {
      await fs.rm(this.dirPath, { recursive: true, force: true });
      return true;
    } catch {
      return false;
    }
  }
}
