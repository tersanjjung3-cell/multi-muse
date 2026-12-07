import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import { promisify } from 'node:util';
import { buildMobileCompanionHtml } from './mobile-ui';

const execFileAsync = promisify(execFile);

const MAX_BODY_BYTES = 256 * 1024;
const MAX_AUTH_FAILURES = 5;
const LOCKOUT_MS = 30_000;

export interface MobileRemoteEndpoint {
  label: string;
  url: string;
  kind: 'tailscale' | 'tailscale-https' | 'wifi';
}

export interface MobileServerStatus {
  running: boolean;
  port: number;
  pin: string;
  endpoints: MobileRemoteEndpoint[];
  tailscaleIp?: string;
  tailscaleDns?: string;
  wifiIp?: string;
  tailscaleServeActive?: boolean;
  tailscaleServeEnableUrl?: string;
  error?: string;
}

export type MobileCommandPayload =
  | { type: 'send_group_message'; promptText: string }
  | { type: 'stop_discussion' }
  | { type: 'clear_messages' }
  | { type: 'approve_task'; taskId: string }
  | { type: 'move_task'; taskId: string; status: 'todo' | 'proses' | 'tunggu_acc' | 'selesai' }
  | { type: 'run_auto_acc' }
  | {
      type: 'create_task';
      title: string;
      description: string;
      assigneeId: string;
      priority: 'Normal' | 'Tinggi' | 'Urgent';
    }
  | { type: 'toggle_include_in_group'; accountId: string };

export function isTailscaleIp(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  // Tailscale uses CGNAT 100.64.0.0/10 (100.64.x.x - 100.127.x.x)
  return parts[0] === 100 && (parts[1] ?? 0) >= 64 && (parts[1] ?? 0) <= 127;
}

export function isLanWifiIp(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 192 && b === 168) return true;
  if (a === 172 && (b ?? 0) >= 16 && (b ?? 0) <= 31) return true;
  if (a === 10) return true;
  return false;
}

export function discoverLocalAddresses(
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>
): { tailscaleIp?: string; wifiIp?: string } {
  let tailscaleIp: string | undefined;
  let wifiIp: string | undefined;

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const lower = name.toLowerCase();
    for (const addr of addrs) {
      if (addr.internal || addr.family !== 'IPv4' || !addr.address) continue;
      if (lower.includes('tailscale') || isTailscaleIp(addr.address)) {
        tailscaleIp = tailscaleIp ?? addr.address;
        continue;
      }
      if (
        lower.includes('proton') ||
        lower.includes('wireguard') ||
        lower.includes('vethernet') ||
        lower.includes('docker') ||
        lower.includes('vmware') ||
        lower.includes('virtualbox')
      ) {
        continue;
      }
      if (isLanWifiIp(addr.address)) {
        if (!wifiIp || lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('ethernet')) {
          wifiIp = addr.address;
        }
      }
    }
  }

  return { tailscaleIp, wifiIp };
}

export function validateMobileCommand(raw: unknown): MobileCommandPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  switch (obj.type) {
    case 'send_group_message': {
      if (typeof obj.promptText !== 'string') return null;
      const trimmed = obj.promptText.trim();
      if (!trimmed || trimmed.length > 8000) return null;
      return { type: 'send_group_message', promptText: trimmed };
    }
    case 'stop_discussion':
    case 'clear_messages':
    case 'run_auto_acc':
      return { type: obj.type };
    case 'approve_task':
      return typeof obj.taskId === 'string' && obj.taskId
        ? { type: 'approve_task', taskId: obj.taskId }
        : null;
    case 'move_task':
      if (
        typeof obj.taskId === 'string' &&
        obj.taskId &&
        ['todo', 'proses', 'tunggu_acc', 'selesai'].includes(String(obj.status))
      ) {
        return {
          type: 'move_task',
          taskId: obj.taskId,
          status: obj.status as 'todo' | 'proses' | 'tunggu_acc' | 'selesai',
        };
      }
      return null;
    case 'create_task': {
      if (typeof obj.title !== 'string' || !obj.title.trim()) return null;
      const prio = ['Normal', 'Tinggi', 'Urgent'].includes(String(obj.priority))
        ? (obj.priority as 'Normal' | 'Tinggi' | 'Urgent')
        : 'Normal';
      return {
        type: 'create_task',
        title: obj.title.trim().slice(0, 160),
        description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 1000) : '',
        assigneeId: typeof obj.assigneeId === 'string' ? obj.assigneeId : '',
        priority: prio,
      };
    }
    case 'toggle_include_in_group':
      return typeof obj.accountId === 'string' && obj.accountId
        ? { type: 'toggle_include_in_group', accountId: obj.accountId }
        : null;
    default:
      return null;
  }
}

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

