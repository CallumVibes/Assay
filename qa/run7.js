const { chromium, fresh, t, results } = require('./harness');
const J = require('./journey.json');
(async()=>{
const b = await chromium.launch({args:['--no-sandbox']});
console.log('\n[18] holdings live in exactly one place');
{
  const {ctx,page} = await fresh(b, J);
  await page.waitForTimeout(600);
  const a = await page.evaluate(async n=>{
    const o={ls:[],ss:[],caches:[],idb:'(none)'};
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
      if((localStorage.getItem(k)||'').includes(n)) o.ls.push(k);}
    for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);
      if((sessionStorage.getItem(k)||'').includes(n)) o.ss.push(k);}
    o.cookie=document.cookie; o.url=location.href+location.hash; o.title=document.title;
    if(window.caches) for(const nm of await caches.keys()){const c=await caches.open(nm);
      for(const rq of await c.keys()){const r=await c.match(rq);
        if((await r.text()).includes(n)) o.caches.push(nm);}}
    if(indexedDB.databases){const d=await indexedDB.databases(); if(d.length) o.idb=d.map(x=>x.name).join(',');}
    return o;}, 'NonKycColdStorage');
  t('exactly one storage key holds it', a.ls.length===1 && a.ls[0]==='assay:v1', a.ls.join(','));
  t('not in sessionStorage', a.ss.length===0, a.ss.join(','));
  t('no IndexedDB at all',   a.idb==='(none)', a.idb);
  t('no cookies at all',     !a.cookie, a.cookie);
  t('not in the offline cache', a.caches.length===0, a.caches.join(','));
  t('not in the URL',        !/NonKyc|0\.0852/.test(a.url), a.url);
  t('not in the title',      !/NonKyc/.test(a.title), a.title);
  await ctx.close();
}
console.log('\n[19] erase');
{
  // storageState seeds the origin once, before any script runs, and is not
  // re-applied on reload — so what survives an erase is what the app left
  const ctx = await b.newContext({ storageState: { cookies: [], origins: [
    { origin: 'http://localhost:8731',
      localStorage: [{ name:'assay:v1', value: JSON.stringify(J) }] }]}});
  await require('./harness').routes(ctx);
  const page = await ctx.newPage();
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  await page.waitForTimeout(400);
  await page.evaluate(()=>goto('data'));
  await page.waitForTimeout(250);
  t('erase is offered', await page.isVisible('#eraseBtn'));
  await page.click('#eraseBtn');
  await page.waitForTimeout(150);
  t('one tap only arms it', /Tap again/i.test(await page.textContent('#eraseBtn')));
  const still = await page.evaluate(()=>!!localStorage.getItem('assay:v1'));
  t('nothing erased on the first tap', still);
  t('it warns when there is no backup',
    /No current backup/i.test(await page.textContent('#eraseMsg')));
  page.once('dialog', d=>d.accept());
  await page.click('#eraseBtn');
  await page.waitForTimeout(900);
  // the app rewrites a fresh default state on boot, so a key exists again:
  // what matters is that nothing of the old ledger survives in it
  const after = await page.evaluate(()=>localStorage.getItem('assay:v1')||'');
  t('no holding survives the erase', !after.includes('NonKycColdStorage'), after.slice(0,60));
  t('no address survives',          !after.includes('bc1qar0'), after.slice(0,60));
  t('no cash balance survives',     !after.includes('47250'));
  t('no living costs survive',      !after.includes('1800'));
  t('the ledger is empty',
    await page.evaluate(()=>state.holdings.length===0),
    String(await page.evaluate(()=>state.holdings.length)));
  const leftovers = await page.evaluate(()=>{
    const out=[]; for(let i=0;i<localStorage.length;i++) out.push(localStorage.key(i)); return out;});
  t('no :broken: or stray keys left', !leftovers.some(k=>k.indexOf('assay:v1:')===0),
    leftovers.join(','));
  t('app still loads after erasing', await page.isVisible('#fiat'));
  await ctx.close();
}
{
  const {ctx,page} = await fresh(b, J);
  await page.waitForTimeout(300);
  await page.evaluate(()=>goto('data'));
  await page.click('#eraseBtn');
  page.once('dialog', d=>d.dismiss());
  await page.click('#eraseBtn');
  await page.waitForTimeout(400);
  t('declining the dialog keeps everything',
    await page.evaluate(()=>!!localStorage.getItem('assay:v1')));
  await ctx.close();
}
await b.close();
const bad=results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
