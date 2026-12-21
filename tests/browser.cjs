// Teste opcional com Playwright e um servidor HTTP local. Veja o README.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/';

async function test(browser, mobile) {
  const page = await browser.newPage({
    hasTouch:mobile, isMobile:mobile, viewport:mobile ? {width:844,height:390} : {width:1280,height:720},
  });
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{ if (msg.type()==='error') errors.push(msg.text()); });
  page.on('response',r=>{ if (r.status()>=400) errors.push(r.url()); });
  page.setDefaultTimeout(120000);
  const press = selector => mobile ? page.tap(selector) : page.click(selector);
  if (mobile) {
    const root = new URL(url.replace(/\/?$/, '/'));
    await page.goto(new URL('celular/',root).href);
    assert.equal(await page.locator('.thumb').count(),6);
    await page.locator('#photo').evaluate(img=>img.decode());
    await press('#open');
    await page.waitForSelector('#viewer');
    await press('#exit');
    await press('#arenas');
    assert.equal(await page.locator('.thumb').count(),12);
    await page.locator('.thumb img').evaluateAll(images=>Promise.all(images.map(img=>{
      img.loading = 'eager';
      return img.decode();
    })));
    await Promise.all([page.waitForURL(destination=>destination.pathname===root.pathname), press('a[aria-label="Jogar Splat Arena"]')]);
  } else {
    await page.goto(url);
  }
  await page.waitForSelector('#players button',{state:'attached'});
  const names = await page.locator('#arenas button').evaluateAll(els=>els.map(el=>el.dataset.key));
  assert.equal(names.length,12);
  assert.equal(await page.locator('#where').textContent(),'Distrito Neon');
  assert.equal(await page.locator('#players button').count(),8);
  if (!mobile) {
    // As miniaturas são capturas da cena. Verifica também a geometria de cada campo.
    await page.evaluate(async names => {
      const {Scene} = await import('three');
      const {buildArena} = await import('./js/arenas.js');
      const {createSimulation} = await import('./js/simulation.js');
      const {rng} = await import('./js/arena-kit.js');
      for (const id of names) {
        const field = buildArena(id,new Scene(),true);
        const sim = createSimulation(field.solids,1,rng(1));
        if (sim.player.pos.z!==34) throw Error('Base bloqueada em '+id);
        sim.player.hp=10000;
        const fired = new Set();
        for (let t=0;t<1200 && fired.size<6;t++) {
          sim.update(.04);
          for (const bot of sim.bots) if (bot.fire>.99) fired.add(bot);
        }
        if (fired.size!==6) throw Error('Bot sem linha de tiro em '+id);
        field.dispose();
      }
    },names);
  }
  await press('#character');
  await press('[data-key=luna]');
  await press('#zoom');
  assert.equal(await page.locator('#zoom').textContent(),'Ver detalhes');
  await press('#choose');
  await press('#arena');
  await press(mobile?'[data-key=neon]':'[data-key=arena]');
  await press('#difficulty');
  await press('[data-key="0.65"]');
  await page.reload();
  for (const [id,expected] of [['who','Luna'],['where',mobile?'Distrito Neon':'Arena Speedball'],['how','Fácil']]) {
    assert.equal(await page.locator('#'+id).textContent(),expected);
  }
  await press('#start');
  await page.waitForSelector('#hud');
  if (mobile) await press('#fire');
  else {
    await page.keyboard.down('w');
    await page.mouse.click(600,400);
    await page.keyboard.up('w');
  }
  await page.waitForFunction(()=>Number(document.querySelector('#ammo').textContent)<40);
  if (mobile) await press('#refill');
  else await page.keyboard.press('r');
  await page.waitForFunction(()=>Number(document.querySelector('#ammo').textContent)===40);
  if (mobile) await press('#camera');
  else await page.keyboard.press('v');
  const pause = ()=>mobile ? press('#pause') : page.keyboard.press('Escape');
  await pause();
  await press('#continue');
  await pause();
  await press('#quit');
  await page.waitForSelector('#menu');
  assert.deepEqual(errors,[]);
  console.log(mobile?'Toque OK':'Desktop e navegação nas 12 arenas OK');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH || undefined,
    args:['--enable-unsafe-swiftshader'],
  });
  try {
    await test(browser,false);
    await test(browser,true);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