const APP_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f97316"/>
      <stop offset="55%" stop-color="#ec4899"/>
      <stop offset="100%" stop-color="#7c3aed"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="30" fill="url(#g)"/>
  <text x="64" y="84" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="68" fill="#ffffff">M</text>
</svg>`;

export class MobileCompanionServer {
  private server: http.Server | null = null;
  private running = false;
  private port = 3847;
  private pin = '';
  private lastError: string | undefined;
  private latestSnapshot: unknown = {
    groupName: 'Studio Muse',
    accounts: [],
    messages: [],
    tasks: [],
    inbox: [],
    runtimeMap: {},
    vpnStatus: null,
  };
  private readonly tokens = new Set<string>();
  private readonly sseClients = new Set<http.ServerResponse>();
  private readonly authFailures = new Map<string, { count: number; until: number }>();
  private readonly onCommand: (cmd: MobileCommandPayload) => void;
  private cachedTailscaleMeta: {
    dns?: string;
    serveActive?: boolean;
    checkedAt: number;
  } = { checkedAt: 0 };

  constructor(onCommand: (cmd: MobileCommandPayload) => void) {
    this.onCommand = onCommand;
  }

  async configure(options: {
    enabled: boolean;
    port: number;
    pin: string;
  }): Promise<MobileServerStatus> {
    const nextPort = Math.max(1024, Math.min(65535, Math.floor(options.port || 3847)));
    const nextPin = options.pin.trim() || this.pin || String(crypto.randomInt(100000, 999999));

    if (nextPin !== this.pin) {
      this.tokens.clear();
    }
    this.pin = nextPin;

    if (!options.enabled) {
      await this.stop();
      return this.getStatus();
    }

    if (this.running && this.port === nextPort) {
      return this.getStatus();
    }

    await this.stop();
    this.port = nextPort;
    await this.start();
    return this.getStatus();
  }

  private start(): Promise<void> {
    return new Promise((resolve) => {
      this.lastError = undefined;
      const srv = http.createServer((req, res) => {
        void this.handleRequest(req, res);
      });

      srv.on('error', (err) => {
        this.running = false;
        this.lastError = err.message;
        resolve();
      });

      srv.listen(this.port, '0.0.0.0', () => {
        this.server = srv;
        this.running = true;
        this.lastError = undefined;
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
        // Ignore closed stream
      }
    }
    this.sseClients.clear();
    if (!this.server) {
      this.running = false;
      return;
    }
    const srv = this.server;
    this.server = null;
    this.running = false;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  updateSnapshot(snapshot: unknown): void {
    this.latestSnapshot = snapshot;
    const payload = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(payload);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private async queryTailscaleMeta(force = false): Promise<{
    dns?: string;
    serveActive?: boolean;
  }> {
    if (!force && Date.now() - this.cachedTailscaleMeta.checkedAt < 20_000) {
      return this.cachedTailscaleMeta;
    }
    if (process.platform !== 'win32' && process.platform !== 'linux') return {};
    try {
      const [{ stdout: statusJson }, serveRes] = await Promise.all([
        execFileAsync('tailscale', ['status', '--json'], { timeout: 2500, windowsHide: true }),
        execFileAsync('tailscale', ['serve', 'status', '--json'], { timeout: 2500, windowsHide: true }).catch(
          () => ({ stdout: '{}' })
        ),
      ]);
      const parsed = JSON.parse(statusJson) as { Self?: { DNSName?: string } };
      const dnsRaw = parsed?.Self?.DNSName?.replace(/\.$/, '');
      const serveObj = JSON.parse(serveRes.stdout || '{}') as Record<string, unknown>;
      const serveActive = Object.keys(serveObj).length > 0;
      this.cachedTailscaleMeta = { dns: dnsRaw, serveActive, checkedAt: Date.now() };
      return this.cachedTailscaleMeta;
    } catch {
      return {};
    }
  }

  async enableTailscaleServe(): Promise<{
    ok: boolean;
    url?: string;
    enableUrl?: string;
    error?: string;
  }> {
    if (process.platform !== 'win32' && process.platform !== 'linux') {
      return { ok: false, error: 'Hanya tersedia di Windows atau Linux.' };
    }
    try {
      const { stdout, stderr } = await execFileAsync(
        'tailscale',
        ['serve', '--bg', String(this.port)],
        { timeout: 6000, windowsHide: true }
      );
      const combined = `${stdout}\n${stderr}`;
      const linkMatch = combined.match(/https:\/\/login\.tailscale\.com\/[^\s]+/);
      if (linkMatch) {
        return {
          ok: false,
          enableUrl: linkMatch[0],
          error: 'Aktifkan Tailscale Serve sekali di halaman admin Tailscale Anda.',
        };
      }
      const meta = await this.queryTailscaleMeta(true);
      return {
        ok: true,
        url: meta.dns ? `https://${meta.dns}` : undefined,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const linkMatch = msg.match(/https:\/\/login\.tailscale\.com\/[^\s]+/);
      if (linkMatch) {
        return {
          ok: false,
          enableUrl: linkMatch[0],
          error: 'Klik link aktivasi Tailscale Serve satu kali di browser Anda.',
        };
      }
      return { ok: false, error: msg };
    }
  }

  async getStatus(): Promise<MobileServerStatus> {
    const { tailscaleIp, wifiIp } = discoverLocalAddresses(os.networkInterfaces());
    const tsMeta = await this.queryTailscaleMeta(false);
    const endpoints: MobileRemoteEndpoint[] = [];

    if (tsMeta.serveActive && tsMeta.dns) {
      endpoints.push({
        label: 'Tailscale HTTPS (Paling Aman · 4G/Wi-Fi)',
        url: `https://${tsMeta.dns}`,
        kind: 'tailscale-https',
      });
    }
    if (tailscaleIp) {
      endpoints.push({
        label: 'Tailscale Direct (Wi-Fi / 4G / Luar Rumah)',
        url: `http://${tailscaleIp}:${this.port}`,
        kind: 'tailscale',
      });
    }
    if (wifiIp) {
      endpoints.push({
        label: 'Wi-Fi Lokal (Satu Jaringan Rumah)',
        url: `http://${wifiIp}:${this.port}`,
        kind: 'wifi',
      });
    }

    return {
      running: this.running,
      port: this.port,
      pin: this.pin,
      endpoints,
      tailscaleIp,
      tailscaleDns: tsMeta.dns,
      wifiIp,
      tailscaleServeActive: tsMeta.serveActive,
      error: this.lastError,
    };
  }

  private extractToken(req: http.IncomingMessage, reqUrl: URL): string | null {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.mm_token) return cookies.mm_token;
    const qsToken = reqUrl.searchParams.get('token');
    return qsToken || null;
  }

  private isAuthorized(req: http.IncomingMessage, reqUrl: URL): boolean {
    const token = this.extractToken(req, reqUrl);
    return Boolean(token && this.tokens.has(token));
  }

  private readJsonBody(req: http.IncomingMessage): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      req.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
          req.destroy();
          reject(new Error('Body too large'));
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        try {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve(text ? JSON.parse(text) : {});
        } catch {
          reject(new Error('Invalid JSON'));
        }
      });
      req.on('error', reject);
    });
  }

  private sendJson(res: http.ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(body));
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> {
    const method = req.method || 'GET';
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${this.port}`);
    const pathname = reqUrl.pathname;

    if (method === 'GET' && pathname === '/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(buildMobileCompanionHtml());
      return;
    }

    if (method === 'GET' && pathname === '/manifest.webmanifest') {
      res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
      res.end(
        JSON.stringify({
          name: 'Multi Muse Remote',
          short_name: 'Multi Muse',
          start_url: '/',
          display: 'standalone',
          background_color: '#080a0f',
          theme_color: '#080a0f',
          icons: [
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
            },
          ],
        })
      );
      return;
    }

    if (method === 'GET' && pathname === '/icon.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(APP_ICON_SVG);
      return;
    }

    if (method === 'GET' && pathname === '/api/health') {
      this.sendJson(res, 200, { ok: true, running: this.running });
      return;
    }

    if (method === 'POST' && pathname === '/api/auth') {
      const ip = req.socket.remoteAddress || 'unknown';
      const record = this.authFailures.get(ip);
      if (record && record.until > Date.now()) {
        this.sendJson(res, 429, {
          ok: false,
          error: 'Terlalu banyak percobaan salah. Tunggu 30 detik.',
        });
        return;
      }

      try {
        const body = (await this.readJsonBody(req)) as { pin?: unknown };
        const submitted = typeof body?.pin === 'string' ? body.pin.trim() : '';
        if (!submitted || !constantTimeMatch(submitted, this.pin)) {
          const nextCount = (record && record.until <= Date.now() ? 0 : record?.count ?? 0) + 1;
          this.authFailures.set(ip, {
            count: nextCount,
            until: nextCount >= MAX_AUTH_FAILURES ? Date.now() + LOCKOUT_MS : 0,
          });
          this.sendJson(res, 401, { ok: false, error: 'PIN tidak cocok.' });
          return;
        }

        this.authFailures.delete(ip);
        const token = crypto.randomBytes(32).toString('hex');
        if (this.tokens.size >= 32) {
          const oldest = this.tokens.values().next().value;
          if (oldest) this.tokens.delete(oldest);
        }
        this.tokens.add(token);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Set-Cookie': `mm_token=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/`,
        });
        res.end(JSON.stringify({ ok: true, token }));
      } catch {
        this.sendJson(res, 400, { ok: false, error: 'Permintaan tidak valid.' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/logout') {
      const token = this.extractToken(req, reqUrl);
      if (token) this.tokens.delete(token);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': 'mm_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (!this.isAuthorized(req, reqUrl)) {
      this.sendJson(res, 401, { ok: false, error: 'PIN diperlukan.' });
      return;
    }

    if (method === 'GET' && pathname === '/api/snapshot') {
      this.sendJson(res, 200, this.latestSnapshot);
      return;
    }

    if (method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`event: snapshot\ndata: ${JSON.stringify(this.latestSnapshot)}\n\n`);
      this.sseClients.add(res);

      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
          this.sseClients.delete(res);
        }
      }, 20_000);

      req.on('close', () => {
        clearInterval(keepAlive);
        this.sseClients.delete(res);
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/command') {
      try {
        const raw = await this.readJsonBody(req);
        const cmd = validateMobileCommand(raw);
        if (!cmd) {
          this.sendJson(res, 400, { ok: false, error: 'Perintah tidak valid.' });
          return;
        }
        this.onCommand(cmd);
        this.sendJson(res, 200, { ok: true });
      } catch {
        this.sendJson(res, 400, { ok: false, error: 'Format JSON tidak valid.' });
      }
      return;
    }

    this.sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
  }
}
