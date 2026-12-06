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
      amount:47250,since:'2026-01-01',rate:4.5},
    {id:'g1',asset:'METAL',type:'metal',cur:'xau',label:'Sovereigns',
      amount:2.5,unit:'ozt',since:'2026-01-01'}
  ],
  spend:{amount:1800,cur:'gbp'}, stack:{marks:[]}
};
{
  const {ctx,page,errs} = await fresh(browser, JOURNEY);
  const rows = await page.locator('#ledger .row').count();
  t('all six holdings render', rows===6, rows+' rows');
  const groups = await page.locator('#ledger .group-head h2').allTextContents();
  t('three asset groups', groups.length===3, groups.join(','));
  t('cash and metal share a group', groups.includes('Cash & metal'), groups.join(','));

  // the watched wallet is gone as a kind, and survives as the figure it held
  const kinds = await page.evaluate(()=>JSON.parse(localStorage.getItem('assay:v1'))
    .holdings.map(h=>h.type));
  t('no watch holding survives migration', !kinds.includes('watch'), kinds.join(','));
  t('it migrated to a typed amount', kinds.filter(k=>k==='manual').length===3, kinds.join(','));
  t('no address left in storage',
    !(await page.evaluate(()=>localStorage.getItem('assay:v1'))).includes('bc1q'));

  // metal reads as weight, not as a coin or a currency
  const metalRow = await page.locator('#ledger .row', {hasText:'Sovereigns'}).textContent();
  t('metal row shows its weight', /2\.5\s*ozt/.test(metalRow), metalRow);
  t('metal row names the metal', /Gold/.test(metalRow), metalRow);
  t('and compares it to bitcoin in money, not in grams',
    !/BTC [\d,.]+\s*(g|ozt|kg)/.test(metalRow), metalRow);

  // the figure and its slice of supply must not run into each other
  const apart = await page.evaluate(()=>{
    const f=document.querySelector('#fiat').getBoundingClientRect();
    const s=document.querySelector('#supply').getBoundingClientRect();
    return Math.round(s.left - f.left - document.querySelector('#fiat').scrollWidth);
  });
  t('the total clears the supply slice', apart >= 8, apart+'px');

  // one coloured bar per group, not one per row
  const bars = await page.evaluate(()=>[...document.querySelectorAll('#ledger .row')]
    .filter(r=>parseFloat(getComputedStyle(r).borderLeftWidth) > 1.5).length);
  t('rows carry no colour bar of their own', bars===0, bars+' rows');

  // every heading on one line
  const oneLine = await page.evaluate(()=>[...document.querySelectorAll('.group-head')]
    .every(h=>h.getBoundingClientRect().height < 34));
  t('group headings stay on one line', oneLine);

  // nothing cut off mid-figure
  const cut = await page.evaluate(()=>[...document.querySelectorAll('#ledger .row-sub')]
    .filter(e=>e.scrollHeight > e.clientHeight+1).map(e=>e.textContent));
  t('no sub-line is clipped', cut.length===0, cut.join(' | '));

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
  const allowed = ['api.coingecko.com'];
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

  t('no address ever leaves the device', !blob.includes(SECRETS.addr), 'leaked');
  t('nothing is sent to mempool at all',
    seen.every(r => !r.url.includes('mempool')), 'a chain lookup was made');
  t('only coingecko is contacted',
    hosts.every(h => h === 'api.coingecko.com'), hosts.join(','));
  const toGecko = seen.filter(r => r.url.includes('coingecko'));
  t('coingecko gets no address', !toGecko.some(r => r.url.includes('bc1')));
  t('coingecko gets no amounts', !toGecko.some(r => /0\.\d{6}/.test(r.url)));

  const ref = seen.filter(r => r.headers.referer);
  console.log('      referer sent to:', ref.length? [...new Set(ref.map(r=>new URL(r.url).host))].join(', ') : '(none)');
  t('referrer carries no path', ref.every(r => !/Assay|HODL-D|hodld/i.test(r.headers.referer||'')),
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

// ───────────────────────────────── 5. metal
console.log('\n[5] gold and silver, by weight');
{
  const {ctx,page,errs} = await fresh(browser, {v:4,cur:'gbp',holdings:[],stack:{marks:[]}});
  await page.click('#settingsBtn');
  await page.click('[data-go="add"]');
  await page.waitForTimeout(150);
  await page.click('#assetSeg button[data-asset="METAL"]');
  t('the mode row is hidden for metal',
    await page.locator('#modeSeg').evaluate(e=>e.classList.contains('hidden')));
  t('the weight field is shown',
    !(await page.locator('#wrapMetal').evaluate(e=>e.classList.contains('hidden'))));

  await page.selectOption('#fMetalUnit','g');
  await page.fill('#fMetalAmt','100');
  await page.waitForTimeout(150);
  const conv = await page.textContent('#fMetalConv');
  // 100 g is 3.215 ozt; gold is 56535/19.389 = £2,916 an ounce, so about £9,375
  t('it converts grams to ounces as you type', /3\.21/.test(conv), conv);
  t('and prices the whole weight', /9,3\d\d/.test(conv), conv);

  await page.fill('#fLabel','Bars');
  await page.click('#addBtn');
  await page.waitForTimeout(400);
  await page.evaluate(()=>backToLedger());
  await page.waitForTimeout(300);

  const stored = await page.evaluate(()=>JSON.parse(localStorage.getItem('assay:v1')).holdings[0]);
  t('it is stored in troy ounces', Math.abs(stored.amount - 100/31.1034768) < 1e-9, String(stored.amount));
  t('it remembers the unit it was typed in', stored.unit==='g', stored.unit);
  t('it is gold by default', stored.cur==='xau', stored.cur);

  const row = await page.locator('#ledger .row').first().textContent();
  t('the row reads back in grams', /100\s*g/.test(row), row);
  t('the row carries its money value', /£/.test(row), row);

  // priced in gold, a gold holding must not restate itself
  await page.selectOption('#cur','xau');
  await page.waitForTimeout(250);
  const inGold = await page.locator('#ledger .row').first().textContent();
  t('no second line when priced in its own metal', !/g.*g/s.test(inGold.replace(/\s+/g,' ')), inGold);
  const head = await page.textContent('#ledger .group-head h2');
  t('a metal-only group is called Metal', head==='Metal', head);
  t('metal run is clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}


// ───────────────────────────────── 6. units you don't have to fetch
console.log('\n[6] the supply fixture, and a unit you name');
{
  const {ctx,page,errs} = await fresh(browser, {v:4,cur:'gbp',stack:{marks:[]},
    holdings:[{id:'m1',asset:'BTC',type:'manual',label:'Cold',amount:0.115}]});
  await page.waitForTimeout(300);

  const opts = await page.$$eval('#cur option', o=>o.map(x=>x.value));
  t('supply is not one of the units', !opts.includes('share'), opts.join(','));
  const shape = await page.evaluate(()=>[...document.querySelector('#cur').children]
    .map(c=>c.tagName==='OPTGROUP'
      ? c.label+':'+[...c.children].map(o=>o.value).join('+')
      : 'top:'+c.value));
  t('the picker is grouped by what a unit is',
    shape.join(' ')==='top: Bitcoin:sats Metal:xau+xag Yours:months+custom',
    shape.join(' '));
  t('a unit you name is offered', opts.includes('custom'), opts.join(','));

  // 0.115 of 21,000,000, as a percentage, to three significant figures
  const slice = (await page.textContent('#supplyFig')).trim();
  t('the supply slice sits on the total card', slice==='0.000000548%', slice);
  t('and says what it is of', /of 21M/.test(await page.textContent('#supply')));

  // it is a fixture, so the unit above it changes nothing about it
  await page.selectOption('#cur','xau');
  await page.waitForTimeout(250);
  t('priced in gold it is unchanged',
    (await page.textContent('#supplyFig')).trim()==='0.000000548%');
  await page.selectOption('#cur','');
  await page.waitForTimeout(200);

  // the unit steps up so the figure never becomes a row of zeroes
  const sized = await page.evaluate(()=>{
    const out = {};
    for(const [k,v] of [['ppb',0.115],['ppm',21],['pct',250000],['none',0]]){
      state.holdings = v ? [{id:'s',asset:'BTC',type:'manual',label:'S',amount:v}] : [];
      render();
      out[k] = document.querySelector('#supply').classList.contains('hidden')
        ? '(hidden)' : document.querySelector('#supplyFig').textContent.trim();
    }
    return out;
  });
  t('a tiny stack keeps three figures, not 0.00%', sized.ppb==='0.000000548%', sized.ppb);
  t('21 BTC reads the same way', sized.ppm==='0.000100%', sized.ppm);
  t('a big holder gets a plain percentage', sized.pct==='1.19%', sized.pct);
  t('it is always a percentage, never ppb or ppm',
    !/pp[bm]/.test(sized.ppb+sized.ppm+sized.pct));
  t('and no bitcoin means no slice shown', sized.none==='(hidden)', sized.none);
  // the longest figure a real stack produces must not shove the total about
  const fit = await page.evaluate(()=>{
    state.holdings=[{id:'s',asset:'BTC',type:'manual',label:'S',amount:0.00021}];
    render();
    const row=document.querySelector('.fiat-row').getBoundingClientRect();
    const sup=document.querySelector('#supply').getBoundingClientRect();
    const fia=document.querySelector('#fiat').getBoundingClientRect();
    return { over: sup.right > row.right+1, clash: sup.left < fia.right-1,
             scroll: document.documentElement.scrollWidth > window.innerWidth+1 };
  });
  t('the longest slice still fits beside the total',
    !fit.over && !fit.clash && !fit.scroll, JSON.stringify(fit));
  await page.reload({waitUntil:'networkidle'});
  await page.waitForTimeout(350);

  // name one
  await page.click('#settingsBtn');
  await page.click('[data-go="own"]');
  await page.waitForTimeout(150);
  await page.fill('#ownName','weekly shops');
  await page.fill('#ownAmt','85');
  await page.click('#ownSave');
  await page.waitForTimeout(350);
  t('it saves', /Saved/.test(await page.textContent('#ownMsg')));
  await page.evaluate(()=>backToLedger());
  await page.waitForTimeout(250);

  const labels = await page.$$eval('#cur option', o=>o.map(x=>x.textContent));
  t('the picker takes your word for it', labels.includes('WEEKLY SHOPS'), labels.join(','));
  await page.selectOption('#cur','custom');
  await page.waitForTimeout(250);
  // 0.115 BTC at £56,535 is £6,501, which is 76.5 shops at £85
  const shops = (await page.textContent('#fiat')).trim();
  t('the total is counted in them', /^76\.5 weekly shops/.test(shops), shops);
  t('the hint uses your word', /weekly shops/.test(await page.textContent('#unitHint')));

  // clearing it must not strand the app on a unit that no longer exists
  await page.click('#settingsBtn');
  await page.click('[data-go="own"]');
  await page.waitForTimeout(150);
  await page.click('#ownClear');
  await page.waitForTimeout(300);
  await page.evaluate(()=>backToLedger());
  await page.waitForTimeout(250);
  const after = await page.evaluate(()=>JSON.parse(localStorage.getItem('assay:v1')).unit);
  t('clearing it falls back to your currency', !after, String(after));
  t('the figure is money again', /£/.test(await page.textContent('#fiat')));
  t('units run is clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}
{
  /* The bug this guards: derived units were rebuilt when a price fetch
     landed, but only sats and months were rebuilt from prices restored off
     disk \u2014 so on every cold open SHARE was missing from the picker, and a
     saved setting of it fell back to the currency without saying so. */
  const { setFailNet } = require('./harness');
  setFailNet(true);
  const saved = {v:4, cur:'gbp', unit:'share', stack:{marks:[]},
    holdings:[{id:'m1',asset:'BTC',type:'manual',label:'Cold',amount:0.115}],
    custom:{name:'weekly shops', amount:85, cur:'gbp'},
    prices:{ btc:{gbp:56535, xau:19.389, xag:1552.6}, xmr:{gbp:307}, at:Date.now() }};
  const {ctx,page,errs} = await fresh(browser, saved);
  await page.waitForTimeout(400);
  const opts = await page.$$eval('#cur option', o=>o.map(x=>x.value));
  t('a unit you named survives a cold boot with no network',
    opts.includes('custom'), opts.join(','));
  t('the supply slice needs no network either',
    (await page.textContent('#supplyFig')).trim()==='0.000000548%',
    await page.textContent('#supplyFig'));
  t('a saved unit of supply falls back to the currency, not to nothing',
    (await page.inputValue('#cur'))==='', await page.inputValue('#cur'));
  const fig = (await page.textContent('#fiat')).trim();
  t('and the total is money again', /\u00A3/.test(fig), fig);
  t('cold boot is clean', errs.length===0, errs.join(' | '));
  setFailNet(false);
  await ctx.close();
}

module.exports = {browser, SECRETS, JOURNEY};
await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
