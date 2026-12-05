const { chromium, fresh, t, results } = require('./harness');
(async () => {
const browser = await chromium.launch({args:['--no-sandbox']});
console.log('\n[13] light is the default');
{
  const {ctx,page,errs} = await fresh(browser);      // nothing stored at all
  const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  t('a fresh install opens light', bg==='rgb(247, 244, 238)', bg);
  const attr = await page.getAttribute('html','data-theme');
  t('html carries data-theme=light', attr==='light', attr);
  const meta = await page.getAttribute('meta[name="theme-color"]','content');
  t('browser chrome matches', meta.toUpperCase()==='#F7F4EE', meta);
  const first = await page.textContent('#themeSeg button');
  t('Light is the first choice offered', first==='Light', first);
  t('clean', errs.length===0, errs.join(' | '));
  await ctx.close();
}
{
  // no-JS resilience: the markup alone must not flash dark
  const ctx = await browser.newContext({javaScriptEnabled:false});
  const page = await ctx.newPage();
  await page.goto('http://localhost:8731/index.html');
  const bg = await page.evaluate(()=>1).catch(()=>null);
  const attr = await page.getAttribute('html','data-theme');
  t('light holds with scripting off', attr==='light', attr);
  await ctx.close();
}
{
  const {ctx,page} = await fresh(browser, {v:4,theme:'dark',holdings:[]});
  const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  t('an existing dark install stays dark', bg==='rgb(19, 21, 25)', bg);
  await ctx.close();
}
{
  const ctx = await browser.newContext({colorScheme:'dark'});
  await require('./harness').routes(ctx);
  const page = await ctx.newPage();
  await page.addInitScript(s=>localStorage.setItem('assay:v1',s),
    JSON.stringify({v:4,theme:'auto',holdings:[]}));
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  t('auto follows a dark phone', bg==='rgb(19, 21, 25)', bg);
  await ctx.close();
}
{
  const ctx = await browser.newContext({colorScheme:'light'});
  await require('./harness').routes(ctx);
  const page = await ctx.newPage();
  await page.addInitScript(s=>localStorage.setItem('assay:v1',s),
    JSON.stringify({v:4,theme:'auto',holdings:[]}));
  await page.goto('http://localhost:8731/index.html',{waitUntil:'networkidle'});
  const bg = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  t('auto follows a light phone', bg==='rgb(247, 244, 238)', bg);
  await ctx.close();
}
// and the light theme has to survive a real ledger without contrast failures
{
  const {ctx,page,errs} = await fresh(browser, require('./journey.json'));
  for(const th of ['light','dark']){
  await page.evaluate(t=>{ state.theme=t; applyTheme(); render(); }, th);
  await page.waitForTimeout(200);
  const faint = await page.evaluate(()=>{
    function lum(c){const m=c.match(/\d+/g).map(Number);
      const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)};
      return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);}
    const bad=[];
    document.querySelectorAll('#ledger *, .plate *, .stackcard *').forEach(el=>{
      if(el.children.length || !(el.textContent||'').trim()) return;
      const cs=getComputedStyle(el);
      if(parseFloat(cs.fontSize)<9) return;
      let bg=cs.backgroundColor, p=el;
      while((bg==='rgba(0, 0, 0, 0)'||!bg) && p.parentElement){p=p.parentElement;bg=getComputedStyle(p).backgroundColor;}
      const a=lum(cs.color), b=lum(bg||'rgb(255,255,255)');
      const r=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
      if(r<4.5) bad.push(el.textContent.trim().slice(0,28)+' @'+r.toFixed(2));
    });
    return bad;
  });
  t('every visible label clears 4.5:1 in '+th, faint.length===0, faint.slice(0,6).join(' | '));
  }
  t('ledger renders clean in both', errs.length===0, errs.join(' | '));
  await ctx.close();
}
await browser.close();
const bad = results.filter(r=>!r.pass);
console.log('\n'+(bad.length? bad.length+' FAILED of '+results.length : 'all '+results.length+' passed'));
process.exit(bad.length?1:0);
})();
