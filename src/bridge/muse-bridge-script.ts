import type { BridgeSelectors } from '../types/app';

/**
 * Build an executable JS snippet that inspects whether a webview is logged in,
 * busy, and has a usable chat composer input.
 */
export function buildProbeScript(selectors: BridgeSelectors): string {
  const cfg = JSON.stringify(selectors);
  return `(() => {
    const cfg = ${cfg};
    const isVisible = (el) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 4 && rect.height > 4;
    };
    const findBySelectors = (csv) => {
      for (const raw of String(csv || '').split(',')) {
        const sel = raw.trim();
        if (!sel) continue;
        try {
          const list = document.querySelectorAll(sel);
          for (const el of list) {
            if (!isVisible(el)) continue;
            if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
              const type = (el.getAttribute('type') || '').toLowerCase();
              const ph = (el.getAttribute('placeholder') || '').toLowerCase();
              const aria = (el.getAttribute('aria-label') || '').toLowerCase();
              if (type === 'search' || ph.includes('search') || aria.includes('search')) continue;
              if (ph.includes('mobile number or email') || aria.includes('mobile number or email')) continue;
            }
            return el;
          }
        } catch {}
      }
      return null;
    };

    const authPane = document.querySelector('[data-testid="native-auth-access-pane"]');
    const loginInput = document.querySelector('input[placeholder*="Mobile number or email" i], input[aria-label*="Mobile number or email" i]');
    const needsLogin = Boolean((authPane && isVisible(authPane)) || (loginInput && isVisible(loginInput)));

    const inputEl = findBySelectors(cfg.inputSelector);
    let sendBtn = findBySelectors(cfg.sendButtonSelector);
    if (!sendBtn && inputEl) {
      const container = inputEl.closest('form') || inputEl.parentElement?.parentElement || inputEl.parentElement;
      if (container) {
        const btns = [...container.querySelectorAll('button')].filter(isVisible);
        sendBtn = btns[btns.length - 1] || null;
      }
    }
    const stopBtn = findBySelectors(cfg.stopButtonSelector);
    const busy = Boolean(stopBtn || document.querySelector('[aria-busy="true"]'));

    let assistantCount = 0;
    for (const raw of String(cfg.assistantMessageSelector || '').split(',')) {
      const sel = raw.trim();
      if (!sel) continue;
      try {
        const found = document.querySelectorAll(sel);
        if (found.length > 0) {
          assistantCount = found.length;
          break;
        }
      } catch {}
    }

    return {
      ready: !needsLogin && Boolean(inputEl),
      needsLogin,
      busy,
      hasInput: Boolean(inputEl),
      hasSendButton: Boolean(sendBtn),
      assistantCount,
      url: location.href,
      title: document.title,
      inputTag: inputEl ? inputEl.tagName.toLowerCase() : undefined,
      detectedInputHint: inputEl ? (inputEl.getAttribute('placeholder') || inputEl.getAttribute('aria-label') || inputEl.className || inputEl.tagName) : undefined
    };
  })()`;
}

/**
 * Build a snippet that inspects visible DOM candidates inside the active Muse page
 * so the user can verify or customize CSS selectors in Kalibrasi Bridge.
 */
