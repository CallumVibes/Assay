const { chromium, fresh, t, results } = require('./harness');
const JOURNEY = require('./journey.json');
(async () => {
const browser = await chromium.launch({args:['--no-sandbox']});
console.log('\n[12] no fonts, anywhere, ever');
{
  const ctx = await browser.newContext();
  const seen = [];
  await ctx.route('**/*', async r => {
    const u = r.request().url();
    if(!u.startsWith('http://localhost')) seen.push(u);
    if(u.includes('coingecko')) return r.fulfill({json:require('./harness').PRICES});
    if(u.includes('mempool.space')) return r.fulfill({json:{
      chain_stats:{funded_txo_sum:900000,spent_txo_sum:100000,tx_count:7},
      mempool_stats:{funded_txo_sum:0,spent_txo_sum:0,tx_count:0}}});
    if(u.startsWith('http://localhost')) return r.continue();
    return r.abort();
  });
  const page = await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  // even if an old install had the flag switched on, nothing should load
  const j = JSON.parse(JSON.stringify(JOURNEY)); j.webfonts = true;
  await page.addInitScript(s=>localStorage.setItem('assay:v1',s), JSON.stringify(j));
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  await page.waitForTimeout(900);

  t('no google host contacted', !seen.some(u=>/google|gstatic/.test(u)), seen.join(' '));
  t('an old webfonts:true cannot revive it',
    !seen.some(u=>/fonts/.test(u)), seen.filter(u=>/fonts/.test(u)).join(' '));
  t('only the two api hosts',
    [...new Set(seen.map(u=>new URL(u).host))].every(h=>['api.coingecko.com','mempool.space'].includes(h)),
    [...new Set(seen.map(u=>new URL(u).host))].join(','));
  t('stored flag is dropped',
    await page.evaluate(()=>!('webfonts' in JSON.parse(localStorage.getItem('assay:v1')))));
  t('no link tag to any font service',
    await page.evaluate(()=>![...document.querySelectorAll('link')].some(l=>/fonts/.test(l.href||''))));

  const csp = await page.evaluate(()=>document.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'));
  t('policy names no font host', !/fonts\.g/.test(csp), csp);
  t("font-src is 'self' only", /font-src 'self';/.test(csp), csp);
  t("style-src has no remote host", /style-src 'self' 'unsafe-inline';/.test(csp), csp);

  // the design still has to hold up on device fonts
  const fam = await page.evaluate(()=>({
    sans:getComputedStyle(document.querySelector('.mark h1')).fontFamily,
    mono:getComputedStyle(document.querySelector('#fiat')).fontFamily }));
  t('sans resolves to a system stack', !/Archivo/.test(fam.sans), fam.sans);
  t('mono resolves to a system stack', !/Plex/.test(fam.mono), fam.mono);

  const over = await page.evaluate(()=>{
    const bad=[];
    document.querySelectorAll('.masthead .icon-btn, .mark h1, .group-head, #fiat')
      .forEach(el=>{ const r=el.getBoundingClientRect();
        if(r.right>window.innerWidth+1) bad.push(el.className||el.tagName); });
    return bad;
  });
  t('nothing overflows on device fonts', over.length===0, over.join(','));
  const scroll = await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  t('no horizontal scroll', scroll);
  t('clean boot without fonts', errs.length===0, errs.join(' | '));
  await ctx.close();
}
await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
