/**
 * Self-contained Apple-inspired mobile PWA companion UI served to iPhone Safari
 * over Tailscale or local Wi-Fi.
 */
export function buildMobileCompanionHtml(): string {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Multi Muse" />
  <meta name="theme-color" content="#080a0f" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="apple-touch-icon" href="/icon.svg" />
  <title>Multi Muse Remote</title>
  <style>
    :root {
      --bg: #07090e;
      --card: rgba(18, 22, 33, 0.88);
      --elevated: rgba(27, 33, 49, 0.92);
      --ring: rgba(255, 255, 255, 0.1);
      --text: #f5f7fb;
      --muted: #8b98b2;
      --orange: #f97316;
      --violet: #8b5cf6;
      --green: #10b981;
      --red: #ef4444;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0; height: 100%; width: 100%;
      background: var(--bg); color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif;
      overflow: hidden;
    }
    body {
      background-image:
        radial-gradient(480px circle at 10% 0%, rgba(249,115,22,0.14), transparent 60%),
        radial-gradient(420px circle at 95% 15%, rgba(139,92,246,0.15), transparent 60%);
    }
    .app {
      height: 100%; display: flex; flex-direction: column;
      padding-top: env(safe-area-inset-top);
    }
    .hidden { display: none !important; }
    .btn {
      border: 1px solid var(--ring); border-radius: 999px;
      background: var(--elevated); color: var(--text);
      font-weight: 700; font-size: 13px; cursor: pointer;
      transition: transform 150ms cubic-bezier(0.22,1,0.36,1), opacity 150ms;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    }
    .btn:active { transform: scale(0.95); }
    .btn-primary {
      background: linear-gradient(135deg, #f97316, #ec4899 58%, #8b5cf6);
      border-color: transparent; color: #fff;
      box-shadow: 0 10px 24px -8px rgba(249,115,22,0.5);
    }
    .btn-green { background: #059669; border-color: transparent; color: #fff; }
    .btn-red { background: #dc2626; border-color: transparent; color: #fff; }
    .card {
      background: var(--card); border: 1px solid var(--ring);
      border-radius: 20px; backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
      box-shadow: 0 14px 34px -16px rgba(0,0,0,0.75);
    }
    /* Auth Screen */
    .auth-wrap {
      flex: 1; display: flex; align-items: center; justify-content: center; padding: 24px;
    }
    .auth-card { width: 100%; max-width: 360px; padding: 24px; text-align: center; }
    .logo-orb {
      width: 58px; height: 58px; border-radius: 20px; margin: 0 auto 14px;
      background: linear-gradient(135deg, #f97316, #ec4899 55%, #7c3aed);
      display: flex; align-items: center; justify-content: center;
      font-size: 26px; font-weight: 900; color: #fff;
      box-shadow: 0 14px 30px -8px rgba(249,115,22,0.55);
    }
    .pin-input {
      width: 100%; height: 52px; border-radius: 16px; border: 1px solid var(--ring);
      background: var(--elevated); color: var(--text); text-align: center;
      font-size: 24px; letter-spacing: 0.35em; font-weight: 800; outline: none;
      margin: 16px 0 12px;
    }
    /* Top Header */
    .topbar {
      padding: 10px 14px; border-bottom: 1px solid var(--ring);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: rgba(12, 15, 22, 0.82); backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px); shrink: 0;
    }
    .pill {
      padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700;
      border: 1px solid var(--ring); background: var(--elevated);
      display: inline-flex; align-items: center; gap: 5px;
    }
    .dot { width: 7px; height: 7px; border-radius: 999px; display: inline-block; }
    .main { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
    .scroll { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 14px; }
    /* Chat Feed */
    .msg-row { display: flex; margin-bottom: 10px; gap: 8px; align-items: flex-start; }
    .msg-row.user { justify-content: flex-end; }
    .msg-bubble {
      max-width: 84%; padding: 10px 13px; border-radius: 18px; font-size: 13px;
      line-height: 1.45; white-space: pre-wrap; word-break: break-word;
    }
    .msg-bubble.user {
      background: linear-gradient(135deg, #f97316, #ea580c); color: #fff;
      border-bottom-right-radius: 4px;
    }
    .msg-bubble.agent {
      background: var(--card); border: 1px solid var(--ring);
      border-bottom-left-radius: 4px;
    }
    .msg-bubble.system {
      max-width: 95%; margin: 0 auto; font-size: 11px;
      background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.35);
      color: #fbbf24; border-radius: 14px; text-align: center;
    }
    .avatar {
      width: 30px; height: 30px; border-radius: 12px; color: #fff; font-weight: 800;
      font-size: 12px; display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .composer {
      padding: 10px 12px; border-top: 1px solid var(--ring);
      background: rgba(12, 15, 22, 0.88); backdrop-filter: blur(20px);
    }
    .chips { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 8px; }
    .chip {
      padding: 5px 11px; border-radius: 999px; font-size: 11px; font-weight: 700;
      border: 1px solid var(--ring); background: var(--elevated); color: var(--text);
      white-space: nowrap; cursor: pointer;
    }
    .composer-row { display: flex; gap: 8px; align-items: flex-end; }
    .textarea {
      flex: 1; min-height: 40px; max-height: 110px; border-radius: 16px;
      border: 1px solid var(--ring); background: var(--elevated); color: var(--text);
      padding: 10px 12px; font-size: 14px; outline: none; resize: none;
      font-family: inherit;
    }
    /* Bottom Tabs */
    .tabbar {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
      padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
      border-top: 1px solid var(--ring); background: rgba(10, 12, 18, 0.94);
      backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
    }
    .tabbtn {
      height: 42px; border-radius: 14px; border: 1px solid transparent;
      background: transparent; color: var(--muted); font-size: 12px; font-weight: 700;
      cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;
    }
    .tabbtn.active {
      background: rgba(249,115,22,0.14); border-color: rgba(249,115,22,0.45);
      color: #fb923c;
    }
    .badge {
      padding: 1px 6px; border-radius: 999px; font-size: 10px; font-weight: 800;
      background: var(--red); color: #fff;
    }
    .task-card { padding: 12px; margin-bottom: 10px; }
    .field {
      width: 100%; height: 38px; border-radius: 12px; border: 1px solid var(--ring);
      background: var(--elevated); color: var(--text); padding: 0 10px; font-size: 13px;
      outline: none;
    }
  </style>
</head>
<body>
  <div class="app">
    <!-- PIN Lock Screen -->
    <div id="authScreen" class="auth-wrap">
      <div class="card auth-card">
        <div class="logo-orb">M</div>
        <div style="font-size:19px;font-weight:800;letter-spacing:-0.02em;">Multi Muse Remote</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px;">
          Masukkan PIN 6 digit dari aplikasi Multi Muse di PC Anda
        </div>
        <form id="authForm">
          <input id="pinInput" class="pin-input" type="password" inputmode="numeric" maxlength="12" placeholder="••••••" autocomplete="one-time-code" required />
          <button type="submit" class="btn btn-primary" style="width:100%;height:44px;font-size:14px;">
            Masuk ke Studio
          </button>
          <div id="authErr" style="font-size:12px;color:#f87171;margin-top:10px;"></div>
        </form>
      </div>
    </div>

    <!-- Main Companion Shell -->
    <div id="shell" class="hidden" style="display:flex;flex-direction:column;height:100%;">
      <header class="topbar">
        <div style="min-width:0;">
          <div id="headerGroup" style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            Studio Muse
          </div>
          <div id="headerMeta" style="font-size:11px;color:var(--muted);">Menghubungkan...</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <span id="vpnBadge" class="pill">VPN...</span>
          <span id="liveBadge" class="pill"><span class="dot" style="background:var(--green);"></span>Live</span>
        </div>
      </header>

      <!-- Tab 1: Grup Chat -->
      <section id="tabGroup" class="main">
        <div id="progressBar" class="hidden" style="padding:8px 14px;background:rgba(249,115,22,0.16);border-bottom:1px solid rgba(249,115,22,0.35);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
          <span id="progressText" style="color:#fb923c;font-weight:700;">Memproses...</span>
          <button id="stopBtn" type="button" class="btn btn-red" style="padding:4px 12px;font-size:11px;">Stop</button>
        </div>
        <div id="chatScroll" class="scroll"></div>
        <div class="composer">
          <div id="mentionChips" class="chips"></div>
          <div class="composer-row">
            <textarea id="promptBox" class="textarea" rows="1" placeholder="Tulis perintah ke Muse..."></textarea>
            <button id="sendBtn" type="button" class="btn btn-primary" style="height:40px;padding:0 16px;">Kirim</button>
          </div>
        </div>
      </section>

      <!-- Tab 2: Tugas -->
      <section id="tabTasks" class="main hidden">
        <div style="padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--ring);">
          <div style="display:flex;gap:6px;overflow-x:auto;" id="taskFilterRow"></div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button id="autoAccBtn" type="button" class="btn btn-green hidden" style="padding:6px 10px;font-size:11px;">Auto-ACC</button>
            <button id="newTaskToggleBtn" type="button" class="btn btn-primary" style="padding:6px 12px;font-size:11px;">+ Tugas</button>
          </div>
        </div>
        <form id="newTaskForm" class="card hidden" style="margin:10px 14px 0;padding:12px;display:flex;flex-direction:column;gap:8px;">
          <input id="taskTitleInput" class="field" placeholder="Judul tugas baru..." required />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select id="taskAssigneeSelect" class="field"></select>
            <select id="taskPrioritySelect" class="field">
              <option value="Normal">Normal</option>
              <option value="Tinggi">Tinggi</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary" style="height:36px;">Simpan Tugas</button>
        </form>
        <div id="tasksList" class="scroll"></div>
      </section>

      <!-- Tab 3: Status Akun & VPN -->
      <section id="tabStatus" class="main hidden">
        <div id="statusScroll" class="scroll"></div>
      </section>

      <nav class="tabbar">
        <button type="button" class="tabbtn active" data-tab="group">Grup</button>
        <button type="button" class="tabbtn" data-tab="tasks">Tugas <span id="accBadge" class="badge hidden">0</span></button>
        <button type="button" class="tabbtn" data-tab="status">Akun &amp; VPN</button>
      </nav>
    </div>
  </div>

  <script>
    (function () {
      let state = null;
      let activeTab = 'group';
      let taskFilter = 'all';
      let eventSource = null;
      let pollTimer = null;
      let audioCtx = null;

      function tapSound() {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          if (!audioCtx) audioCtx = new Ctx();
          if (audioCtx.state === 'suspended') audioCtx.resume();
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, audioCtx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(240, audioCtx.currentTime + 0.022);
          g.gain.setValueAtTime(0.06, audioCtx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.024);
          osc.connect(g); g.connect(audioCtx.destination);
          osc.start(); osc.stop(audioCtx.currentTime + 0.03);
        } catch {}
      }

      function esc(str) {
        return String(str ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function fmtTime(ts) {
        try {
          return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        } catch { return ''; }
      }

      async function api(url, opts) {
        const token = sessionStorage.getItem('mm_token') || '';
        const headers = Object.assign({ 'Content-Type': 'application/json' }, opts && opts.headers || {});
        if (token) headers['Authorization'] = 'Bearer ' + token;
        const res = await fetch(url, Object.assign({}, opts, { headers }));
        if (res.status === 401) {
          showAuth();
          throw new Error('Unauthorized');
        }
        return res.json();
      }

      function showAuth() {
        document.getElementById('authScreen').classList.remove('hidden');
        document.getElementById('shell').classList.add('hidden');
        if (eventSource) { eventSource.close(); eventSource = null; }
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      }

      function showShell() {
        document.getElementById('authScreen').classList.add('hidden');
        document.getElementById('shell').classList.remove('hidden');
      }

      async function sendCmd(cmd) {
        tapSound();
        await api('/api/command', { method: 'POST', body: JSON.stringify(cmd) });
        setTimeout(() => { void refreshSnapshot(); }, 180);
      }

      async function refreshSnapshot() {
        try {
          const snap = await api('/api/snapshot');
          applySnapshot(snap);
        } catch {}
      }

      function startLiveStream() {
        if (eventSource) eventSource.close();
        const token = sessionStorage.getItem('mm_token') || '';
        const qs = token ? ('?token=' + encodeURIComponent(token)) : '';
        eventSource = new EventSource('/api/events' + qs);
        eventSource.addEventListener('snapshot', (ev) => {
          try {
            applySnapshot(JSON.parse(ev.data));
          } catch {}
        });
        eventSource.onerror = () => {
          document.getElementById('liveBadge').innerHTML = '<span class="dot" style="background:#f59e0b;"></span>Sync';
        };
        eventSource.onopen = () => {
          document.getElementById('liveBadge').innerHTML = '<span class="dot" style="background:var(--green);"></span>Live';
        };
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(() => { void refreshSnapshot(); }, 4000);
      }

      function applySnapshot(snap) {
        if (!snap) return;
        const prevCount = state && state.messages ? state.messages.length : 0;
        state = snap;

        document.getElementById('headerGroup').textContent = snap.groupName || 'Studio Muse';
        const activeAccs = (snap.accounts || []).filter(a => a.includeInGroup);
        document.getElementById('headerMeta').textContent =
          (snap.accounts || []).length + ' akun · ' + activeAccs.length + ' ikut grup';

        const vpn = snap.vpnStatus;
        const vpnBadge = document.getElementById('vpnBadge');
        if (vpn && vpn.killSwitchBlocking) {
          vpnBadge.textContent = 'VPN Putus';
          vpnBadge.style.color = '#f87171';
          vpnBadge.style.borderColor = 'rgba(239,68,68,0.5)';
        } else if (vpn && vpn.protected) {
          vpnBadge.textContent = 'VPN · ' + (vpn.countryCode || 'OK');
          vpnBadge.style.color = '#34d399';
          vpnBadge.style.borderColor = 'rgba(16,185,129,0.45)';
        } else {
          vpnBadge.textContent = 'VPN Off';
          vpnBadge.style.color = 'var(--muted)';
          vpnBadge.style.borderColor = 'var(--ring)';
        }

        // Progress bar
        const pb = document.getElementById('progressBar');
        if (snap.isRunningDiscussion) {
          pb.classList.remove('hidden');
          document.getElementById('progressText').textContent = snap.discussionProgress || 'Memproses diskusi...';
        } else {
          pb.classList.add('hidden');
        }

        // Badge waiting ACC
        const waitingAcc = (snap.tasks || []).filter(t => t.status === 'tunggu_acc').length;
        const accBadge = document.getElementById('accBadge');
        if (waitingAcc > 0) {
          accBadge.textContent = String(waitingAcc);
          accBadge.classList.remove('hidden');
        } else {
          accBadge.classList.add('hidden');
        }

        renderChat(prevCount !== (snap.messages || []).length);
        renderTasks();
        renderStatus();
      }

      function renderChat(shouldScroll) {
        if (!state) return;
        const box = document.getElementById('chatScroll');
        const msgs = state.messages || [];
        if (msgs.length === 0) {
          box.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:13px;padding:48px 16px;">Belum ada pesan di grup. Ketik perintah di bawah untuk mulai.</div>';
        } else {
          box.innerHTML = msgs.map((m) => {
            if (m.senderType === 'user') {
              return '<div class="msg-row user"><div class="msg-bubble user"><div style="font-size:10px;opacity:0.8;margin-bottom:3px;"><strong>' +
                esc(m.senderName) + '</strong> · ' + fmtTime(m.timestamp) + '</div>' + esc(m.content) + '</div></div>';
            }
            if (m.senderType === 'system') {
              return '<div class="msg-row"><div class="msg-bubble system"><strong>' + esc(m.senderName) + ':</strong> ' + esc(m.content) + '</div></div>';
            }
            const col = esc(m.senderColor || '#f97316');
            const initial = esc((m.senderName || 'M').slice(0, 1).toUpperCase());
            const roundInfo = m.round ? (' · Ronde ' + m.round + '/' + (m.maxRounds || state.maxRounds)) : '';
            return '<div class="msg-row">' +
              '<div class="avatar" style="background:' + col + ';">' + initial + '</div>' +
              '<div class="msg-bubble agent">' +
                '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">' +
                  '<strong style="font-size:12px;">' + esc(m.senderName) + '</strong>' +
                  (m.senderRole ? '<span style="font-size:10px;color:var(--muted);">' + esc(m.senderRole) + '</span>' : '') +
                  '<span style="font-size:10px;color:#fb923c;font-weight:700;">' + esc(roundInfo) + '</span>' +
                  '<span style="font-size:10px;color:var(--muted);margin-left:auto;">' + fmtTime(m.timestamp) + '</span>' +
                '</div>' +
                '<div>' + esc(m.content) + '</div>' +
              '</div></div>';
          }).join('');
        }
        if (shouldScroll) {
          box.scrollTop = box.scrollHeight;
        }

        // Mention chips
        const chipsEl = document.getElementById('mentionChips');
        const accounts = state.accounts || [];
        chipsEl.innerHTML = ['<button type="button" class="chip" data-mention="@Semua" style="border-color:rgba(249,115,22,0.5);color:#fb923c;">@Semua</button>']
          .concat(accounts.map(a => '<button type="button" class="chip" data-mention="@' + esc(a.name) + '">@' + esc(a.name) + '</button>'))
          .join('');
      }

      function renderTasks() {
        if (!state) return;
        const tasks = state.tasks || [];
        const accounts = state.accounts || [];
        const waitingAcc = tasks.filter(t => t.status === 'tunggu_acc').length;
        const autoAccBtn = document.getElementById('autoAccBtn');
        if (waitingAcc > 0) {
          autoAccBtn.classList.remove('hidden');
          autoAccBtn.textContent = 'Auto-ACC (' + waitingAcc + ')';
        } else {
          autoAccBtn.classList.add('hidden');
        }

        const sel = document.getElementById('taskAssigneeSelect');
        if (sel && sel.options.length !== accounts.length) {
          sel.innerHTML = accounts.map(a => '<option value="' + esc(a.id) + '">' + esc(a.name) + '</option>').join('');
        }

        const filters = [
          { id: 'all', label: 'Semua' },
          { id: 'todo', label: 'TO DO' },
          { id: 'proses', label: 'PROSES' },
          { id: 'tunggu_acc', label: 'TUNGGU ACC' },
          { id: 'selesai', label: 'SELESAI' },
        ];
        document.getElementById('taskFilterRow').innerHTML = filters.map(f =>
          '<button type="button" class="chip" data-tfilter="' + f.id + '" style="' +
          (taskFilter === f.id ? 'background:var(--orange);border-color:var(--orange);color:#fff;' : '') +
          '">' + f.label + '</button>'
        ).join('');

        const visible = taskFilter === 'all' ? tasks : tasks.filter(t => t.status === taskFilter);
        const listEl = document.getElementById('tasksList');
        if (visible.length === 0) {
          listEl.innerHTML = '<div style="text-align:center;color:var(--muted);font-size:13px;padding:40px 16px;">Belum ada tugas di kategori ini.</div>';
          return;
        }
        const nextMap = { todo: 'proses', proses: 'tunggu_acc', tunggu_acc: 'selesai', selesai: 'selesai' };
        const prevMap = { todo: 'todo', proses: 'todo', tunggu_acc: 'proses', selesai: 'tunggu_acc' };
        const labels = { todo: 'TO DO', proses: 'PROSES', tunggu_acc: 'TUNGGU ACC', selesai: 'SELESAI' };

        listEl.innerHTML = visible.map(t => {
          const acc = accounts.find(a => a.id === t.assigneeId);
          return '<div class="card task-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
              '<span style="font-size:10px;font-weight:800;color:#fb923c;">' + esc(labels[t.status] || t.status) + ' · ' + esc(t.priority) + '</span>' +
              '<span style="font-size:11px;color:var(--muted);">' + esc(acc ? acc.name : '-') + '</span>' +
            '</div>' +
            '<div style="font-size:14px;font-weight:700;margin-bottom:4px;">' + esc(t.title) + '</div>' +
            (t.description ? '<div style="font-size:12px;color:var(--muted);margin-bottom:10px;">' + esc(t.description) + '</div>' : '') +
            '<div style="display:flex;gap:6px;justify-content:flex-end;">' +
              (t.status !== 'todo' ? '<button type="button" class="btn" data-move="' + esc(t.id) + '" data-next="' + prevMap[t.status] + '" style="padding:5px 10px;font-size:11px;">←</button>' : '') +
              (t.status === 'tunggu_acc' ? '<button type="button" class="btn btn-green" data-acc="' + esc(t.id) + '" style="padding:5px 12px;font-size:11px;">ACC</button>' : '') +
              (t.status !== 'selesai' ? '<button type="button" class="btn" data-move="' + esc(t.id) + '" data-next="' + nextMap[t.status] + '" style="padding:5px 10px;font-size:11px;">→</button>' : '') +
            '</div>' +
          '</div>';
        }).join('');
      }

      function renderStatus() {
        if (!state) return;
        const vpn = state.vpnStatus || {};
        const accounts = state.accounts || [];
        const runtimeMap = state.runtimeMap || {};
        const el = document.getElementById('statusScroll');

        const vpnHtml = '<div class="card" style="padding:14px;margin-bottom:12px;">' +
          '<div style="font-size:13px;font-weight:800;margin-bottom:8px;">Proton VPN US &amp; Split Tunneling</div>' +
          '<div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:5px;"><span style="color:var(--muted);">IP Multi Muse</span><strong>' + esc((vpn.countryCode || '?') + ' · ' + (vpn.publicIp || '-')) + '</strong></div>' +
          '<div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:5px;"><span style="color:var(--muted);">IP Windows PC</span><span>' + esc((vpn.windowsCountryCode || '?') + ' · ' + (vpn.windowsIp || '-')) + '</span></div>' +
          '<div style="font-size:12px;display:flex;justify-content:space-between;"><span style="color:var(--muted);">Status</span><strong style="color:' + (vpn.killSwitchBlocking ? '#f87171' : vpn.protected ? '#34d399' : '#fbbf24') + ';">' +
            esc(vpn.splitTunnelStatus === 'verified_app_only' ? 'US App-Only OK' : vpn.killSwitchBlocking ? 'Kill-Switch Blokir' : vpn.protected ? 'Terlindungi' : 'VPN Off') +
          '</strong></div>' +
        '</div>';

        const accHtml = accounts.map(a => {
          const rt = runtimeMap[a.id] || {};
          const status = !a.activeSession ? 'Tidur' : (rt.status === 'online' ? 'Online' : rt.status === 'busy' ? 'Mengetik...' : rt.status === 'needs_login' ? 'Perlu Login' : 'Memuat...');
          return '<div class="card" style="padding:12px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
            '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
              '<div class="avatar" style="background:' + esc(a.color) + ';">' + esc(a.name.slice(0,1).toUpperCase()) + '</div>' +
              '<div style="min-width:0;">' +
                '<div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(a.name) + ' <span style="font-weight:500;color:var(--muted);">· ' + esc(a.role) + '</span></div>' +
                '<div style="font-size:11px;color:var(--muted);">' + esc(status) + ' · ' + (a.replyCount || 0) + ' balasan</div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn" data-toggle-group="' + esc(a.id) + '" style="padding:6px 10px;font-size:11px;' +
              (a.includeInGroup ? 'background:rgba(249,115,22,0.18);border-color:rgba(249,115,22,0.5);color:#fb923c;' : '') +
            '">' + (a.includeInGroup ? 'Ikut Grup ✓' : 'Non-Grup') + '</button>' +
          '</div>';
        }).join('');

        el.innerHTML = vpnHtml +
          '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:8px 4px;">AKUN MUSE AKTIF</div>' +
          accHtml +
          '<button id="logoutBtn" type="button" class="btn" style="width:100%;height:42px;margin-top:12px;color:#f87171;">Kunci / Ganti PIN</button>';
      }

      // Event wiring
      document.getElementById('authForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const pin = document.getElementById('pinInput').value.trim();
        const errEl = document.getElementById('authErr');
        errEl.textContent = '';
        try {
          const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            errEl.textContent = data.error || 'PIN salah';
            return;
          }
          if (data.token) sessionStorage.setItem('mm_token', data.token);
          tapSound();
          showShell();
          await refreshSnapshot();
          startLiveStream();
        } catch {
          errEl.textContent = 'Gagal terhubung ke server PC';
        }
      });

      document.querySelectorAll('.tabbtn').forEach(btn => {
        btn.addEventListener('click', () => {
          tapSound();
          activeTab = btn.dataset.tab;
          document.querySelectorAll('.tabbtn').forEach(b => b.classList.toggle('active', b === btn));
          document.getElementById('tabGroup').classList.toggle('hidden', activeTab !== 'group');
          document.getElementById('tabTasks').classList.toggle('hidden', activeTab !== 'tasks');
          document.getElementById('tabStatus').classList.toggle('hidden', activeTab !== 'status');
        });
      });

      document.getElementById('mentionChips').addEventListener('click', (e) => {
        const chip = e.target.closest('[data-mention]');
        if (!chip) return;
        tapSound();
        const box = document.getElementById('promptBox');
        const cur = box.value;
        const sep = cur && !cur.endsWith(' ') ? ' ' : '';
        box.value = cur + sep + chip.dataset.mention + ' ';
        box.focus();
      });

      document.getElementById('sendBtn').addEventListener('click', () => {
        const box = document.getElementById('promptBox');
        const txt = box.value.trim();
        if (!txt || (state && state.isRunningDiscussion)) return;
        box.value = '';
        void sendCmd({ type: 'send_group_message', promptText: txt });
      });

      document.getElementById('stopBtn').addEventListener('click', () => {
        void sendCmd({ type: 'stop_discussion' });
      });

      document.getElementById('autoAccBtn').addEventListener('click', () => {
        void sendCmd({ type: 'run_auto_acc' });
      });

      document.getElementById('newTaskToggleBtn').addEventListener('click', () => {
        tapSound();
        document.getElementById('newTaskForm').classList.toggle('hidden');
      });

      document.getElementById('newTaskForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('taskTitleInput').value.trim();
        if (!title) return;
        const assigneeId = document.getElementById('taskAssigneeSelect').value || '';
        const priority = document.getElementById('taskPrioritySelect').value || 'Normal';
        document.getElementById('taskTitleInput').value = '';
        document.getElementById('newTaskForm').classList.add('hidden');
        void sendCmd({ type: 'create_task', title, description: '', assigneeId, priority });
      });

      document.getElementById('tabTasks').addEventListener('click', (e) => {
        const f = e.target.closest('[data-tfilter]');
        if (f) { tapSound(); taskFilter = f.dataset.tfilter; renderTasks(); return; }
        const acc = e.target.closest('[data-acc]');
        if (acc) { void sendCmd({ type: 'approve_task', taskId: acc.dataset.acc }); return; }
        const mv = e.target.closest('[data-move]');
        if (mv) { void sendCmd({ type: 'move_task', taskId: mv.dataset.move, status: mv.dataset.next }); }
      });

      document.getElementById('tabStatus').addEventListener('click', (e) => {
        const tg = e.target.closest('[data-toggle-group]');
        if (tg) { void sendCmd({ type: 'toggle_include_in_group', accountId: tg.dataset.toggleGroup }); return; }
        if (e.target.id === 'logoutBtn') {
          sessionStorage.removeItem('mm_token');
          void fetch('/api/logout', { method: 'POST' }).finally(() => showAuth());
        }
      });

      // Attempt existing cookie session on load
      api('/api/snapshot').then((snap) => {
        showShell();
        applySnapshot(snap);
        startLiveStream();
      }).catch(() => {
        showAuth();
      });
    })();
  </script>
</body>
</html>`;
}
