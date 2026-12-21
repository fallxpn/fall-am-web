# FALL AM Web

Web app scraper/render preset Alight Motion dengan alur seperti situs referensi, tampilan original FALL (pastel neo-brutalism), menu terpisah: Beranda, Cari Preset, Finder Link, Player/Render, Preset Siap, Docs API.

## Jalan
```bash
npm start
# buka http://localhost:4173
```
Tanpa dependency, Node >=18. Server lokal mem-proxy API publik pusat (search, suggest, find, presets) supaya tidak kena CORS.

## Fitur
- Search judul lagu + suggest otomatis, platform TikTok/YouTube
- Finder link preset 5MB/XML dari link TikTok/YouTube/Instagram (fast/deep)
- Player/render deep-link, ganti foto/video/audio dan ekspor MP4 di player browser
- Preset siap pakai dari pusat
- Ganti media di XML lokal + download XML hasil
- Docs API lokal

Tanpa login/cookie, tanpa AM Prem temp-mail. Hormati hak kreator preset.

## Deploy Render Free
Sudah termasuk `render.yaml` (Blueprint: Node, Free, Singapore, health check
`/healthz`). Langkah push GitHub, deploy, dan custom domain `am.fall.web.id`
ada di [DEPLOY-RENDER.md](DEPLOY-RENDER.md). Jangan isi `PORT` manual di
Render — server membaca `process.env.PORT`.
