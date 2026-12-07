# Multi Muse

Aplikasi desktop **Electron + React + TypeScript** untuk mengelola banyak akun **Meta Muse (`https://muse.ai/`)** dengan sesi terisolasi, diskusi grup multi-ronde otomatis, **Workspace Kru**, **Proton VPN Guard + Split Tunneling**, **Live MP3 Player**, efek suara taktil ala Apple, serta **Mobile Web Companion untuk iPhone (Safari + Tailscale/Wi-Fi + PIN)**.

## Fitur Utama

1. **Multi-Akun Terisolasi (`persist:muse-<id>`)**
   - Setiap akun memiliki cookie, cache, dan penyimpanan terisolasi tanpa akun contoh bawaan.
   - Mendukung proxy khusus per akun (`http://` atau `socks5://`), tidur/bangunkan sesi, reset sesi, dan auto-bersih partisi yatim saat startup.
2. **Grup Diskusi Multi-Ronde & Workspace Kru**
   - Mention `@Semua` atau `@NamaAkun` dengan diskusi berurutan hingga 5 ronde.
   - Papan Kanban (`TO DO`, `PROSES`, `TUNGGU ACC`, `SELESAI`), Kotak Masuk, Direktori File, Kalender terjadwal, Pencarian Global, Laporan, dan Auto-ACC.
3. **UI Studio 3D + Apple Sound Engine + Live MP3 Player**
   - Kartu 3D interaktif (`Tilt3DCard`) dengan mode **Dark Studio** & **Light Studio**.
   - Efek suara mikro-akustik Web Audio (sentuh/hover, usap/scrub, klik, toggle, dan notifikasi).
   - Pemutar musik Live MP3 (`src/assets/audio/`) dengan spektrum frekuensi 24-bar *real-time* + dukungan tambah/drop file audio kustom.
4. **Proton VPN Guard & Anti-Leak WebRTC**
   - Verifikasi Dual-IP (`IP Multi Muse` vs `IP Windows/Host`) untuk mode **Split Tunneling (`Include mode`)**, Kill-Switch, dan `disable_non_proxied_udp` untuk mencegah kebocoran WebRTC.
5. **Akses iPhone (Mobile Web Companion)**
   - Server HTTP + Server-Sent Events (port `3847`) dengan PIN 6-digit, QR Code, dan dukungan PWA (*Add to Home Screen* di Safari iPhone) lewat **Tailscale** maupun **Wi-Fi lokal**.

---

## Menjalankan di Windows Desktop

```powershell
npm install
npm run typecheck
npm test
npm run build
npm start
```

Atau jalankan dalam mode development:

```powershell
npm run dev
```

Buat shortcut Desktop Windows:

```powershell
npm run shortcut:desktop
```

---

## Instalasi & Deploy di VPS Linux (Ubuntu / Debian)

### Opsi 1: Install Langsung sebagai Systemd Service (Ubuntu/Debian)

```bash
git clone <URL_REPO_ANDA> multi-muse
cd multi-muse
sudo bash scripts/install-vps.sh
```

Perintah cek status dan log:

```bash
sudo systemctl status multi-muse
journalctl -u multi-muse -f
```

### Opsi 2: Menggunakan Docker Compose

```bash
git clone <URL_REPO_ANDA> multi-muse
cd multi-muse
docker compose up -d --build
```

### Mengakses Multi Muse yang Berjalan di VPS
- **Dari iPhone / Browser (via Tailscale):** buka `http://<IP_TAILSCALE_VPS>:3847` lalu masukkan PIN 6 digit (cek PIN di `multi-muse-state.json` pada direktori data atau via layar noVNC).
- **Login Awal Akun `muse.ai` di VPS (noVNC):** forward port `6080` lewat SSH/Tailscale lalu buka `http://127.0.0.1:6080/vnc.html` untuk melihat jendela desktop Multi Muse.
