import type os from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  discoverLocalAddresses,
  isLanWifiIp,
  isTailscaleIp,
  MobileCompanionServer,
  validateMobileCommand,
} from '../electron/mobile-server';

describe('mobile-server helpers & HTTP companion', () => {
  it('identifies Tailscale CGNAT and LAN Wi-Fi IPv4 addresses while ignoring VPN adapters', () => {
    expect(isTailscaleIp('100.64.0.10')).toBe(true);
    expect(isTailscaleIp('192.168.1.50')).toBe(false);
    expect(isLanWifiIp('192.168.1.50')).toBe(true);
    expect(isLanWifiIp('10.0.0.5')).toBe(true);

    const fakeIfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = {
      ProtonVPN: [
        {
          address: '10.2.0.2',
          netmask: '255.255.255.255',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: '10.2.0.2/32',
        },
      ],
      Tailscale: [
        {
          address: '100.64.0.10',
          netmask: '255.255.255.255',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: '100.64.0.10/32',
        },
      ],
      'Wi-Fi': [
        {
          address: '192.168.1.50',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: 'aa:bb:cc:dd:ee:ff',
          internal: false,
          cidr: '192.168.1.50/24',
        },
      ],
    };

    expect(discoverLocalAddresses(fakeIfaces)).toEqual({
      tailscaleIp: '100.64.0.10',
      wifiIp: '192.168.1.50',
    });
  });

  it('validates mobile commands safely and rejects malformed payloads', () => {
    expect(
      validateMobileCommand({ type: 'send_group_message', promptText: '  @Semua halo  ' })
    ).toEqual({
      type: 'send_group_message',
      promptText: '@Semua halo',
    });
    expect(validateMobileCommand({ type: 'send_group_message', promptText: '   ' })).toBeNull();
    expect(
      validateMobileCommand({ type: 'move_task', taskId: 't1', status: 'selesai' })
    ).toEqual({
      type: 'move_task',
      taskId: 't1',
      status: 'selesai',
    });
    expect(
      validateMobileCommand({ type: 'move_task', taskId: 't1', status: 'invalid' })
    ).toBeNull();
    expect(validateMobileCommand({ type: 'unknown_action' })).toBeNull();
  });

  it('serves authenticated snapshot and forwards commands after PIN verification', async () => {
    const received: unknown[] = [];
    const srv = new MobileCompanionServer((cmd) => {
      received.push(cmd);
    });

    const port = 49152 + Math.floor(Math.random() * 10000);
    const status = await srv.configure({ enabled: true, port, pin: '654321' });
    expect(status.running).toBe(true);
    srv.updateSnapshot({ groupName: 'Studio Muse', accounts: [], messages: [], tasks: [] });

    try {
      const unauth = await fetch(`http://127.0.0.1:${port}/api/snapshot`);
      expect(unauth.status).toBe(401);

      const badPin = await fetch(`http://127.0.0.1:${port}/api/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '000000' }),
      });
      expect(badPin.status).toBe(401);

      const authRes = await fetch(`http://127.0.0.1:${port}/api/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '654321' }),
      });
      expect(authRes.status).toBe(200);
      const authJson = (await authRes.json()) as { ok: boolean; token: string };
      expect(authJson.ok).toBe(true);

      const snapRes = await fetch(`http://127.0.0.1:${port}/api/snapshot`, {
        headers: { Authorization: `Bearer ${authJson.token}` },
      });
      expect(snapRes.status).toBe(200);
      const snap = (await snapRes.json()) as { groupName: string };
      expect(snap.groupName).toBe('Studio Muse');

      const cmdRes = await fetch(`http://127.0.0.1:${port}/api/command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authJson.token}`,
        },
        body: JSON.stringify({ type: 'send_group_message', promptText: 'Tes dari iPhone' }),
      });
      expect(cmdRes.status).toBe(200);
      expect(received).toEqual([
        { type: 'send_group_message', promptText: 'Tes dari iPhone' },
      ]);
    } finally {
      await srv.stop();
    }
  });
});