export function buildCalibrateScript(): string {
  return `(() => {
    const isVisible = (el) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 4 && rect.height > 4;
    };
    const describe = (el) => {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? '#' + el.id : '';
      const testid = el.getAttribute('data-testid') ? '[data-testid="' + el.getAttribute('data-testid') + '"]' : '';
      const aria = el.getAttribute('aria-label') ? '[aria-label="' + el.getAttribute('aria-label') + '"]' : '';
      const ph = el.getAttribute('placeholder') ? '[placeholder="' + el.getAttribute('placeholder') + '"]' : '';
      return tag + id + testid + aria + ph;
    };
    const inputsFound = [...document.querySelectorAll('textarea, [contenteditable="true"], [role="textbox"], input')]
      .filter(isVisible)
      .slice(0, 10)
      .map(describe);
    const sendButtonsFound = [...document.querySelectorAll('button')]
      .filter(isVisible)
      .slice(0, 15)
      .map(describe);
    const messageCandidatesFound = [...document.querySelectorAll('[data-message-author-role], [data-testid*="message" i], [data-testid*="assistant" i], main article, main [role="article"]')]
      .filter(isVisible)
      .slice(0, 10)
      .map(describe);
    const stopButtonsFound = [...document.querySelectorAll('button[aria-label*="stop" i], button[data-testid*="stop" i]')]
      .filter(isVisible)
      .map(describe);
    const authPane = document.querySelector('[data-testid="native-auth-access-pane"]');
    return {
      url: location.href,
      title: document.title,
      needsLogin: Boolean(authPane && isVisible(authPane)),
      inputsFound,
      sendButtonsFound,
      messageCandidatesFound,
      stopButtonsFound
    };
  })()`;
}

/**
 * Build a script that snapshots current messages, inserts the prompt into the Muse composer,
 * and submits it cleanly.
 */
export function buildSendPromptScript(promptText: string, selectors: BridgeSelectors): string {
  const cfg = JSON.stringify(selectors);
  const textJson = JSON.stringify(promptText);
  return `(async () => {
    const cfg = ${cfg};
    const promptText = ${textJson};

    const isVisible = (el) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 4 && rect.height > 4;
    };

    const findInput = () => {
      for (const raw of String(cfg.inputSelector || '').split(',')) {
        const sel = raw.trim();
        if (!sel) continue;
        try {
          for (const el of document.querySelectorAll(sel)) {
            if (!isVisible(el)) continue;
            const ph = (el.getAttribute('placeholder') || '').toLowerCase();
            const aria = (el.getAttribute('aria-label') || '').toLowerCase();
            if (ph.includes('search') || aria.includes('search')) continue;
            if (ph.includes('mobile number or email') || aria.includes('mobile number or email')) continue;
            return el;
          }
        } catch {}
      }
      return null;
    };

    const collectMessages = () => {
      for (const raw of String(cfg.assistantMessageSelector || '').split(',')) {
        const sel = raw.trim();
        if (!sel) continue;
        try {
          const list = [...document.querySelectorAll(sel)].filter(isVisible);
          if (list.length > 0) {
            return list.map((el) => (el.innerText || el.textContent || '').trim()).filter(Boolean);
          }
        } catch {}
      }
      const mainEl = document.querySelector('main') || document.body;
      const fallback = [...mainEl.querySelectorAll('article, [role="listitem"], [data-message-id]')]
        .filter(isVisible)
        .map((el) => (el.innerText || el.textContent || '').trim())
        .filter((txt) => txt.length > 0);
      return fallback;
    };

    const inputEl = findInput();
    if (!inputEl) {
      return { ok: false, error: 'Kolom input chat Muse tidak ditemukan. Pastikan sudah login dan buka halaman chat.' };
    }

    const beforeTexts = collectMessages();
    window.__multiMuseLastSnapshot = {
      beforeCount: beforeTexts.length,
      beforeLastText: beforeTexts[beforeTexts.length - 1] || '',
      beforeJoined: beforeTexts.slice(-3).join('||'),
      sentAt: Date.now()
    };

    inputEl.focus();
    if (inputEl instanceof HTMLTextAreaElement || inputEl instanceof HTMLInputElement) {
      const proto = inputEl instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (nativeSetter) {
        nativeSetter.call(inputEl, promptText);
      } else {
        inputEl.value = promptText;
      }
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      try {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(inputEl);
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand('insertText', false, promptText);
      } catch {}
      if (((inputEl.innerText || inputEl.textContent || '').trim()) !== promptText.trim()) {
        inputEl.textContent = promptText;
        inputEl.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: promptText }));
      }
    }

    await new Promise((r) => setTimeout(r, 120));

    let sendBtn = null;
    for (const raw of String(cfg.sendButtonSelector || '').split(',')) {
      const sel = raw.trim();
      if (!sel) continue;
      try {
        for (const btn of document.querySelectorAll(sel)) {
          if (isVisible(btn) && !btn.hasAttribute('disabled')) {
            sendBtn = btn;
            break;
          }
        }
        if (sendBtn) break;
      } catch {}
    }

    if (!sendBtn) {
      const form = inputEl.closest('form') || inputEl.parentElement?.parentElement || inputEl.parentElement;
      if (form) {
        const btns = [...form.querySelectorAll('button')].filter((b) => isVisible(b) && !b.hasAttribute('disabled'));
        sendBtn = btns[btns.length - 1] || null;
      }
    }

    if (sendBtn) {
      sendBtn.click();
    } else {
      inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      inputEl.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    }

    return { ok: true, beforeCount: beforeTexts.length };
  })()`;
}

