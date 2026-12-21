# Deploy FALL AM Web ke Render Free

Paket ini siap push ke GitHub lalu deploy ke Render. Tidak ada dependency,
tidak ada database, tidak ada file upload permanen. Server membaca
`process.env.PORT` (fallback lokal 4173), jadi di Render **jangan isi PORT manual**.

Health check: `GET /healthz` → `{"ok":true,"service":"fall-am-web","status":"up",...}`

## 1. Push ke GitHub

```bash
cd fall-am-web
git init
git add .
git commit -m "FALL AM Web siap deploy Render"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Pastikan di root repo ada: `package.json`, `server.js`, `render.yaml`,
`lib/`, `public/`. Folder `examples/` dan `test/` boleh ikut, tidak mengganggu.

## 2. Deploy di Render (cara Blueprint, paling gampang)

1. Buka https://dashboard.render.com → **New → Blueprint**.
2. Connect akun GitHub, pilih repo FALL AM.
3. Render membaca `render.yaml` otomatis:
   - Service: `fall-am`, runtime Node, plan **Free**, region **Singapore**
   - Build: `npm install` — Start: `npm start`
   - Health check: `/healthz`
4. Klik **Apply / Deploy**. Tunggu build selesai.
5. Buka URL `https://fall-am-xxxx.onrender.com` lalu tes:
   - `/healthz` harus `ok:true`
   - `/api/presets` harus balik data preset
   - `/api/suggest?q=negoro` dan `/api/search?q=negoro+angin`

### Cara manual (tanpa Blueprint)

**New → Web Service** → pilih repo → Region **Singapore** → Runtime **Node**
→ Plan **Free** → Build Command `npm install` → Start Command `npm start`
→ Health Check Path `/healthz` → Create Web Service.
Environment variable tidak ada yang wajib.

## 3. Custom domain am.fall.web.id

1. Di Render: service `fall-am` → **Settings → Custom Domains → Add** →
   isi `am.fall.web.id`.
2. Render menampilkan target CNAME (biasanya `fall-am-xxxx.onrender.com`).
3. Di DNS `fall.web.id` (Cloudflare): buat record
   `CNAME  am  ->  fall-am-xxxx.onrender.com`
   dengan proxy **DNS only (awan abu-abu)** dulu, supaya verifikasi dan
   sertifikat TLS Render tidak bentrok proxy.
4. Tunggu status domain di Render jadi **Verified** dan TLS aktif
   (biasanya beberapa menit). Setelah itu buka https://am.fall.web.id
   dan tes `/healthz`.

## Catatan batas Free

- Sleep setelah ±15 menit tanpa traffic, bangun ±1 menit (cold start).
- Bandwidth outbound ±5 GB/bulan; cukup untuk HTML + JSON API karena
  render MP4 tetap di player browser pusat, bukan lewat server ini.
- Auto-deploy: setiap push ke branch `main` Render deploy ulang otomatis.

## Tes lokal

```bash
npm test
PORT=10000 npm start
# buka http://localhost:10000/healthz
```
