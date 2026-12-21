'use strict';
const fs = require('fs');
const path = require('path');

const BASE = 'https://am.izzxd.my.id';
const MAX_BYTES = 50 * 1024 * 1024;

class AmClient {
  constructor({ base = BASE, fetchImpl = globalThis.fetch, delayMs = 800 } = {}) {
    if (!fetchImpl) throw new Error('Node >=18 dibutuhkan (fetch bawaan).');
    this.base = base.replace(/\/$/, '');
    this.fetch = fetchImpl;
    this.delayMs = delayMs;
    this.last = 0;
  }
  async _wait() {
    const wait = this.last + this.delayMs - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    this.last = Date.now();
  }
  async _get(pathname, params = {}, attempt = 0) {
    await this._wait();
    const url = new URL(this.base + pathname);
    for (const [k, v] of Object.entries(params)) if (v != null && v !== '') url.searchParams.set(k, v);
    let res;
    try {
      res = await this.fetch(url, { headers: { 'User-Agent': 'fall-am-scraper/2.0 (+https://am.izzxd.my.id/docs)', Accept: 'application/json' }, signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined });
    } catch (e) {
      if (attempt < 2) { await new Promise(r => setTimeout(r, 1000 * 2 ** attempt)); return this._get(pathname, params, attempt + 1); }
      throw new Error(`Network/timeout ${pathname}: ${e.message}`);
    }
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { throw new Error(`Respon bukan JSON (HTTP ${res.status}) dari ${pathname}`); }
    if (res.status === 429 && attempt < 2) {
      const ra = Number(res.headers.get && res.headers.get('retry-after')) || 2 ** attempt * 2;
      await new Promise(r => setTimeout(r, Math.min(ra, 30) * 1000));
      return this._get(pathname, params, attempt + 1);
    }
    if (!res.ok || json.ok === false) throw new Error(`[${res.status}] ${json.error || json.message || pathname}`);
    return json;
  }
  suggest(q) { return this._get('/api/suggest', { q }); }
  search(q, { platform = 'tiktok', cursor } = {}) { return this._get('/api/search', { q, p: platform, cursor }); }
  find(url, { mode = 'fast' } = {}) { return this._get('/api/find', { url, mode }); }
  presets() { return this._get('/api/presets'); }
  defaultPreset() { return this._get('/api/default-preset'); }
  projectXml(alightUrl, version) { return this._get('/api/project-xml', { url: alightUrl, version }); }
  driveXml(url) { return this._get('/api/drive-xml', { url }); }
  audioUrl(url) { return `${this.base}/api/audio?url=${encodeURIComponent(url)}`; }
  videoUrl(url) { return `${this.base}/api/video?url=${encodeURIComponent(url)}`; }

  playerUrl({ alight, xml, preset, resolution } = {}) {
    const u = new URL(this.base + '/player/preset');
    if (alight) u.searchParams.set('alight', alight);
    if (xml) u.searchParams.set('xml', xml);
    if (preset) u.searchParams.set('preset', preset);
    if (resolution) u.searchParams.set('res', resolution);
    return u.toString();
  }

  async download(url, outFile) {
    const u = new URL(url, this.base);
    if (u.protocol !== 'https:') throw new Error('Hanya URL https yang boleh diunduh.');
    await this._wait();
    const res = await this.fetch(u, { headers: { 'User-Agent': 'fall-am-scraper/1.0' } });
    if (!res.ok) throw new Error(`Download gagal HTTP ${res.status}: ${u}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error(`File terlalu besar (${buf.length} byte, maks ${MAX_BYTES}).`);
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, buf);
    return { file: outFile, bytes: buf.length, contentType: res.headers.get('content-type') };
  }
}

// Ambil semua link preset (5MB alightcreative / XML / drive) dari respon /api/find apa pun bentuknya.
function extractPresetLinks(data) {
  const found = new Map();
  const walk = (v) => {
    if (typeof v === 'string') {
      for (const m of v.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
        const url = m[0].replace(/[),.]+$/, '');
        let type = null;
        if (/alightcreative\.com\/am\/share\//.test(url)) type = '5mb';
        else if (/\.xml(\?|$)/i.test(url) || /\/api\/(pkg|project-xml|drive-xml)/.test(url)) type = 'xml';
        else if (/drive\.google\.com/.test(url)) type = 'drive';
        if (type && !found.has(url)) found.set(url, { type, url });
      }
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(data);
  return [...found.values()];
}

// Ganti referensi media di XML preset milik user dengan file media user sendiri.
// Hanya menyentuh atribut src/uri/path pada tag media/image/video/audio.
function replaceMedia(xml, { image, video, audio } = {}) {
  const map = { image, video, audio };
  let replaced = 0;
  const out = xml.replace(/<(media|image|video|audio|layer|shape)\b[^>]*>/gi, (tag, name) => {
    const kind = /audio/i.test(tag) ? 'audio' : /video/i.test(tag) ? 'video' : 'image';
    const file = map[kind] || map.image;
    if (!file) return tag;
    if (!/\b(src|uri|path|filename)\s*=/i.test(tag)) return tag;
    replaced++;
    return tag.replace(/\b(src|uri|path|filename)\s*=\s*"[^"]*"/i, `$1="${file}"`);
  });
  return { xml: out, replaced };
}

function xmlInfo(xml) {
  const get = (re) => { const m = xml.match(re); return m ? m[1] : null; };
  return {
    title: get(/<title>([^<]+)<\/title>/i) || get(/\btitle="([^"]+)"/i),
    width: Number(get(/\bwidth="(\d+)"/i)) || null,
    height: Number(get(/\bheight="(\d+)"/i)) || null,
    fps: Number(get(/\bfps="([\d.]+)"/i)) || null,
    totalTimeMs: Number(get(/\btotalTime="(\d+)"/i)) || null,
    mediaRefs: (xml.match(/\b(src|uri|path)="[^"]+\.(png|jpe?g|webp|mp4|mov|mp3|m4a|wav)"/gi) || []).length,
  };
}

module.exports = { AmClient, extractPresetLinks, replaceMedia, xmlInfo, BASE };

// --- Export & monitoring helpers ---
function csvEscape(v){const s=v==null?'':String(v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function toCsv(rows){if(!rows.length)return '';const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];return [keys.join(','),...rows.map(r=>keys.map(k=>csvEscape(r[k])).join(','))].join('\n')+'\n';}
function flattenItems(data){const items=data.items||data.results||data.presets||data.data||[];return (Array.isArray(items)?items:[]).map(i=>typeof i==='object'?{title:i.title||i.name||'',url:i.url||i.link||'',author:i.author||i.username||'',platform:i.platform||'',views:i.views||'',likes:i.likes||''}:{value:String(i)});}
function diffSnapshot(prev,next){const key=i=>i.url||i.title;const p=new Map((prev||[]).map(i=>[key(i),i]));return {added:next.filter(i=>!p.has(key(i))),removed:(prev||[]).filter(i=>!next.some(n=>key(n)===key(i))),total:next.length};}
module.exports.toCsv=toCsv;module.exports.flattenItems=flattenItems;module.exports.diffSnapshot=diffSnapshot;
