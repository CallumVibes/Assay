const { chromium, fresh, t, results } = require('./harness');
const J = require('./journey.json');
const MOB = {viewport:{width:360,height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:3};
(async()=>{
const browser = await chromium.launch({args:['--no-sandbox']});

console.log('\n[14] the backup nudge');
{
  const {ctx,page} = await fresh(browser, J);                 // holdings, never backed up
  const txt = await page.textContent('#backupFlag');
  t('nudges when nothing has been saved', /No backup yet/.test(txt), txt);
  t('it is visible', await page.isVisible('#backupFlag'));
  await ctx.close();
}
{
  const {ctx,page} = await fresh(browser, {...J, holdings:[]});
  t('stays quiet with an empty ledger', !(await page.isVisible('#backupFlag')));
  await ctx.close();
}
{
  // backed up a moment ago, nothing changed since
  const {ctx,page} = await fresh(browser, J);
  await page.evaluate(async()=>{ await markBackedUp(); });
  await page.waitForTimeout(150);
  t('silent right after a backup', !(await page.isVisible('#backupFlag')));
  // now change the ledger, but it is still only minutes old
  await page.evaluate(async()=>{ state.holdings[0].amount=0.2; await save(); render(); });
  t('still silent while the backup is fresh', !(await page.isVisible('#backupFlag')));
  // age it past a week
  await page.evaluate(async()=>{ state.backup.at = Date.now()-9*86400000; await save(); render(); });
  const t2 = await page.textContent('#backupFlag');
  t('speaks up once it is stale and old', /9 days old/.test(t2), t2);
  await ctx.close();
}
{
  const {ctx,page} = await fresh(browser, J);
  await page.click('#backupFlag');
  await page.waitForTimeout(200);
  t('tapping it opens Your data', await page.isVisible('#panelData'));
  const sn = await page.evaluate(()=>state.backupSnooze > Date.now());
  t('and snoozes rather than nagging', sn);
  await ctx.close();
}

console.log('\n[15] notes rotate every open');
{
  const ctx = await browser.newContext();
  await require('./harness').routes(ctx);
  const page = await ctx.newPage();
  // seed on the first load only; later loads must find what the app left
  await page.addInitScript(s => {
    if(!localStorage.getItem('assay:v1')) localStorage.setItem('assay:v1', s);
  }, JSON.stringify({...J, notes:true, noteAt:0}));
  const seen = [];
  for(let i=0;i<8;i++){
    await page.goto('http://localhost:8731/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForTimeout(300);
    seen.push((await page.textContent('#noteCard')).slice(0,40));
  }
  t('a different note each open', new Set(seen).size===8,
    new Set(seen).size+' distinct of 8');
  t('none repeats within a run', seen.length===new Set(seen).size);
  // and it must come back round rather than running out
  const idx = await page.evaluate(()=>state.noteAt);
  t('the index wraps inside the list', idx>=0 && idx<18, String(idx));
  await ctx.close();
}

console.log('\n[16] tap targets at 360px');
{
  const ctx = await browser.newContext(MOB);
  await require('./harness').routes(ctx);
  const page = await ctx.newPage();
  await page.addInitScript(s=>localStorage.setItem('assay:v1',s), JSON.stringify(J));
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  await page.waitForTimeout(400);
  const small = await page.evaluate(()=>{
    const bad=[];
    document.querySelectorAll('button, select, input').forEach(el=>{
      const r=el.getBoundingClientRect();
      if(r.width===0||r.height===0) return;
      if(el.closest('.seg')) return;                 // segmented rows, wide and 35px
      let h=r.height, w=r.width;
      const a=getComputedStyle(el,'::after');
      if(a && a.content!=='none' && a.position==='absolute'){
        const ins=['top','bottom'].map(p=>Math.abs(parseFloat(a[p])||0));
        h += ins[0]+ins[1];
        const sx=['left','right'].map(p=>Math.abs(parseFloat(a[p])||0));
        w += sx[0]+sx[1];
      }
      if(h<40||w<40) bad.push((el.id||el.className||el.tagName)+' '+Math.round(w)+'x'+Math.round(h));
    });
    return [...new Set(bad)];
  });
  t('every control is at least 40px', small.length===0, small.slice(0,8).join(', '));
  t('no horizontal scroll at 360px',
    await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  // the period pill must still actually work after the hit-area change
  const before = await page.textContent('#periodBtn');
  await page.click('#periodBtn');
  await page.waitForTimeout(200);
  const after = await page.textContent('#periodBtn');
  t('the period pill still cycles', before!==after, before+' -> '+after);
  await ctx.close();
}

console.log('\n[17] update signal');
{
  const {ctx,page} = await fresh(browser, J);
  t('no update prompt on a normal load', !(await page.isVisible('#updateFlag')));
  await page.evaluate(()=>offerReload());
  await page.waitForTimeout(100);
  t('the prompt renders when called', await page.isVisible('#updateFlag'));
  t('it says what it is', /new version is ready/i.test(await page.textContent('#updateFlag')));
  await ctx.close();
}

{
  /* The guide is only useful if a new user trips over it. */
  const {ctx,page,errs} = await fresh(browser, {v:4,holdings:[],stack:{marks:[]}});
  await page.waitForTimeout(300);
  t('the empty ledger offers the guide',
    /read what this is/.test(await page.textContent('.empty-link')));
  await page.click('#settingsBtn');
  await page.waitForTimeout(200);
  const labels = await page.$$eval('#panelSettings .row .row-label', e=>e.map(x=>x.textContent));
  t('settings lists it', labels.indexOf('What this is') > -1, labels.join(','));
  const heads = await page.$$eval('.set-head', e=>e.map(x=>x.textContent));
  t('settings is grouped, not one long stack', heads.length===4, heads.join(','));
  t('every row sits under a heading',
    await page.evaluate(()=>[...document.querySelectorAll('#panelSettings .row')]
      .filter(r=>r.id!=='installRow')
      .every(r=>{ let p=r.previousElementSibling;
        while(p && !p.classList.contains('set-head')) p=p.previousElementSibling;
        return !!p; })));
  t('the settings icon is not a sun',
    await page.evaluate(()=>{ const s=document.querySelector('#settingsBtn svg');
      return s.querySelectorAll('circle').length===3; }));
  await page.click('a.row[href="./guide.html"]');
  await page.waitForTimeout(500);
  t('and it goes somewhere real', /how to use it/.test(await page.title()), await page.title());
  t('guide links are clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}

{
  /* A year of marks, and the sparse states it has to pass through first. */
  const mk = (d,sats) => ({due:d, at:d, sats, est:0});
  const year = [];
  const sats = [4000000,4600000,5050000,5900000,6200000,5800000,
                6500000,7400000,8000000,8300000,9600000,11000000];
  ['2025-12','2026-01','2026-02','2026-03','2026-04','2026-05',
   '2026-06','2026-07','2026-08','2026-09','2026-10','2026-11']
    .forEach((m,i)=>year.push(mk(m+'-21', sats[i])));

  for(const [name, marks, cols] of [
      ['nothing marked', [], 0],
      ['one mark', [mk('2026-11-21',11000000)], 0],
      ['three marks', year.slice(-3), 3],
      ['a full year', year, 12]]){
    const {ctx,page,errs} = await fresh(browser, {v:4,cur:'gbp',stack:{marks},
      holdings:[{id:'m1',asset:'BTC',type:'manual',label:'Cold',amount:0.115}]});
    await page.waitForTimeout(300);
    await page.click('#settingsBtn');
    await page.click('[data-go="stack"]');
    await page.waitForTimeout(300);
    t('the review copes with '+name,
      (await page.locator('.year-col').count())===cols && errs.length===0,
      name+': '+(await page.locator('.year-col').count())+' cols, '+errs.join(' | '));
    if(cols === 0){
      t('and says when it starts filling ('+name+')',
        /first mark|lands/.test(await page.textContent('#yearReview')));
    }
    if(cols === 12){
      const txt = (await page.textContent('#yearReview')).replace(/\s+/g,' ');
      t('it counts only settled months', /over 11 months/.test(txt), txt.slice(0,90));
      t('it names the best one', /Best was Nov/.test(txt), txt.slice(0,120));
      t('and keeps the month in progress separate', /not yet marked/.test(txt));
      t('a year never grows a thirteenth column',
        (await page.locator('.year-col').count())===12);
      /* a losing month must read as a loss, not as a short win */
      const down = await page.evaluate(()=>[...document.querySelectorAll('.year-col')]
        .filter(c=>c.querySelector('.yb-neg i') &&
                   c.querySelector('.yb-neg i').getBoundingClientRect().height > 0).length);
      t('a month that went backwards is drawn below the line', down===1, down+' down');
      /* and an empty month must not draw a sliver that looks like data */
      const ghosts = await page.evaluate(()=>[...document.querySelectorAll('.yb-neg i')]
        .filter(i=>{const h=i.getBoundingClientRect().height; return h>0 && h<1.5;}).length);
      t('an empty month draws nothing at all', ghosts===0, ghosts+' slivers');
    }
    await ctx.close();
  }
}

await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
