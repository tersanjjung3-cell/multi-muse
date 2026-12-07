import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredState {
  version: number;
  [key: string]: unknown;
}

/**
 * Atomic, serialized JSON file store under Electron userData.
 */
export class JsonStateStore {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(userDataDir: string, fileName = 'multi-muse-state.json') {
    this.filePath = path.join(userDataDir, fileName);
  }

  /**
   * Read persisted state from disk, returning null if absent or corrupted.
   */
  async load(): Promise<StoredState | null> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      return parsed as StoredState;
    } catch {
      return null;
    }
  }

  /**
   * Persist state atomically using a serialized write queue and temp-file rename.
   */
  save(state: StoredState): Promise<boolean> {
    const payload = JSON.stringify(state, null, 2);
    const run = async (): Promise<boolean> => {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      const tempPath = `${this.filePath}.${Date.now()}.tmp`;
      await fs.writeFile(tempPath, payload, 'utf8');
      await fs.rename(tempPath, this.filePath);
      return true;
    };

    const resultPromise = this.writeQueue.then(run, run);
    this.writeQueue = resultPromise.then(
      () => undefined,
      () => undefined
    );
    return resultPromise;
  }
}

/**
 * Extract optional proxy credentials and Electron proxyRules from a user-supplied proxy URL.
 */
export function parseProxyConfig(proxyUrl?: string): {
  proxyRules: string;
  username?: string;
  password?: string;
} | null {
  const trimmed = proxyUrl?.trim();
  if (!trimmed) return null;

  const parsed = new URL(trimmed);
  if (!['http:', 'https:', 'socks4:', 'socks5:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported proxy protocol: ${parsed.protocol}`);
  }
  if (!parsed.hostname) {
    throw new Error('Proxy URL must include a hostname');
  }

  const scheme = parsed.protocol.replace(':', '');
  const port = parsed.port ? `:${parsed.port}` : '';
  const proxyRules = `${scheme}=${parsed.hostname}${port}`;

  return {
    proxyRules,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
  };
}
