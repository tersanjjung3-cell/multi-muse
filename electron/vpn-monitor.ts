import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const TUNNEL_ADAPTER_PATTERNS = [
  /proton/i,
  /wireguard/i,
  /wintun/i,
  /tap-?proton/i,
  /tap-?windows/i,
  /\btun\d+\b/i,
];

export type SplitTunnelStatus =
  | 'verified_app_only'
  | 'all_windows_vpn'
  | 'app_not_in_tunnel'
  | 'vpn_off'
  | 'proxy_only'
  | 'unknown';

export interface PublicIpInfo {
  ip?: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
  isp?: string;
  error?: string;
}

export interface VpnStatusResult {
  checkedAt: number;
  protonInstalled: boolean;
  protonRunning: boolean;
  protonExecutablePath?: string;
  electronExePath?: string;
  tunnelActive: boolean;
  tunnelAdapters: string[];
  globalProxyActive: boolean;
  protected: boolean;
  countryMismatch: boolean;
  killSwitchBlocking: boolean;
  splitTunnelStatus: SplitTunnelStatus;
  publicIp?: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
  isp?: string;
  windowsIp?: string;
  windowsCountryCode?: string;
  windowsIsp?: string;
  lookupError?: string;
}

/**
 * Inspect network interfaces and return active VPN tunnel adapter names.
 */
export function detectVpnTunnelAdapters(
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>
): string[] {
  const matched: string[] = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs || addrs.length === 0) continue;
    const hasRoutableAddr = addrs.some((addr) => !addr.internal && Boolean(addr.address));
    if (!hasRoutableAddr) continue;
    if (TUNNEL_ADAPTER_PATTERNS.some((pattern) => pattern.test(name))) {
      matched.push(name);
    }
  }
  return matched;
}

export function isProtonIspName(isp?: string): boolean {
  if (!isp) return false;
  return /proton/i.test(isp);
}

export function shouldKillSwitchBlock(input: {
  killSwitchEnabled: boolean;
  tunnelActive: boolean;
  globalProxyActive: boolean;
  countryMismatch?: boolean;
}): boolean {
  if (!input.killSwitchEnabled) return false;
  if (!input.tunnelActive && !input.globalProxyActive) return true;
  if (input.countryMismatch && !input.globalProxyActive) return true;
  return false;
}

/**
 * Evaluate whether Multi Muse is genuinely routed through VPN while Windows remains on normal ISP.
 */
export function evaluateSplitTunnelAndProtection(input: {
  tunnelAdapters: readonly string[];
  appIpInfo: PublicIpInfo | null;
  windowsIpInfo: PublicIpInfo | null;
  globalProxyActive: boolean;
  killSwitchEnabled: boolean;
  requiredCountryCode: string;
}): {
  tunnelActive: boolean;
  protected: boolean;
  countryMismatch: boolean;
  killSwitchBlocking: boolean;
  splitTunnelStatus: SplitTunnelStatus;
} {
  const reqCountry = (input.requiredCountryCode || 'ANY').toUpperCase().trim();
  const hasAdapter = input.tunnelAdapters.length > 0;
  const appIp = input.appIpInfo?.ip;
  const appCountry = input.appIpInfo?.countryCode?.toUpperCase();
  const appProtonIsp = isProtonIspName(input.appIpInfo?.isp);
  const winIp = input.windowsIpInfo?.ip;
  const winCountry = input.windowsIpInfo?.countryCode?.toUpperCase();
  const winProtonIsp = isProtonIspName(input.windowsIpInfo?.isp);

  if (input.globalProxyActive) {
    return {
      tunnelActive: hasAdapter,
      protected: true,
      countryMismatch: false,
      killSwitchBlocking: false,
      splitTunnelStatus: 'proxy_only',
    };
  }

  // No tunnel adapter and Electron itself is not exiting via Proton ISP
  if (!hasAdapter && !appProtonIsp) {
    return {
      tunnelActive: false,
      protected: false,
      countryMismatch: Boolean(reqCountry !== 'ANY' && appCountry && appCountry !== reqCountry),
      killSwitchBlocking: input.killSwitchEnabled,
      splitTunnelStatus: 'vpn_off',
    };
  }

  // Tunnel adapter exists on Windows: verify Multi Muse (electron.exe) is actually inside it!
  let appUsingTunnel = appProtonIsp;
  if (!appUsingTunnel) {
    if (appIp && winIp) {
      // Different exit IP between electron.exe and Windows curl.exe proves split tunnel routing!
      appUsingTunnel = appIp !== winIp;
    } else if (reqCountry !== 'ANY' && appCountry) {
      appUsingTunnel = appCountry === reqCountry;
    } else {
      // If we couldn't query external IP at all, fall back to adapter presence unless mismatched
      appUsingTunnel = !appIp && hasAdapter;
    }
  }

  const countryMismatch = Boolean(
    reqCountry !== 'ANY' && (!appCountry || appCountry !== reqCountry)
  );

  let splitTunnelStatus: SplitTunnelStatus = 'unknown';
  if (!appUsingTunnel) {
    splitTunnelStatus = 'app_not_in_tunnel';
  } else if (appIp && winIp && appIp !== winIp && !winProtonIsp) {
    splitTunnelStatus = 'verified_app_only';
  } else if (
    (appIp && winIp && appIp === winIp) ||
    (appCountry && winCountry && appCountry === winCountry && winProtonIsp)
  ) {
    splitTunnelStatus = 'all_windows_vpn';
  } else {
    splitTunnelStatus = appProtonIsp ? 'verified_app_only' : 'unknown';
  }

  const isProtected = appUsingTunnel;
  const killSwitchBlocking = shouldKillSwitchBlock({
    killSwitchEnabled: input.killSwitchEnabled,
    tunnelActive: appUsingTunnel,
    globalProxyActive: input.globalProxyActive,
    countryMismatch,
  });

  return {
    tunnelActive: appUsingTunnel,
    protected: isProtected,
    countryMismatch,
    killSwitchBlocking,
    splitTunnelStatus,
  };
}

