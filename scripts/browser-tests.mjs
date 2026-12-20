import {chromium} from 'playwright-core';
import packagedChromium,{inflate} from '@sparticuz/chromium';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,access} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {tmpdir} from 'node:os';

const artifacts=resolve('.cache/browser-tests');await mkdir(artifacts,{recursive:true});
const root=resolve('dist');
let workerRevision='';
const server=createServer(async(req,res)=>{
  const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));
  if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}
  try{let bytes=await readFile(file);if(file.endsWith('/sw.js')&&workerRevision)bytes=Buffer.from(bytes.toString().replace(/habitflow-shell-v[0-9]+/,match=>match+workerRevision));res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'})[extname(file)]||'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${server.address().port}`;
let browser;const results=[],pageErrors=[],a11y=[];
async function check(name,fn){try{await fn();results.push({name,passed:true});console.log('PASS',name);}catch(e){results.push({name,passed:false,error:e.message});console.error('FAIL',name,e.message.slice(0,1800));}}
try{
  // The npm browser package bundles its Linux libraries; no apt/CDN downloads needed.
  let executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
  const env={...process.env};
  if(!executablePath){
    await inflate(resolve('node_modules/@sparticuz/chromium/bin/al2023.tar.br'));
    executablePath=await packagedChromium.executablePath();
    const fontDir=resolve('.cache/browser-fonts');await mkdir(fontDir,{recursive:true});
    const fontFile=join(fontDir,'NotoColorEmoji.ttf');
    try{await access(fontFile);}catch{
      const response=await fetch('https://api.github.com/repos/googlefonts/noto-emoji/contents/fonts/NotoColorEmoji.ttf?ref=v2.047',{headers:{Accept:'application/vnd.github.raw+json'}});
      if(!response.ok)throw new Error(`Emoji font download failed: ${response.status}`);
      await writeFile(fontFile,Buffer.from(await response.arrayBuffer()));
    }
    await writeFile(join(fontDir,'fonts.conf'),`<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>/usr/share/fonts</dir><dir>/usr/local/share/fonts</dir><dir>${join(tmpdir(),'fonts')}</dir><dir>${fontDir}</dir><cachedir>${fontDir}/cache</cachedir></fontconfig>`);
    env.FONTCONFIG_PATH=fontDir;
    env.LD_LIBRARY_PATH=[join(tmpdir(),'al2023/lib'),env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
  browser=await chromium.launch({executablePath,env,args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  console.log('Browser:',browser.version());
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,acceptDownloads:true,reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(7000);
  page.on('pageerror',e=>pageErrors.push(e.message));page.on('dialog',d=>d.accept());
  const audit=async name=>{
    const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    a11y.push({name,violations:result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
  };
  const screenshot=async name=>{await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(artifacts,`${name}.png`),fullPage:true});};
  const getState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('habitflow_v1')));
  async function addTemplate(name){await page.locator('#addBtn').click();await page.locator('#habitCatalog summary').evaluate(el=>{el.parentElement.open=true});await page.locator('#catalogResults button').filter({hasText:name}).click();await page.locator('#saveBtn').click();await page.locator('#overlay').waitFor({state:'hidden'});}
  await check('Empty mobile screen and service worker',async()=>{await page.goto(url);await page.evaluate(()=>navigator.serviceWorker.ready);await screenshot('mobile-empty');await audit('empty-dark');});
  await check('First visit puts a real start action above the fold without adding demo data',async()=>{
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:800});await page.evaluate(()=>scrollTo(0,0));
      const box=await page.locator('#onboardingAdd').boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<800);
      assert.equal(await page.locator('#todaySurfaces').isVisible(),false);
      assert.equal(await page.locator('.view-controls').isVisible(),false);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await screenshot('desktop-onboarding');
    await page.locator('#onboardingAdd').click();await page.locator('#cancelBtn').click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'onboardingAdd');
    const chooser=page.waitForEvent('filechooser');await page.locator('#onboardingImport').click();await chooser;
    assert.equal(await page.evaluate(()=>state.habits.length),0);
    await page.setViewportSize({width:390,height:844});await audit('onboarding-dark');
  });
  await check('Create quantity, timer, avoidance and check habits through UI',async()=>{
    for(const name of ['Spij vodo','Umij zobe','Dan brez kajenja','Pojej zdrav obrok'])await addTemplate(name);
    assert.equal((await getState()).habits.length,4);
    assert.equal(await page.locator('#emptyState').isVisible(),false);assert.equal(await page.locator('#todaySurfaces').isVisible(),true);
    const main=await page.locator('#view-today').boundingBox(),surfaces=await page.locator('#todaySurfaces').boundingBox();assert.ok(main.y<surfaces.y);
  });
  await check('Ring view, quantity progress and persisted theme',async()=>{
    await page.locator('#layoutChoice').selectOption('rings');await page.locator('#accentChoice').selectOption('aurora');
    const card=page.locator('#habitList .habit').filter({hasText:'Spij vodo'});
    await card.locator('[data-value-input]').fill('4');await card.locator('[data-value-save]').click();
    assert.equal(await card.locator('.habit-icon').evaluate(e=>e.style.getPropertyValue('--progress')),'180deg');
    await page.reload();assert.equal(await page.locator('#layoutChoice').inputValue(),'rings');assert.equal(await page.locator('#accentChoice').inputValue(),'aurora');
  });
  await check('Timer runs, survives reload, pauses and reaches goal (accelerated clock)',async()=>{
    await page.locator('[data-timer-action]').click();
    await page.evaluate(()=>{const h=state.habits.find(h=>h.kind==='timer');state.timers[h.id].start=Date.now()-65000;save();});
    await page.reload();await page.locator('[data-timer-action]').click();
    let data=await getState();let h=data.habits.find(h=>h.kind==='timer');assert.equal(data.timers[h.id].start,0);
    assert.ok(Object.values(data.logs[h.id])[0]>=1);
    await page.locator('[data-timer-action]').click();
    await page.evaluate(()=>{const h=state.habits.find(h=>h.kind==='timer');state.timers[h.id].start=Date.now()-180000;tickTimers();});
    data=await getState();assert.equal(Object.values(data.logs[h.id])[0],3);assert.equal(data.timers[h.id].seconds,180);assert.equal(data.timers[h.id].start,0);
  });
  await check('Avoidance confirmation and note editing',async()=>{
    const card=page.locator('#habitList .habit').filter({hasText:'Dan brez kajenja'});
    await card.locator('[data-toggle]').click();await card.locator('[data-note-toggle]').click();
    await card.locator('textarea').fill('Dan brez cigarete.');await card.locator('[data-note-save]').click();
    const data=await getState(),h=data.habits.find(h=>h.kind==='avoid');assert.ok(Object.values(data.notes[h.id]).includes('Dan brez cigarete.'));
  });
  await check('Mobile layouts at 320, 390 and 768 px do not overflow',async()=>{
    for(const width of [320,390,768]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Document overflow at ${width}px`);
      const overflow=await page.locator('#habitList .habit').evaluateAll(cards=>cards.filter(c=>c.scrollWidth>c.clientWidth+1).map(c=>({name:c.querySelector('.habit-name').textContent,width:c.clientWidth,scroll:c.scrollWidth})));
      assert.deepEqual(overflow,[],`Card overflow at ${width}px`);await screenshot(`mobile-rings-${width}`);
    }
    await page.setViewportSize({width:390,height:844});await audit('rings-aurora-dark');
  });
  await check('Statistics filters and real PNG download',async()=>{
    await page.locator('[data-view="stats"]').click();await page.locator('#insightPeriod').selectOption('all');
    const downloadPromise=page.waitForEvent('download');await page.locator('#shareStats').click();const download=await downloadPromise;
    const path=join(artifacts,'stats-export.png');await download.saveAs(path);const bytes=await readFile(path);
    assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
    await screenshot('mobile-stats');await audit('stats-dark');
  });
  await check('JSON backup download and replacement import preserve new fields',async()=>{
    const before=await getState(),event=page.waitForEvent('download');await page.locator('#exportBtn').click();const download=await event;
    const path=join(artifacts,'backup.json');await download.saveAs(path);const backup=JSON.parse(await readFile(path,'utf8'));
    assert.equal(backup.habits.length,before.habits.length);
    await page.locator('#importFile').setInputFiles(path);await page.locator('#importReplace').click();
    await page.locator('#importReviewOverlay').waitFor({state:'hidden'});
    assert.deepEqual((await getState()).logs,before.logs);assert.equal((await getState()).habits.find(h=>h.kind==='timer').metricUnit,'min');
  });
  await check('Light theme, desktop and keyboard editor',async()=>{
    await page.locator('#themeBtn').click();await page.setViewportSize({width:1440,height:1000});await screenshot('desktop-stats-light');await audit('stats-light');
    await page.locator('[data-view="today"]').click();await page.locator('#layoutChoice').selectOption('list');await page.locator('#accentChoice').selectOption('default');
    await screenshot('desktop-list-light');await audit('list-light');
    await page.locator('#addBtn').click();await screenshot('editor-light');await audit('editor-light');
    await page.keyboard.press('Escape');assert.ok(await page.locator('#addBtn').evaluate(e=>e===document.activeElement));
  });
  await check('Small-screen list, mobile editor and focus containment',async()=>{
    await page.setViewportSize({width:320,height:740});
    await page.locator('[data-view="today"]').click();await page.locator('#layoutChoice').selectOption('list');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Small-screen list overflows');
    const overflow=await page.locator('#habitList .habit').evaluateAll(cards=>cards.filter(c=>c.scrollWidth>c.clientWidth+1).map(c=>c.querySelector('.habit-name').textContent));
    assert.deepEqual(overflow,[]);
    await page.locator('#addBtn').click();await screenshot('mobile-editor');await audit('mobile-editor-light');
    for(let i=0;i<30;i++){await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>!!document.activeElement.closest('#overlay')),'Focus escaped editor');}
    await page.keyboard.press('Escape');
  });
  await check('Calendar history and reflection editing',async()=>{
    await page.setViewportSize({width:390,height:844});await page.locator('[data-view="calendar"]').click();
    const yesterday=await page.evaluate(()=>dstr(addDays(new Date(),-1)));
    await page.locator('#historyDate').fill(yesterday);await page.locator('#historyDate').dispatchEvent('change');
    const row=page.locator('.history-item').filter({hasText:'Spij vodo'});
    await row.locator('[data-history-value]').fill('7');await row.locator('[data-history-save-value]').click();
    await page.locator('[data-mood="4"]').click();await page.locator('#reflectionNote').fill('Uspešen preizkus dnevnika.');await page.locator('#saveReflection').click();
    const data=await getState(),h=data.habits.find(h=>h.name==='Spij vodo');assert.equal(data.logs[h.id][yesterday],7);assert.equal(data.reflections[yesterday].mood,4);
    assert.equal(data.completedAt[h.id][yesterday],undefined);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Calendar overflows');
    await screenshot('mobile-calendar');await audit('calendar-light');
  });
  await check('Habit details, archive and restore retain history',async()=>{
    await page.locator('[data-view="stats"]').click();await page.locator('[data-open-detail]').first().click();
    await screenshot('mobile-detail');await audit('detail-light');await page.locator('#detailClose').click();
    await page.locator('[data-view="today"]').click();await page.locator('[data-edit]').first().click();await page.locator('#archiveBtn').click();
    assert.equal((await getState()).habits.filter(h=>h.archived).length,1);
    await page.locator('#archivedPanel summary').click();await page.locator('[data-restore-habit]').click();
    const data=await getState();assert.equal(data.habits.filter(h=>h.archived).length,0);assert.ok(Object.keys(data.logs[data.habits[0].id]).length>=2);
    await page.locator('#layoutChoice').selectOption('rings');
  });
  await check('Seven today surfaces, category filters and direct quantity input',async()=>{
    await page.locator('#surfaceCategory').selectOption('health');
    for(const view of ['tasks','history','month','score','streak','frequency','target']){
      await page.locator('#surfaceView').selectOption(view);
      assert.equal(await page.locator('[data-surface-card]').count(),4);
      await audit(`surface-${view}-light`);
    }
    await page.locator('#surfaceCategory').selectOption('work');assert.equal(await page.locator('[data-surface-card]').count(),0);
    await page.locator('#surfaceCategory').selectOption('health');await page.locator('#surfaceView').selectOption('tasks');
    const card=page.locator('[data-surface-card]').filter({hasText:'Spij vodo'});
    await card.locator('input').fill('6');await card.locator('button[type="submit"]').click();
    const data=await getState(),h=data.habits.find(h=>h.name==='Spij vodo');assert.ok(Object.values(data.logs[h.id]).includes(6));
    await page.locator('#surfaceStatus').selectOption('pending');assert.equal(await page.locator('[data-surface-card]').count(),2);
    await page.reload();assert.equal(await page.locator('#surfaceStatus').inputValue(),'pending');
    await page.locator('#surfaceStatus').selectOption('all');await page.locator('#surfaceCategory').selectOption('');
  });
  await check('Focus mode and timer control share the same persisted session',async()=>{
    await page.evaluate(()=>{const h=state.habits.find(h=>h.kind==='timer');delete state.logs[h.id][todayStr()];delete state.timers[h.id];save();renderAll();});
    await page.locator('#surfaceFocus').click();assert.equal(await page.locator('#view-today').isVisible(),false);
    const card=page.locator('[data-surface-card]').filter({hasText:'Umij zobe'});
    await card.locator('[data-surface-action="start"]').click();await page.reload();
    assert.ok(await card.locator('[data-surface-action="pause"]').isVisible());
    await page.evaluate(()=>{const h=state.habits.find(h=>h.kind==='timer');state.timers[h.id].start=Date.now()-61000;});
    await card.locator('[data-surface-action="pause"]').click();
    const data=await getState(),h=data.habits.find(h=>h.kind==='timer');assert.ok(Object.values(data.logs[h.id])[0]>=1);assert.equal(data.timers[h.id].start,0);
    for(const width of [320,768,1440]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
    await page.setViewportSize({width:390,height:844});await page.locator('#surfaceView').selectOption('history');await screenshot('today-focus-history');await audit('today-focus-light');
    await page.locator('#surfaceFocus').click();await page.locator('#surfaceView').selectOption('tasks');
  });
  await check('Three-habit shortlist persists, remains actionable and restores all habits',async()=>{
    const total=await page.locator('[data-surface-card]').count();assert.ok(total>3);
    for(let i=0;i<3;i++)await page.locator('[data-surface-pin]').nth(i).click();
    await page.locator('[data-surface-pin]').nth(3).click();
    assert.equal(await page.locator('[data-surface-pin][aria-pressed="true"]').count(),3);
    await page.locator('#surfacePinned').click();assert.equal(await page.locator('[data-surface-card]').count(),3);
    await page.reload();assert.equal(await page.locator('[data-surface-card]').count(),3);
    await page.locator('#surfaceView').selectOption('month');
    assert.ok(await page.locator('.month-day').count()>0);
    for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
    await page.setViewportSize({width:390,height:844});await audit('monthly-shortlist-light');await screenshot('monthly-shortlist');
    await page.locator('[data-surface-pin]').first().click();assert.equal(await page.locator('[data-surface-card]').count(),2);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'surfacePinned');
    await page.locator('#surfacePinned').click();assert.equal(await page.locator('[data-surface-card]').count(),total);
    await page.locator('#surfaceView').selectOption('tasks');
  });
  await check('Pomodoro resumes, completes and explicitly prepares breaks without changing habits',async()=>{
    await page.locator('#pomodoroPanel summary').click();
    await page.locator('#pomoPreset').selectOption('50');assert.equal(await page.locator('#pomoClock').textContent(),'50:00');
    const logs=JSON.stringify((await getState()).logs);
    await page.locator('#pomoToggle').click();assert.equal(await page.locator('#pomoToggle').textContent(),'Premor');
    await page.evaluate(()=>{state.pomodoro.deadline=Date.now()+60000;save(false);});
    await page.reload();await page.locator('#pomodoroPanel summary').click();
    assert.equal(await page.locator('#pomoToggle').textContent(),'Premor');
    await page.locator('#pomoToggle').click();assert.equal(await page.locator('#pomoToggle').textContent(),'Nadaljuj');
    await page.locator('#pomoToggle').click();
    await page.evaluate(()=>{state.pomodoro.deadline=Date.now()-1;tickTimers();});
    assert.equal(await page.locator('#pomoClock').textContent(),'0:00');
    await page.locator('#pomoNext').click();assert.equal(await page.locator('#pomoClock').textContent(),'10:00');
    assert.equal(await page.locator('#pomoToggle').textContent(),'Začni odmor');
    assert.equal(JSON.stringify((await getState()).logs),logs);
    for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
    await page.setViewportSize({width:390,height:844});await audit('pomodoro-light');await screenshot('pomodoro-break');
    await page.locator('#pomoReset').click();await page.locator('#pomodoroPanel summary').click();
  });
  await check('Installation guide is accessible on each supported platform',async()=>{
    await page.locator('#installBtn').click();
    for(const platform of ['ios','android','windows','other']){await page.locator('#installPlatform').selectOption(platform);assert.ok(await page.locator('#installSteps li').count()>=2);}
    assert.equal(await page.locator('#nativeInstall').isVisible(),false);
    await page.locator('#installPlatform').selectOption('ios');await screenshot('install-ios-guide');await audit('install-guide-light');
    for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>!!document.activeElement.closest('#installOverlay')));}
    await page.keyboard.press('Escape');assert.ok(await page.locator('#installBtn').evaluate(e=>e===document.activeElement));
    await page.locator('#themeBtn').click();await page.locator('#installBtn').click();await audit('install-guide-dark');await page.keyboard.press('Escape');
  });
  await check('Offline reload serves cached application and retains habits',async()=>{
    await page.evaluate(()=>navigator.serviceWorker.ready);await context.setOffline(true);await page.reload();
    assert.equal(await page.locator('#habitList .habit').count(),4);await screenshot('offline');await context.setOffline(false);
  });
  await check('Offline launch shortcuts navigate without completing any habits',async()=>{
    const before=(await getState()).logs;
    await context.setOffline(true);
    await page.goto(url+'/?view=today&focus=1');assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('focus-mode')));
    await page.goto(url+'/?view=calendar');assert.ok(await page.locator('#view-calendar').isVisible());
    await page.goto(url+'/?view=stats');assert.ok(await page.locator('#view-stats').isVisible());
    const session=(await getState()).pomodoro;
    await page.goto(url+'/?view=pomodoro');assert.ok(await page.locator('#pomoToggle').isVisible());
    assert.deepEqual((await getState()).pomodoro,session);
    assert.deepEqual((await getState()).logs,before);
    const manifest=await page.evaluate(async()=>await (await fetch('/manifest.webmanifest')).json());assert.equal(manifest.shortcuts.length,4);assert.equal(manifest.orientation,'any');
    await context.setOffline(false);
  });
  await check('Real service worker update waits for consent and retains saved habits',async()=>{
    await page.goto(url+'/?view=today');await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.locator('#addBtn').click();await page.locator('#fName').fill('Neshranjen osnutek');
    const before=(await getState()).logs;
    workerRevision='-update-test';
    await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
    await page.waitForFunction(()=>!document.getElementById('updateNotice').classList.contains('hidden'));
    assert.equal(await page.locator('#fName').inputValue(),'Neshranjen osnutek');
    assert.equal(await page.locator('#overlay').isVisible(),true);
    await page.locator('#cancelBtn').click();await audit('update-prompt');
    page.removeAllListeners('dialog');page.once('dialog',d=>d.dismiss());
    await page.locator('#applyUpdate').click();assert.equal(await page.locator('#updateNotice').isVisible(),true);
    assert.ok(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting));
    await page.locator('#dismissUpdate').click();assert.equal(await page.locator('#updateNotice').isVisible(),false);
    await page.reload();await page.locator('#updateNotice').waitFor({state:'visible'});
    page.on('dialog',d=>d.accept());
    await Promise.all([page.waitForEvent('load'),page.locator('#applyUpdate').click()]);
    await page.evaluate(()=>navigator.serviceWorker.ready);
    assert.deepEqual((await getState()).logs,before);
    assert.equal(await page.locator('#updateNotice').isVisible(),false);
    assert.equal(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting),false);
    await context.setOffline(true);await page.reload();assert.deepEqual((await getState()).logs,before);await context.setOffline(false);
  });
  await check('No uncaught browser errors',async()=>assert.deepEqual(pageErrors,[]));
  await check('WCAG A/AA automated scans',async()=>{const failed=a11y.filter(a=>a.violations.length);assert.equal(failed.length,0,JSON.stringify(failed));});
  await context.close();
}catch(e){results.push({name:'Browser setup/run',passed:false,error:e.stack});console.error(e);}
finally{await browser?.close();await new Promise(r=>server.close(r));await writeFile(join(artifacts,'report.json'),JSON.stringify({results,pageErrors,a11y},null,2));}
console.log(`\n${results.filter(r=>r.passed).length}/${results.length} browser checks passed. Artifacts: ${artifacts}`);
if(results.some(r=>!r.passed))process.exitCode=1;
