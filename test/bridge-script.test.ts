import { describe, expect, it } from 'vitest';
import {
  buildCalibrateScript,
  buildProbeScript,
  buildReadReplyScript,
  buildSendPromptScript,
} from '../src/bridge/muse-bridge-script';
import { DEFAULT_BRIDGE_SELECTORS } from '../src/core/sample-data';

describe('muse-bridge-script', () => {
  it('generates syntactically valid JS for all bridge operations', () => {
    const scripts = [
      buildProbeScript(DEFAULT_BRIDGE_SELECTORS),
      buildCalibrateScript(),
      buildSendPromptScript('Halo kru "Kapal Cuan" \n baris 2 `backtick`', DEFAULT_BRIDGE_SELECTORS),
      buildReadReplyScript('Halo kru "Kapal Cuan"', DEFAULT_BRIDGE_SELECTORS),
    ];

    for (const code of scripts) {
      expect(() => new Function(`return (${code})`)).not.toThrow();
    }
  });
});