/**
 * Build a script that checks whether a new assistant response has appeared after the last snapshot.
 */
export function buildReadReplyScript(promptText: string, selectors: BridgeSelectors): string {
  const cfg = JSON.stringify(selectors);
  const promptPrefix = JSON.stringify(promptText.slice(0, 72));
  return `(() => {
    const cfg = ${cfg};
    const promptPrefix = ${promptPrefix};

    const isVisible = (el) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 4 && rect.height > 4;
    };

    const authPane = document.querySelector('[data-testid="native-auth-access-pane"]');
    if (authPane && isVisible(authPane)) {
      return { status: 'needs_login', replyText: '', busy: false };
    }

    const collectMessages = () => {
      for (const raw of String(cfg.assistantMessageSelector || '').split(',')) {
        const sel = raw.trim();
        if (!sel) continue;
        try {
          const list = [...document.querySelectorAll(sel)].filter(isVisible);
          if (list.length > 0) {
            return list.map((el) => (el.innerText || el.textContent || '').trim()).filter(Boolean);
          }
        } catch {}
      }
      const mainEl = document.querySelector('main') || document.body;
      return [...mainEl.querySelectorAll('article, [role="listitem"], [data-message-id]')]
        .filter(isVisible)
        .map((el) => (el.innerText || el.textContent || '').trim())
        .filter(Boolean);
    };

    let stopVisible = false;
    for (const raw of String(cfg.stopButtonSelector || '').split(',')) {
      const sel = raw.trim();
      if (!sel) continue;
      try {
        for (const el of document.querySelectorAll(sel)) {
          if (isVisible(el)) {
            stopVisible = true;
            break;
          }
        }
        if (stopVisible) break;
      } catch {}
    }

    const busy = stopVisible || Boolean(document.querySelector('[aria-busy="true"]'));
    const snap = window.__multiMuseLastSnapshot || { beforeCount: 0, beforeLastText: '' };
    const messages = collectMessages();

    const freshCandidates = messages.slice(snap.beforeCount).filter((txt) => {
      if (!txt) return false;
      if (promptPrefix && txt.includes(promptPrefix)) return false;
      if (txt.startsWith('[GRUP DISKUSI MULTI MUSE:')) return false;
      return true;
    });

    let replyText = '';
    if (freshCandidates.length > 0) {
      replyText = freshCandidates[freshCandidates.length - 1] || '';
    } else if (messages.length > 0) {
      const last = messages[messages.length - 1] || '';
      if (
        last &&
        last !== snap.beforeLastText &&
        (!promptPrefix || !last.includes(promptPrefix)) &&
        !last.startsWith('[GRUP DISKUSI MULTI MUSE:')
      ) {
        replyText = last;
      }
    }

    return {
      status: replyText ? (busy ? 'streaming' : 'ready') : 'waiting',
      replyText,
      busy
    };
  })()`;
}
