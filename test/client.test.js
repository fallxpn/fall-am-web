'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { AmClient, extractPresetLinks, replaceMedia, xmlInfo } = require('../lib/client');

function mockFetch(routes) {
  return async (url) => {
    const u = String(url);
    for (const [k, v] of Object.entries(routes)) if (u.includes(k)) {
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, text: async () => JSON.stringify(v), arrayBuffer: async () => Buffer.from(JSON.stringify(v)) };
    }
    return { ok: false, status: 404, headers: { get: () => null }, text: async () => '{"ok":false,"error":"not found"}' };
  };
}

test('search + find + extract link 5MB/XML', async () => {
  const c = new AmClient({ delayMs: 0, fetchImpl: mockFetch({
    '/api/search': { ok: true, items: [{ url: 'https://www.tiktok.com/@a/video/1' }] },
    '/api/find': { ok: true, presets: [{ link: 'https://alightcreative.com/am/share/u/x/p/y' }, { xml: 'https://example.com/p.xml' }] },
  })});
  assert.equal((await c.search('negoro angin')).items.length, 1);
  const links = extractPresetLinks(await c.find('https://www.tiktok.com/@a/video/1'));
  assert.deepEqual(links.map(l => l.type).sort(), ['5mb', 'xml']);
});

test('playerUrl deep-link render', () => {
  const c = new AmClient({ delayMs: 0, fetchImpl: mockFetch({}) });
  const u = c.playerUrl({ alight: 'https://alightcreative.com/am/share/u/x/p/y', resolution: '1080' });
  assert.match(u, /player\/preset\?alight=/); assert.match(u, /res=1080/);
});

test('replace-media + info XML sintetis', () => {
  const xml = '<project width="1080" height="1920" fps="60" totalTime="15000"><media src="old.jpg"/><audio src="old.mp3"/></project>';
  const r = replaceMedia(xml, { image: 'foto-fall.jpg', audio: 'lagu.mp3' });
  assert.equal(r.replaced, 2); assert.match(r.xml, /foto-fall\.jpg/); assert.match(r.xml, /lagu\.mp3/);
  const info = xmlInfo(xml); assert.equal(info.width, 1080); assert.equal(info.fps, 60);
});

test('error API jelas', async () => {
  const c = new AmClient({ delayMs: 0, fetchImpl: mockFetch({}) });
  await assert.rejects(() => c.search('x'), /not found/);
});

test('export CSV + snapshot diff', () => {
  const { toCsv, flattenItems, diffSnapshot } = require('../lib/client');
  const rows = flattenItems({ items: [{ title: 'A, B', url: 'https://x/1' }] });
  assert.match(toCsv(rows), /"A, B"/);
  const d = diffSnapshot([{ url: '1' }], [{ url: '1' }, { url: '2' }]);
  assert.equal(d.added.length, 1); assert.equal(d.total, 2);
});
