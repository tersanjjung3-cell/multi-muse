import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { JsonStateStore, parseProxyConfig } from '../electron/state-store';

describe('JsonStateStore & parseProxyConfig', () => {
  it('saves and reloads JSON state atomically under serialized writes', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'multi-muse-store-'));
    try {
      const store = new JsonStateStore(tmpDir);
      expect(await store.load()).toBeNull();

      await Promise.all([
        store.save({ version: 1, step: 1 }),
        store.save({ version: 1, step: 2 }),
      ]);

      const loaded = await store.load();
      expect(loaded).toEqual({ version: 1, step: 2 });
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('parses HTTP and SOCKS5 proxy strings and extracts optional credentials', () => {
    expect(parseProxyConfig('')).toBeNull();
    expect(parseProxyConfig('http://user%40a:p%40ss@127.0.0.1:8080')).toEqual({
      proxyRules: 'http=127.0.0.1:8080',
      username: 'user@a',
      password: 'p@ss',
    });
    expect(parseProxyConfig('socks5://10.0.0.2:1080')).toEqual({
      proxyRules: 'socks5=10.0.0.2:1080',
      username: undefined,
      password: undefined,
    });
    expect(() => parseProxyConfig('ftp://127.0.0.1:21')).toThrow();
  });
});
