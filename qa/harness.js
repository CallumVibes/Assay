const { chromium } = require('playwright');

const PRICES = {
  bitcoin:{ gbp:56535, usd:68000, eur:65000, aud:104000, xau:19.389, xag:1552.6, sats:100997120,
            gbp_24h_change:2.1, usd_24h_change:1.8, eur_24h_change:1.9, aud_24h_change:2.0,
            xau_24h_change:0.9, xag_24h_change:1.2, sats_24h_change:-0.4 },
  monero:{  gbp:307, usd:369, eur:353, aud:565, xau:0.10529, xag:8.431, sats:548000,
            gbp_24h_change:-0.8, usd_24h_change:-1.0, eur_24h_change:-0.9, aud_24h_change:-0.7,
            xau_24h_change:-1.6, xag_24h_change:-1.3, sats_24h_change:-2.9 }
};
const MARKETS = c => [
  { id:'bitcoin', ['price_change_percentage_24h_in_currency']:2.1,
    ['price_change_percentage_7d_in_currency']:8.4,
    ['price_change_percentage_30d_in_currency']:21.8,
    ['price_change_percentage_1y_in_currency']:64.1 },
  { id:'monero', ['price_change_percentage_24h_in_currency']:-0.8,
    ['price_change_percentage_7d_in_currency']:3.3,
    ['price_change_percentage_30d_in_currency']:-4.2,
    ['price_change_percentage_1y_in_currency']:-11.2 }
];
const CHART = () => {
  const out=[]; const now=Date.now();
  for(let i=400;i>=0;i--) out.push([now-i*86400000, 40000+Math.sin(i/9)*6000]);
  return { prices: out };
};
const ADDR = { chain_stats:{funded_txo_sum:900000,spent_txo_sum:100000,tx_count:7},
               mempool_stats:{funded_txo_sum:0,spent_txo_sum:0,tx_count:0} };

let failNet = false, flaky = 0;
async function routes(ctx){
  await ctx.route('**/api.coingecko.com/**', r => {
    if(failNet) return r.abort();
    const u = r.request().url();
    if(u.includes('market_chart')) return r.fulfill({json:CHART()});
    if(u.includes('coins/markets')) return r.fulfill({json:MARKETS()});
    return r.fulfill({json:PRICES});
  });
  await ctx.route('**/mempool.space/**', r => {
    if(failNet) return r.abort();
    const u = r.request().url();
    if(u.includes('/v1/prices')) return r.fulfill({json:{GBP:56535,USD:68000,EUR:65000}});
    return r.fulfill({json:ADDR});
  });
  await ctx.route('**/fonts.g**', r => r.abort());
}

const results = [];
const t = (name, cond, extra) => {
  results.push({name, pass: !!cond, extra});
  console.log((cond?'  ok  ':'  FAIL ')+name+(extra&&!cond?'   '+extra:''));
};

async function fresh(browser, seed){
  const ctx = await browser.newContext();
  await routes(ctx);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: '+e.message));
  page.on('console', m => { if(m.type()==='error'){
    const x=m.text(); if(!/favicon|net::ERR|Failed to load resource/.test(x)) errs.push('console: '+x);
  }});
  if(seed){
    await page.addInitScript(s => {
      try{ localStorage.setItem('assay:v1', s); }catch(e){}
    }, typeof seed==='string'?seed:JSON.stringify(seed));
  }
  await page.goto('http://localhost:8731/index.html', {waitUntil:'networkidle'});
  await page.waitForTimeout(350);
  return { ctx, page, errs };
}

module.exports = { chromium, fresh, t, results, routes,
  setFailNet: v => { failNet = v; }, PRICES };
