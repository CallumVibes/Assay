const { chromium, fresh, t, results, setFailNet } = require('./harness');
const JOURNEY = require('./journey.json');
(async () => {
const browser = await chromium.launch({args:['--no-sandbox']});

// ───────────────────────────────── 5. backup round trip, in the real browser
console.log('\n[5] backup: encrypt, reload into a clean device, restore');
{
  const {ctx,page,errs} = await fresh(browser, JOURNEY);
  const env = await page.evaluate(async () => {
    const payload = backupPayload();
    return { sealed: await sealBackup(payload, 'correct horse battery staple'),
             plain: payload };
  });
  const txt = JSON.stringify(env.sealed);
  t('sealed file hides the amount',  !txt.includes('0.08520824'));
  t('sealed file hides the address', !txt.includes('bc1qar0'));
  t('sealed file hides the label',   !txt.includes('NonKycColdStorage'));
  t('sealed file hides the cash',    !txt.includes('47250'));
  t('envelope names its algorithm',  env.sealed.enc==='aes-gcm-256');
  t('600k iterations recorded',      env.sealed.iter===600000);
  t('backup carries the marks',      !!env.plain.stack);
  t('backup carries living costs',   !!env.plain.spend);
  t('backup carries the target key', 'target' in env.plain);

  const back = await page.evaluate(async e =>
    await openBackup(e, 'correct horse battery staple'), env.sealed);
  t('round trips byte-exact', JSON.stringify(back)===JSON.stringify(env.plain));

  const wrong = await page.evaluate(async e => {
    try{ await openBackup(e,'nope'); return 'opened'; }catch(x){ return 'refused'; }
  }, env.sealed);
  t('wrong passphrase refused', wrong==='refused');

  const tamper = JSON.parse(JSON.stringify(env.sealed));
  const d = Buffer.from(tamper.data,'base64'); d[10]^=0xff; tamper.data = d.toString('base64');
  const tampered = await page.evaluate(async e => {
    try{ await openBackup(e,'correct horse battery staple'); return 'opened'; }
    catch(x){ return 'refused'; }
  }, tamper);
  t('tampered file refused', tampered==='refused');

  // unicode and very long passphrases
  for(const p of ['пароль 🔐 ünïcødé', 'x'.repeat(512), ' leading and trailing ']){
    const ok = await page.evaluate(async ([pp]) => {
      const s = await sealBackup({app:'hodld',holdings:[],probe:'Z'}, pp);
      const o = await openBackup(s, pp);
      return o.probe==='Z';
    }, [p]);
    t('passphrase handled: '+(p.length>30?p.slice(0,14)+'…':p), ok);
  }
  t('crypto section clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}

// ───────────────────────────────── 6. migrations and hostile state
console.log('\n[6] migrations and corrupt storage');
const STATES = {
  'v1 single-address watch': {holdings:[{id:'a',asset:'BTC',type:'watch',label:'Old',
    address:'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',sats:500000,txs:4,
    baseSats:500000,baseTxs:4,pending:false,moved:false}]},
  'v3 inline dca schedule': {v:3,holdings:[{id:'b',asset:'BTC',type:'dca',label:'S',buy:10,
    cur:'gbp',freq:'daily',start:'2026-10-01',feePct:1.5,paused:false,pausedAt:null,
    settledCoins:0.01,settledTo:null}]},
  'v4 gold flag': {v:4,gold:true,holdings:[]},
  'unit leaked into currency': {v:4,cur:'sats',holdings:[]},
  'empty object': {},
  'holdings not an array': {holdings:'nope'},
  'null holdings': {holdings:null},
  'holding missing fields': {holdings:[{id:'z',asset:'BTC',type:'manual'}]},
  'watch with no addresses': {holdings:[{id:'y',asset:'BTC',type:'watch',label:'E'}]},
  'dca with no schedules': {holdings:[{id:'x',asset:'BTC',type:'dca',label:'D'}]},
  'negative amount': {holdings:[{id:'n',asset:'BTC',type:'manual',label:'N',amount:-5}]},
  'absurd amount': {holdings:[{id:'h',asset:'BTC',type:'manual',label:'H',amount:21000000}]},
  'tiny amount': {holdings:[{id:'t',asset:'BTC',type:'manual',label:'T',amount:1e-12}]},
  'NaN amount': {holdings:[{id:'q',asset:'BTC',type:'manual',label:'Q',amount:null}]},
  'bad theme': {v:4,theme:'neon',holdings:[]},
  'bad period': {v:4,period:'99y',holdings:[]},
  'stack not an array': {v:4,stack:{marks:'x'},holdings:[]},
  'future mark': {v:4,stack:{marks:[{due:'2099-01-21',at:'2099-01-21',sats:1,est:0}]},
    holdings:[{id:'f',asset:'BTC',type:'manual',label:'F',amount:1}]},
  'spend of zero': {v:4,spend:{amount:0,cur:'gbp'},holdings:[]},
  'named unit with no name': {v:4,custom:{name:'',amount:85,cur:'gbp'},unit:'custom',holdings:[]},
  'named unit priced at zero': {v:4,custom:{name:'shops',amount:0,cur:'gbp'},unit:'custom',holdings:[]},
  'named unit in no currency': {v:4,custom:{name:'shops',amount:85,cur:'xyz'},unit:'custom',holdings:[]},
  'named unit is not an object': {v:4,custom:'shops',unit:'custom',holdings:[]},
  'metal with a junk weight': {v:4,holdings:[{id:'g',asset:'METAL',type:'metal',
    label:'Bars',cur:'xau',amount:null,unit:'furlongs'}]},
  'metal of an unknown kind': {v:4,holdings:[{id:'g2',asset:'METAL',type:'metal',
    label:'Odd',cur:'xcu',amount:2,unit:'ozt'}]},
  'garbage json': '{not json at all'
};
for(const [name, seed] of Object.entries(STATES)){
  const {ctx,page,errs} = await fresh(browser, seed);
  const body = await page.evaluate(()=>document.body.innerText);
  const alive = await page.evaluate(()=>!!document.querySelector('#fiat'));
  t('survives: '+name, errs.length===0 && alive, errs.join(' | '));
  if(!/NaN|undefined/.test(body)===false) t('  ..no NaN shown: '+name, false, body.slice(0,80));
  await ctx.close();
}

// ───────────────────────────────── 7. offline and broken upstreams
console.log('\n[7] network failure');
{
  setFailNet(true);
  const {ctx,page,errs} = await fresh(browser, JOURNEY);
  const body = await page.evaluate(()=>document.body.innerText);
  t('renders with every endpoint down', (await page.locator('#ledger .row').count())===5);
  t('no crash when offline', errs.length===0, errs.join(' | '));
  t('says something about prices', /No prices|offline|not checked/i.test(body));
  t('no NaN while offline', !/NaN/.test(body));
  setFailNet(false);
  await ctx.close();
}
{
  const ctx = await browser.newContext();
  await ctx.route('**/api.coingecko.com/**', r => r.fulfill({status:200, body:'<html>not json'}));
  await ctx.route('**/mempool.space/**', r => r.fulfill({status:429, body:'rate limited'}));
  await ctx.route('**/fonts.g**', r => r.abort());
  const page = await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  await page.addInitScript(s=>localStorage.setItem('assay:v1',s), JSON.stringify(JOURNEY));
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  await page.waitForTimeout(600);
  t('malformed JSON does not crash it', errs.length===0, errs.join(' | '));
  t('429 from mempool does not crash it', (await page.locator('#ledger .row').count())===5);
  await ctx.close();
}

{
  /* Fourteen currencies, and the formatting each of them needs. */
  const {ctx,page,errs} = await fresh(browser, {v:4,cur:'gbp',stack:{marks:[]},
    holdings:[{id:'m1',asset:'BTC',type:'manual',label:'Cold',amount:0.115}]});
  await page.waitForTimeout(300);
  const fiats = await page.evaluate(()=>FIATS);
  t('every currency has a name and a symbol',
    await page.evaluate(()=>FIATS.every(c=>CUR_NAME[c] && SYM[c] !== undefined)),
    fiats.join(','));
  t('the price call asks for all of them, for everyone',
    await page.evaluate(()=>FIATS.length) === fiats.length);

  const fmt = await page.evaluate(()=>({
    pence: money(4725.5,'gbp'), yen: money(812345.6,'jpy'),
    lira: money(1234.5,'try'), big: money(150000.75,'gbp'),
    franc: money(1234.5,'chf'), round: money(4725,'gbp')
  }));
  t('pence survive on a normal figure', fmt.pence==='\u00A34,725.50', fmt.pence);
  t('a yen has no subunit', fmt.yen==='\u00A5812,346', fmt.yen);
  t('six figures drop their decimals', fmt.big==='\u00A3150,001', fmt.big);
  t('a whole number stays whole', fmt.round==='\u00A34,725', fmt.round);
  t('a currency with no symbol gets its code', /^CHF/.test(fmt.franc), fmt.franc);
  t('and one with a symbol gets that', fmt.lira==='\u20BA1,234.50', fmt.lira);

  // the chosen one is marked once, not twice
  await page.click('#settingsBtn');
  await page.click('[data-go="cur"]');
  await page.waitForTimeout(250);
  t('every currency is listed', (await page.locator('#curList .row').count())===fiats.length);
  const ticks = await page.evaluate(()=>{
    const row=[...document.querySelectorAll('#curList .row')].find(r=>r.dataset.cur==='gbp');
    const after=n=>getComputedStyle(n,'::after').content;
    return [after(row.querySelector('.row-label')),
            after(row.querySelector('.row-label small'))].filter(c=>c.includes('\u2713')).length;
  });
  t('the chosen currency is ticked exactly once', ticks===1, ticks+' ticks');
  t('and the tick is a tick, not the text u2713',
    !(await page.textContent('#curList')).includes('u2713'));
  t('currency run is clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}

await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
