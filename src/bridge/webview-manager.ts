import type {
  BridgeCalibrationSample,
  BridgeProbeResult,
  BridgeSelectors,
  MuseAccount,
} from '../types/app';
import type { ElectronWebviewElement } from '../types/webview';
import {
  buildCalibrateScript,
  buildProbeScript,
  buildReadReplyScript,
  buildSendPromptScript,
} from './muse-bridge-script';

interface SendResult {
  ok: boolean;
  error?: string;
}

interface ReadReplyResult {
  status: 'waiting' | 'streaming' | 'ready' | 'needs_login';
  replyText: string;
  busy: boolean;
}

/**
 * Registry and command dispatcher for live Electron `<webview>` instances.
 */
export class WebviewManager {
  private readonly webviews = new Map<string, ElectronWebviewElement>();

  register(accountId: string, element: ElectronWebviewElement | null): void {
    if (!element) {
      this.webviews.delete(accountId);
      return;
    }
    this.webviews.set(accountId, element);
  }

  get(accountId: string): ElectronWebviewElement | undefined {
    return this.webviews.get(accountId);
  }

  async probe(
    accountId: string,
    selectors: BridgeSelectors
  ): Promise<BridgeProbeResult | null> {
    const view = this.webviews.get(accountId);
    if (!view) return null;
    try {
      return await view.executeJavaScript<BridgeProbeResult>(buildProbeScript(selectors));
    } catch {
      return null;
    }
  }

  async calibrate(accountId: string): Promise<BridgeCalibrationSample | null> {
    const view = this.webviews.get(accountId);
    if (!view) return null;
    return view.executeJavaScript<BridgeCalibrationSample>(buildCalibrateScript());
  }

  /**
   * Send a prompt into an account's live `<webview>` and wait for its streamed reply to settle.
   */
  async dispatchPrompt(
    account: MuseAccount,
    promptEnvelope: string,
    selectors: BridgeSelectors,
    signal: AbortSignal
  ): Promise<string> {
    const view = this.webviews.get(account.id);
    if (!view) {
      throw new Error(
        `Sesi webview untuk ${account.name} tidak aktif. Aktifkan sesi akun terlebih dahulu.`
      );
    }

    const probe = await this.probe(account.id, selectors);
    if (probe?.needsLogin) {
      throw new Error(
        `${account.name} belum login ke muse.ai. Klik nama ${account.name} di sidebar untuk login sekali.`
      );
    }

    const sendRes = await view.executeJavaScript<SendResult>(
      buildSendPromptScript(promptEnvelope, selectors),
      true
    );

    if (!sendRes?.ok) {
      throw new Error(
        sendRes?.error ||
          `Gagal mengirim pesan ke DOM ${account.name}. Coba cek Kalibrasi Bridge.`
      );
    }

    const startedAt = Date.now();
    const timeoutMs = Math.max(15_000, selectors.replyTimeoutMs || 90_000);
    const settleMs = Math.max(800, selectors.settleMs || 1_800);

    let lastReplyText = '';
    let lastChangedAt = Date.now();

    while (Date.now() - startedAt < timeoutMs) {
      if (signal.aborted) {
        throw new Error('Diskusi dihentikan oleh pengguna.');
      }

      await sleep(550, signal);

      const snapshot = await view.executeJavaScript<ReadReplyResult>(
        buildReadReplyScript(promptEnvelope, selectors)
      );

      if (snapshot.status === 'needs_login') {
        throw new Error(`${account.name} membutuhkan login ulang di muse.ai.`);
      }

      if (snapshot.replyText && snapshot.replyText !== lastReplyText) {
        lastReplyText = snapshot.replyText;
        lastChangedAt = Date.now();
      }

      const settled =
        Boolean(lastReplyText) &&
        !snapshot.busy &&
        Date.now() - lastChangedAt >= settleMs;

      if (settled) {
        return lastReplyText;
      }
    }

    if (lastReplyText.trim()) {
      return lastReplyText.trim();
    }

    throw new Error(
      `Timeout menunggu balasan ${account.name} (${Math.round(timeoutMs / 1000)} dtk). Periksa selektor pesan di Kalibrasi Bridge.`
    );
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
