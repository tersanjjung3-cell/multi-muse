import type os from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  detectVpnTunnelAdapters,
  evaluateSplitTunnelAndProtection,
  isProtonIspName,
  shouldKillSwitchBlock,
} from '../electron/vpn-monitor';

describe('vpn-monitor helpers', () => {
  it('detects active Proton/WireGuard tunnel interfaces and ignores loopback-only interfaces', () => {
    const fakeInterfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = {
      'Loopback Pseudo-Interface 1': [
        {
          address: '127.0.0.1',
          netmask: '255.0.0.0',
          family: 'IPv4',
          mac: '00:00:00:00:00:00',
          internal: true,
          cidr: '127.0.0.1/8',
        },
      ],
      'Wi-Fi': [
        {
          address: '192.168.1.25',
          netmask: '255.255.255.0',
          family: 'IPv4',
          mac: 'aa:bb:cc:dd:ee:ff',
          internal: false,
          cidr: '192.168.1.25/24',
        },
      ],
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
    };

    expect(detectVpnTunnelAdapters(fakeInterfaces)).toEqual(['ProtonVPN']);
  });

  it('identifies Proton ISP names and computes Kill-Switch blocking accurately', () => {
    expect(isProtonIspName('Proton AG')).toBe(true);
    expect(isProtonIspName('Telkom Indonesia')).toBe(false);

    expect(
      shouldKillSwitchBlock({
        killSwitchEnabled: true,
        tunnelActive: false,
        globalProxyActive: false,
      })
    ).toBe(true);

    expect(
      shouldKillSwitchBlock({
        killSwitchEnabled: true,
        tunnelActive: true,
        globalProxyActive: false,
        countryMismatch: true,
      })
    ).toBe(true);

    expect(
      shouldKillSwitchBlock({
        killSwitchEnabled: true,
        tunnelActive: true,
        globalProxyActive: false,
        countryMismatch: false,
      })
    ).toBe(false);
  });

  it('verifies US-only app Split Tunneling vs all-Windows VPN vs app-not-in-tunnel', () => {
    // 1. Ideal case: Multi Muse exits via US Proton AG while Windows exits via ID Telkom
    expect(
      evaluateSplitTunnelAndProtection({
        tunnelAdapters: ['ProtonVPN'],
        appIpInfo: { ip: '185.159.157.10', countryCode: 'US', isp: 'Proton AG' },
        windowsIpInfo: { ip: '114.10.22.5', countryCode: 'ID', isp: 'Telkom Indonesia' },
        globalProxyActive: false,
        killSwitchEnabled: true,
        requiredCountryCode: 'US',
      })
    ).toEqual({
      tunnelActive: true,
      protected: true,
      countryMismatch: false,
      killSwitchBlocking: false,
      splitTunnelStatus: 'verified_app_only',
    });

    // 2. Proton adapter active, but electron.exe was NOT added to Include-only list
    expect(
      evaluateSplitTunnelAndProtection({
        tunnelAdapters: ['ProtonVPN'],
        appIpInfo: { ip: '114.10.22.5', countryCode: 'ID', isp: 'Telkom Indonesia' },
        windowsIpInfo: { ip: '114.10.22.5', countryCode: 'ID', isp: 'Telkom Indonesia' },
        globalProxyActive: false,
        killSwitchEnabled: true,
        requiredCountryCode: 'US',
      })
    ).toEqual({
      tunnelActive: false,
      protected: false,
      countryMismatch: true,
      killSwitchBlocking: true,
      splitTunnelStatus: 'app_not_in_tunnel',
    });

    // 3. Whole Windows is on US VPN (Split Tunneling not enabled)
    expect(
      evaluateSplitTunnelAndProtection({
        tunnelAdapters: ['ProtonVPN'],
        appIpInfo: { ip: '185.159.157.10', countryCode: 'US', isp: 'Proton AG' },
        windowsIpInfo: { ip: '185.159.157.10', countryCode: 'US', isp: 'Proton AG' },
        globalProxyActive: false,
        killSwitchEnabled: true,
        requiredCountryCode: 'US',
      })
    ).toEqual({
      tunnelActive: true,
      protected: true,
      countryMismatch: false,
      killSwitchBlocking: false,
      splitTunnelStatus: 'all_windows_vpn',
    });

    // 4. Split Tunneling works, but connected to SG while target is US
    expect(
      evaluateSplitTunnelAndProtection({
        tunnelAdapters: ['ProtonVPN'],
        appIpInfo: { ip: '149.102.240.5', countryCode: 'SG', isp: 'Proton AG' },
        windowsIpInfo: { ip: '114.10.22.5', countryCode: 'ID', isp: 'Telkom Indonesia' },
        globalProxyActive: false,
        killSwitchEnabled: true,
        requiredCountryCode: 'US',
      })
    ).toEqual({
      tunnelActive: true,
      protected: true,
      countryMismatch: true,
      killSwitchBlocking: true,
      splitTunnelStatus: 'verified_app_only',
    });
  });
});
