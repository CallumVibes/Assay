const { chromium, fresh, t, results, setFailNet } = require('./harness');

const SECRETS = {
  amount:'0.08520824', sats:'8520824', label:'NonKycColdStorage',
  addr:'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
  cash:'47250', pass:'correct horse battery staple', spend:'1800'
};

(async () => {
const browser = await chromium.launch({args:['--no-sandbox']});

// ───────────────────────────────── 1. boot
console.log('\n[1] boot, in both themes and every unit');
{
  const {ctx,page,errs} = await fresh(browser);
  t('loads with no page or console error', errs.length===0, errs.join(' | '));
  t('title renamed', (await page.title()).includes('HODL'));
  const wordmark = await page.textContent('.mark h1');
  t('wordmark reads HODL’D', wordmark.replace(/\s/g,'')==='HODL’D', wordmark);
  // the masthead must not be wearing the card's styles
  const box = await page.evaluate(()=>{
    const c=getComputedStyle(document.querySelector('.mark'));
    return {bg:c.backgroundColor, bw:c.borderLeftWidth, pad:c.padding};
  });
  t('masthead has no card background', box.bg==='rgba(0, 0, 0, 0)', JSON.stringify(box));
  t('masthead has no card border', parseFloat(box.bw)===0, box.bw);
  // header buttons must fit the viewport
  const over = await page.evaluate(()=>{
    const r=[...document.querySelectorAll('.masthead .icon-btn')]
      .map(b=>b.getBoundingClientRect());
    return r.filter(x=>x.right>window.innerWidth+1).length;
  });
  t('no header button clipped', over===0, over+' clipped');
  await ctx.close();
}
{
  const {ctx,page,errs} = await fresh(browser, {theme:'light',holdings:[],v:4});
  const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  t('light theme applied from storage', bg==='rgb(247, 244, 238)', bg);
  t('light theme boots clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}

// ───────────────────────────────── 2. the full user journey
console.log('\n[2] a real session: add, edit, switch, remove');
const JOURNEY = {
  v:4, cur:'gbp', theme:'dark', holdings:[
    {id:'m1',asset:'BTC',type:'manual',label:SECRETS.label,amount:0.08520824},
    {id:'w1',asset:'BTC',type:'watch',label:'Watched',
      addresses:[{a:SECRETS.addr,sats:null,txs:null,baseSats:null,baseTxs:null,
                  pending:false,moved:false,err:null}],checkedAt:null},
    {id:'d1',asset:'BTC',type:'dca',label:'Strike',settledCoins:0,settledTo:null,
      schedules:[{id:'s1',buy:10,cur:'gbp',freq:'daily',start:'2026-11-01',feePct:0,
                  paused:false,pausedAt:null}]},
    {id:'x1',asset:'XMR',type:'manual',label:'Cake',amount:1.168764},
    {id:'c1',asset:'CASH',type:'cash',cur:'gbp',label:'Savings',
      amount:47250,since:'2026-01-01',rate:4.5}
  ],
  spend:{amount:1800,cur:'gbp'}, stack:{marks:[]}
};
{
  const {ctx,page,errs} = await fresh(browser, JOURNEY);
  const rows = await page.locator('#ledger .row').count();
  t('all five holdings render', rows===5, rows+' rows');
  const groups = await page.locator('#ledger .group-head h2').allTextContents();
  t('three asset groups', groups.length===3, groups.join(','));
  t('cash grouped separately', groups.includes('Cash'), groups.join(','));

  for(const u of ['xau','xag','sats','months','']){
    await page.selectOption('#cur', u);
    await page.waitForTimeout(120);
    const big = await page.textContent('#fiat');
    t('unit '+(u||'gbp')+' renders a figure', /[0-9]/.test(big), big);
    t('unit '+(u||'gbp')+' no NaN', !/NaN|undefined|Infinity/.test(big), big);
  }
  const all = await page.evaluate(()=>document.body.innerText);
  t('no NaN anywhere on the page', !/NaN/.test(all));
  t('no undefined anywhere', !/undefined/.test(all));
  t('no raw escape sequences', !/\\u[0-9a-f]{4}/i.test(all));
  t('journey produced no errors', errs.length===0, errs.join(' | '));
  await ctx.close();
}

// ───────────────────────────────── 3. PRIVACY: everything that leaves
console.log('\n[3] privacy: every outbound request inspected');
{
  const ctx = await browser.newContext();
  const seen = [];
  await ctx.route('**/*', async r => {
    const req = r.request();
    const u = req.url();
    if(!u.startsWith('http://localhost')) seen.push({url:u, method:req.method(),
      body:req.postData()||'', headers:req.headers()});
    if(u.includes('coingecko')){
      if(u.includes('market_chart')) return r.fulfill({json:{prices:[[Date.now(),40000]]}});
      if(u.includes('coins/markets')) return r.fulfill({json:[]});
      return r.fulfill({json:require('./harness').PRICES});
    }
    if(u.includes('mempool.space')) return r.fulfill({json:{
      chain_stats:{funded_txo_sum:900000,spent_txo_sum:100000,tx_count:7},
      mempool_stats:{funded_txo_sum:0,spent_txo_sum:0,tx_count:0}}});
    if(u.startsWith('http://localhost')) return r.continue();
    return r.abort();
  });
  const page = await ctx.newPage();
  await page.addInitScript(s => localStorage.setItem('assay:v1', s), JSON.stringify(JOURNEY));
  await page.goto('http://localhost:8731/index.html', {waitUntil:'networkidle'});
  await page.waitForTimeout(1200);

  const hosts = [...new Set(seen.map(r => new URL(r.url).host))];
  console.log('      hosts contacted:', hosts.join(', ')||'(none)');
  const allowed = ['api.coingecko.com','mempool.space','fonts.googleapis.com','fonts.gstatic.com'];
  const rogue = hosts.filter(h => !allowed.includes(h));
  t('no unexpected host contacted', rogue.length===0, rogue.join(','));

  const blob = seen.map(r => r.url+' '+r.body).join('\n');
  t('typed amount never sent',   !blob.includes(SECRETS.amount), 'leaked');
  t('sat count never sent',      !blob.includes(SECRETS.sats), 'leaked');
  t('holding label never sent',  !blob.includes(SECRETS.label), 'leaked');
  t('cash balance never sent',   !blob.includes(SECRETS.cash), 'leaked');
  t('living costs never sent',   !blob.includes(SECRETS.spend), 'leaked');
  t('no POST/PUT at all',        seen.every(r => r.method==='GET'),
    seen.filter(r=>r.method!=='GET').map(r=>r.method+' '+r.url).join(','));
  t('no cookies sent',           seen.every(r => !r.headers.cookie));

  const toMempool = seen.filter(r => r.url.includes('mempool.space'));
  t('watched address does go to mempool (documented)',
    toMempool.some(r => r.url.includes(SECRETS.addr)));
  const toGecko = seen.filter(r => r.url.includes('coingecko'));
  t('coingecko gets no address', !toGecko.some(r => r.url.includes('bc1')));
  t('coingecko gets no amounts', !toGecko.some(r => /0\.\d{6}/.test(r.url)));

  const ref = seen.filter(r => r.headers.referer);
  console.log('      referer sent to:', ref.length? [...new Set(ref.map(r=>new URL(r.url).host))].join(', ') : '(none)');
  t('referrer carries no path', ref.every(r => !/Assay|hodld/i.test(r.headers.referer||'')),
    ref.map(r=>r.headers.referer).join(','));
  await ctx.close();
}

// ───────────────────────────────── 4. XSS
console.log('\n[4] injection: hostile text in every field that is echoed back');
{
  const PAYLOADS = [
    '<img src=x onerror="window.__xss=1">',
    '<script>window.__xss=1<\/script>',
    '"><svg onload="window.__xss=1">',
    "'><iframe srcdoc='<script>parent.__xss=1<\/script>'>",
    '<a href="javascript:window.__xss=1">x</a>'
  ];
  const seeded = { v:4, cur:'gbp', holdings: PAYLOADS.map((p,i)=>(
    {id:'p'+i, asset:'BTC', type:'manual', label:p, amount:0.001*(i+1)})),
    stack:{marks:[]} };
  const {ctx,page,errs} = await fresh(browser, seeded);
  await page.waitForTimeout(400);
  const fired = await page.evaluate(()=>!!window.__xss);
  t('no payload executed from a label', fired===false);
  const imgs = await page.evaluate(()=>document.querySelectorAll('#ledger img, #ledger script, #ledger iframe, #ledger svg').length);
  t('no element injected into the ledger', imgs===0, imgs+' found');
  const shown = await page.textContent('#ledger');
  t('payload shown as literal text', shown.includes('<img src=x'), 'not escaped as text');
  // and through the edit sheet
  await page.locator('#ledger .row').first().click();
  await page.waitForTimeout(250);
  const val = await page.inputValue('#eLabel');
  t('edit sheet carries it as a value', val===PAYLOADS[0], val);
  t('still no execution after opening it', !(await page.evaluate(()=>!!window.__xss)));
  t('injection run produced no errors', errs.length===0, errs.join(' | '));
  await ctx.close();
}
module.exports = {browser, SECRETS, JOURNEY};
await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