/**
 * Locate the installed Proton VPN desktop binary on Windows.
 */
export function findProtonExecutable(): string | undefined {
  const programFiles = process.env['ProgramFiles'] ?? 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const localAppData = process.env['LOCALAPPDATA'] ?? '';

  const candidates = [
    path.join(programFiles, 'Proton', 'VPN', 'ProtonVPN.Launcher.exe'),
    path.join(programFiles, 'Proton', 'VPN', 'ProtonVPN.Client.exe'),
    path.join(programFiles, 'Proton', 'VPN', 'ProtonVPN.exe'),
    path.join(programFilesX86, 'Proton Technologies', 'ProtonVPN', 'ProtonVPN.exe'),
    localAppData
      ? path.join(localAppData, 'Programs', 'Proton', 'VPN', 'ProtonVPN.Launcher.exe')
      : '',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const vpnDir = path.join(programFiles, 'Proton', 'VPN');
  try {
    if (fs.existsSync(vpnDir)) {
      const entries = fs.readdirSync(vpnDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const versionedClient = path.join(vpnDir, entry.name, 'ProtonVPN.Client.exe');
        if (fs.existsSync(versionedClient)) {
          return versionedClient;
        }
      }
    }
  } catch {
    // Ignore permission errors while scanning
  }

  return undefined;
}

async function isProtonProcessRunning(): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  try {
    const { stdout } = await execFileAsync(
      'tasklist',
      ['/FI', 'IMAGENAME eq ProtonVPN*', '/FO', 'CSV', '/NH'],
      { timeout: 3000, windowsHide: true }
    );
    return /ProtonVPN\.(Client|Launcher)?\.exe/i.test(stdout);
  } catch {
    return false;
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicIpInfo(): Promise<PublicIpInfo> {
  try {
    const data = (await fetchJsonWithTimeout('https://ipwho.is/', 4000)) as {
      success?: boolean;
      ip?: string;
      country_code?: string;
      country?: string;
      city?: string;
      connection?: { isp?: string; org?: string };
    };
    if (data && data.success !== false && data.ip) {
      return {
        ip: data.ip,
        countryCode: data.country_code,
        countryName: data.country,
        city: data.city,
        isp: data.connection?.org || data.connection?.isp,
      };
    }
  } catch {
    // Fall back to ipapi
  }

  try {
    const fallback = (await fetchJsonWithTimeout('https://ipapi.co/json/', 4000)) as {
      ip?: string;
      country_code?: string;
      country_name?: string;
      city?: string;
      org?: string;
    };
    if (fallback && fallback.ip) {
      return {
        ip: fallback.ip,
        countryCode: fallback.country_code,
        countryName: fallback.country_name,
        city: fallback.city,
        isp: fallback.org,
      };
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Gagal cek IP publik',
    };
  }

  return { error: 'Layanan cek IP tidak merespons' };
}

/**
 * Query public IP via Windows curl.exe (outside electron.exe) so Proton Split Tunneling
 * can be verified by comparing Multi Muse's exit IP vs normal Windows exit IP.
 */
export async function fetchWindowsIpInfo(): Promise<PublicIpInfo | null> {
  if (process.platform !== 'win32' && process.platform !== 'linux') return null;
  const curlCmd = process.platform === 'win32' ? 'curl.exe' : 'curl';
  try {
    const { stdout } = await execFileAsync(
      curlCmd,
      ['-s', '--max-time', '4', 'https://ipwho.is/'],
      { timeout: 5000, windowsHide: true }
    );
    const data = JSON.parse(stdout) as {
      success?: boolean;
      ip?: string;
      country_code?: string;
      country?: string;
      city?: string;
      connection?: { isp?: string; org?: string };
    };
    if (data && data.success !== false && data.ip) {
      return {
        ip: data.ip,
        countryCode: data.country_code,
        countryName: data.country,
        city: data.city,
        isp: data.connection?.org || data.connection?.isp,
      };
    }
  } catch {
    // Ignore curl fallback failures
  }
  return null;
}

export async function getVpnStatusSnapshot(options?: {
  checkPublicIp?: boolean;
  killSwitchEnabled?: boolean;
  requiredCountryCode?: string;
  globalProxyUrl?: string;
  cachedIpInfo?: PublicIpInfo | null;
  cachedWindowsIpInfo?: PublicIpInfo | null;
}): Promise<{
  snapshot: VpnStatusResult;
  ipInfo: PublicIpInfo | null;
  windowsIpInfo: PublicIpInfo | null;
}> {
  const protonExecutablePath = findProtonExecutable();
  const protonInstalled = Boolean(protonExecutablePath);
  const [protonRunning, tunnelAdapters] = await Promise.all([
    isProtonProcessRunning(),
    Promise.resolve(detectVpnTunnelAdapters(os.networkInterfaces())),
  ]);

  let ipInfo = options?.cachedIpInfo ?? null;
  let windowsIpInfo = options?.cachedWindowsIpInfo ?? null;
  if (options?.checkPublicIp || !ipInfo) {
    const [appRes, winRes] = await Promise.all([
      fetchPublicIpInfo(),
      fetchWindowsIpInfo(),
    ]);
    ipInfo = appRes;
    if (winRes) {
      windowsIpInfo = winRes;
    }
  }

  const globalProxyActive = Boolean(options?.globalProxyUrl?.trim());
  const evalResult = evaluateSplitTunnelAndProtection({
    tunnelAdapters,
    appIpInfo: ipInfo,
    windowsIpInfo,
    globalProxyActive,
    killSwitchEnabled: Boolean(options?.killSwitchEnabled),
    requiredCountryCode: options?.requiredCountryCode ?? 'US',
  });

  return {
    snapshot: {
      checkedAt: Date.now(),
      protonInstalled,
      protonRunning,
      protonExecutablePath,
      electronExePath: process.execPath,
      tunnelActive: evalResult.tunnelActive,
      tunnelAdapters,
      globalProxyActive,
      protected: evalResult.protected,
      countryMismatch: evalResult.countryMismatch,
      killSwitchBlocking: evalResult.killSwitchBlocking,
      splitTunnelStatus: evalResult.splitTunnelStatus,
      publicIp: ipInfo?.ip,
      countryCode: ipInfo?.countryCode,
      countryName: ipInfo?.countryName,
      city: ipInfo?.city,
      isp: ipInfo?.isp,
      windowsIp: windowsIpInfo?.ip,
      windowsCountryCode: windowsIpInfo?.countryCode,
      windowsIsp: windowsIpInfo?.isp,
      lookupError: ipInfo?.error,
    },
    ipInfo,
    windowsIpInfo,
  };
}

export function launchProtonVpnApp(): {
  ok: boolean;
  launchedPath?: string;
  error?: string;
} {
  const exePath = findProtonExecutable();
  if (!exePath) {
    return {
      ok: false,
      error: 'Aplikasi Proton VPN belum ditemukan di komputer ini.',
    };
  }
  try {
    const child = spawn(exePath, [], {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();
    return { ok: true, launchedPath: exePath };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menjalankan Proton VPN',
    };
  }
}
