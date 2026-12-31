// The invitation: copy works, also when the browser refuses. Usage: node test/inbjudan.mjs [baseURL]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require('/opt/npm-tools/node_modules/playwright'); } })();
const BASE = process.argv[2] || 'http://127.0.0.1:8080', b = await pw.chromium.launch({ ...(process.env.HTTPS_PROXY && BASE.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); let bad = 0;
for (const [name, o, block] of [['laptop', { viewport: { width: 1366, height: 768 } }], ['telefon', pw.devices['Pixel 7']], ['telefon, kopiering nekad', pw.devices['Pixel 7'], true]]) {
  const c = await b.newContext({ ...o, permissions: ['camera', 'microphone', 'clipboard-read'] }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log('fel', e.message); });
  await p.addInitScript(block => { navigator.share = () => Promise.reject(new DOMException('nej', 'NotAllowedError')); if (block) { document.execCommand = () => false; navigator.clipboard.writeText = () => Promise.reject(new Error('nej')); } }, !!block);
  await p.goto(BASE); await p.click('#new'); await p.fill('#names', 'Lelle'); await p.fill('#place', 'Stockholm'); await p.click('#sit .btn.big'); await p.waitForSelector('#share'); await p.click('.empty .btn'); await p.click('#send'); const code = await p.evaluate(() => window.__lb.S.code), want = `${new URL(BASE).origin}/?bord=${code}`;
  await p.waitForFunction(() => /Kopiera länken/.test(document.querySelector('#copied').textContent)); await p.click('#copy'); await p.waitForFunction(() => /kopierad|stoppade/.test(document.querySelector('#copied').textContent));
  const got = block ? await p.evaluate(() => String(document.activeElement.value).slice(document.activeElement.selectionStart, document.activeElement.selectionEnd)) : await p.evaluate(() => navigator.clipboard.readText()); const ok = got === want; if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FEL ', name, got, '|', await p.textContent('#copied')); await p.screenshot({ path: `shots/b-${name.replace(/\W+/g, '-')}.png` });
  const g = await (await b.newContext(o)).newPage(); await g.goto(got); await g.waitForSelector('.who'); console.log('     länken leder in i rummet:', await g.textContent('.who h1')); await c.close();
}
await b.close(); process.exit(bad ? 1 : 0);
