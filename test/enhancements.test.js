const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
function boot(t,backup,configure){
  const errors=[];const console=new VirtualConsole();console.on('jsdomError',e=>errors.push(e));
  const dom=new JSDOM(html,{url:'https://habitflow.test',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:console,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
    w.matchMedia=()=>({matches:false,addEventListener(){}});w.confirm=()=>true;
    if(backup)w.localStorage.setItem('habitflow_v1',JSON.stringify(backup));
    configure?.(w);
  }});
  t.after(()=>{dom.window.close();assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));});
  return dom.window;
}
const habit=(extra={})=>({id:'walk',name:'Sprehod',icon:'🚶',color:'#6c8cff',target:'daily',createdAt:Date.now(),...extra});
function change(w,id,value){const el=w.document.getElementById(id);el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}));}
function stored(w){return JSON.parse(w.localStorage.getItem('habitflow_v1'));}
test('app boots, creates a timer from catalog and persists ring layout',async t=>{
  const w=boot(t);const d=w.document;
  d.getElementById('addBtn').click();d.querySelector('[data-catalog="3"]').click();
  assert.equal(d.getElementById('fKind').value,'timer');d.getElementById('saveBtn').click();
  await Promise.resolve();assert.equal(stored(w).habits[0].metricUnit,'min');
  assert.ok(d.querySelector('[data-timer-action]'));
  change(w,'layoutChoice','rings');assert.ok(d.getElementById('habitList').classList.contains('ring-grid'));
  assert.equal(stored(w).viewMode,'rings');
});
test('avoid habit requires explicit confirmation and retains history after reload',t=>{
  const w=boot(t,{habits:[habit({kind:'avoid'})],logs:{}}),d=w.document;
  assert.equal(w.eval('isDone("walk",todayStr())'),false);
  d.querySelector('#habitList [data-toggle]').click();
  const data=stored(w),ds=w.eval('todayStr()');assert.equal(data.logs.walk[ds],true);assert.ok(data.completedAt.walk[ds]);
  d.querySelector('#habitList [data-toggle]').click();assert.equal(stored(w).completedAt.walk[ds],undefined);
});
test('timer pauses, resumes, completes and survives persisted state',t=>{
  const w=boot(t,{habits:[habit({kind:'timer',metricTarget:3,metricUnit:'min'})],logs:{}});
  w.document.querySelector('[data-timer-action]').click();assert.ok(stored(w).timers.walk.start);
  w.eval('state.timers.walk.start=Date.now()-65000');w.document.querySelector('[data-timer-action]').click();
  assert.ok(stored(w).logs.walk[w.eval('todayStr()')]>=1);assert.equal(stored(w).timers.walk.start,0);
  w.document.querySelector('[data-timer-action]').click();w.eval('state.timers.walk.start=Date.now()-180000;tickTimers()');
  assert.equal(w.eval('isDone("walk",todayStr())'),true);assert.equal(stored(w).timers.walk.start,0);
  const next=boot(t,stored(w));assert.equal(next.eval('isDone("walk",todayStr())'),true);
});
test('timer caps elapsed time at local midnight without crediting next day',t=>{
  const w=boot(t);const seconds=w.eval('timerSeconds({date:"2026-01-01",seconds:0,start:new Date(2026,0,1,23,59).getTime()},new Date(2026,0,2,2).getTime())');
  assert.equal(seconds,60);
});
test('old backups preserve logs and do not invent completion timestamps',t=>{
  const w=boot(t,{habits:[habit()],logs:{walk:{'2026-01-01':true}}});
  w.eval('save()');assert.equal(stored(w).logs.walk['2026-01-01'],true);assert.deepEqual(stored(w).completedAt.walk,{});
  assert.equal(stored(w).habits[0].kind,'check');
});
test('insights honor skipped days, schedules and creation dates',t=>{
  const w=boot(t);
  w.eval('state=normalizeState({habits:[{id:"h",name:"Test",createdAt:new Date(2026,0,5).getTime(),target:"custom",weekdays:[1,2,3]}],logs:{h:{"2026-01-05":true}},skips:{h:{"2026-01-06":true}}})');
  const result=w.eval('computeInsights(state.habits,"2026-01-01","2026-01-07")');
  assert.equal(result.total,2);assert.equal(result.done,1);assert.equal(result.percent,50);
});
test('backup merge retains new settings and imported completion times without overwriting local entries',t=>{
  const w=boot(t);const result=w.eval(`mergeBackupData(normalizeState({habits:[],viewMode:'rings'}),normalizeState({habits:[{id:'h',name:'Timer',kind:'timer',metricTarget:3}],logs:{h:{'2026-01-01':3}},completedAt:{h:{'2026-01-01':new Date(2026,0,1,10).getTime()}}}))`);
  assert.equal(result.viewMode,'rings');assert.equal(result.habits[0].kind,'timer');assert.ok(result.completedAt.h['2026-01-01']);
});
test('empty states, filters, archive and reset remain usable',t=>{
  const w=boot(t,{habits:[habit()]});const d=w.document;
  change(w,'insightPeriod','all');d.querySelector('[data-edit]').click();d.getElementById('archiveBtn').click();
  assert.equal(stored(w).habits[0].archived,true);assert.ok(d.getElementById('insightContent').textContent.includes('še ni'));
  d.getElementById('resetBtn').click();assert.equal(stored(w).habits.length,0);
  d.getElementById('addBtn').click();assert.equal(d.getElementById('fKind').value,'check');
});
test('import does not manufacture hours for historical confirmations',t=>{
  const w=boot(t),ds=w.eval('todayStr()');
  w.eval(`pendingImportData=normalizeState({habits:[{id:'imported',name:'Imported'}],logs:{imported:{[todayStr()]:true}}});finishImport('replace')`);
  assert.equal(stored(w).logs.imported[ds],true);assert.equal(stored(w).completedAt.imported[ds],undefined);
});
test('new completion hours can be filtered by habit without losing data',t=>{
  const w=boot(t,{habits:[habit()]});w.document.querySelector('#habitList [data-toggle]').click();
  w.document.querySelector('[data-insight-id="walk"]').click();
  assert.equal(w.document.getElementById('insightHabit').value,'walk');
  assert.ok(w.document.querySelector('.hour-bars'));
});
test('note editor opens and saves inside the correct habit card',t=>{
  const w=boot(t,{habits:[habit()]});const d=w.document;
  d.querySelector('#habitList [data-note-toggle]').click();
  assert.equal(d.querySelector('#habitList .note-editor').classList.contains('hidden'),false);
  d.querySelector('#habitList textarea').value='Ohrani opombo';d.querySelector('#habitList [data-note-save]').click();
  assert.equal(stored(w).notes.walk[w.eval('todayStr()')],'Ohrani opombo');
});
test('timer settlement caps displayed seconds at the goal',t=>{
  const w=boot(t,{habits:[habit({kind:'timer',metricTarget:3,metricUnit:'min'})]});
  w.eval('state.timers.walk={date:todayStr(),seconds:60,start:Date.now()-240000};settleTimer("walk");save()');
  assert.equal(stored(w).timers.walk.seconds,180);assert.equal(stored(w).logs.walk[w.eval('todayStr()')],3);
});
test('today snapshot is versioned, detached and excludes private notes',t=>{
  const w=boot(t,{habits:[habit({category:'health'}),habit({id:'archived',archived:true})],notes:{walk:{'2026-01-01':'PRIVATE'}}});
  const snapshot=w.eval('getTodaySurfaceSnapshot()');assert.equal(snapshot.schemaVersion,1);assert.equal(snapshot.habits.length,1);
  assert.equal(snapshot.capabilities.nativeWidgets,false);assert.equal(JSON.stringify(snapshot).includes('PRIVATE'),false);
  snapshot.habits[0].name='Changed outside';assert.equal(w.eval('state.habits[0].name'),'Sprehod');
});
test('all six surfaces render and preferences survive reload',t=>{
  const w=boot(t,{habits:[habit({category:'health'})]});
  for(const view of ['tasks','history','score','streak','frequency','target']){
    change(w,'surfaceView',view);assert.equal(w.document.querySelectorAll('[data-surface-card]').length,1);
  }
  change(w,'surfaceCategory','home');assert.ok(w.document.getElementById('quickActions').textContent.includes('Ni navad'));
  change(w,'surfaceCategory','health');w.document.getElementById('surfaceFocus').click();
  const next=boot(t,stored(w));assert.equal(next.document.getElementById('surfaceView').value,'target');assert.ok(next.document.body.classList.contains('focus-mode'));
});
test('surface actions reject stale dates and duplicate completion without toggling back',t=>{
  const w=boot(t,{habits:[habit({kind:'avoid'})]});
  assert.equal(w.eval('applySurfaceAction({id:"walk",date:"2000-01-01",type:"complete"})'),false);
  assert.equal(w.eval('isDone("walk",todayStr())'),false);
  assert.equal(w.eval('applySurfaceAction({id:"walk",date:todayStr(),type:"complete"})'),true);
  assert.equal(w.eval('applySurfaceAction({id:"walk",date:todayStr(),type:"complete"})'),false);
  assert.equal(w.eval('isDone("walk",todayStr())'),true);
});
test('surface actions reject archived, unscheduled and completed weekly goals',t=>{
  const w=boot(t);
  w.eval(`state=normalizeState({habits:[{id:'off',name:'Off',target:'custom',weekdays:[(new Date().getDay()+1)%7]},{id:'archived',name:'Archived',archived:true},{id:'weekly',name:'Weekly',target:'w3'}]});
    const monday=addDays(new Date(),-((new Date().getDay()+6)%7));
    for(let i=0;i<7;i++){const ds=dstr(addDays(monday,i));if(ds!==todayStr())state.logs.weekly[ds]=true;}`);
  for(const id of ['off','archived','weekly'])assert.equal(w.eval(`applySurfaceAction({id:'${id}',date:todayStr(),type:'complete'})`),false);
});
test('quantity actions validate data and timer surface shares pause/resume with cards',t=>{
  const w=boot(t,{habits:[habit({kind:'quantity',metricTarget:8}),habit({id:'timer',kind:'timer',metricTarget:3,metricUnit:'min'})]});
  for(const value of ['','NaN','-1','1000000001'])assert.equal(w.eval(`applySurfaceAction({id:'walk',date:todayStr(),type:'quantity',value:'${value}'})`),false);
  assert.equal(w.eval(`applySurfaceAction({id:'walk',date:todayStr(),type:'quantity',value:'4'})`),true);
  assert.equal(w.eval('getTodaySurfaceSnapshot().habits[0].progress'),.5);
  assert.equal(w.eval(`applySurfaceAction({id:'timer',date:todayStr(),type:'start'})`),true);
  assert.equal(w.eval(`applySurfaceAction({id:'timer',date:todayStr(),type:'start'})`),false);
  w.eval(`state.timers.timer.start=Date.now()-61000;applySurfaceAction({id:'timer',date:todayStr(),type:'pause'})`);
  assert.equal(w.eval('state.timers.timer.start'),0);assert.ok(w.eval('state.logs.timer[todayStr()]')>=1);
});
test('surface settings are sanitized and backup merge preserves local display choices',t=>{
  const w=boot(t);const clean=w.eval(`normalizeState({surfacePrefs:{category:'unknown',view:'invalid',status:'bad',focus:'yes'}})`);
  assert.equal(clean.surfacePrefs.view,'tasks');assert.equal(clean.surfacePrefs.focus,false);assert.equal(clean.surfacePrefs.category,'');
  const merged=w.eval(`mergeBackupData(normalizeState({surfacePrefs:{category:'health',view:'history',focus:true}}),normalizeState({surfacePrefs:{view:'score'}}))`);
  assert.equal(merged.surfacePrefs.view,'history');assert.equal(merged.surfacePrefs.focus,true);
});
test('installation guide has platform-specific steps and restores focus',t=>{
  const w=boot(t);const d=w.document;d.getElementById('installBtn').focus();d.getElementById('installBtn').click();
  for(const platform of ['ios','android','windows','other']){change(w,'installPlatform',platform);assert.ok(d.querySelectorAll('#installSteps li').length>=2);}
  assert.ok(d.getElementById('nativeInstall').classList.contains('hidden'));
  d.getElementById('installClose').click();assert.equal(d.activeElement.id,'installBtn');assert.equal(d.querySelector('.wrap').inert,false);
});
test('timer countdown reflects manual completion and zero remaining',t=>{
  const w=boot(t,{habits:[habit({kind:'timer',metricTarget:3,metricUnit:'min'})]});
  w.eval('state.logs.walk[todayStr()]=3;renderAll();tickTimers()');
  assert.equal(w.document.querySelector('[data-surface-clock]').textContent,'0:00');
  assert.equal(w.eval('getTodaySurfaceSnapshot().habits[0].timer.remainingSeconds'),0);
});
test('focused view can open and cancel the existing habit editor',t=>{
  const w=boot(t,{habits:[habit()],surfacePrefs:{focus:true}});const d=w.document;
  d.getElementById('surfaceAdd').focus();d.getElementById('surfaceAdd').click();assert.ok(d.getElementById('overlay').classList.contains('open'));
  d.getElementById('cancelBtn').click();assert.equal(d.activeElement.id,'surfaceAdd');assert.ok(d.body.classList.contains('focus-mode'));
});

test('Android export bridge sends file content to the document picker adapter',async t=>{
  let payload;
  const w=boot(t,null,w=>{w.Capacitor={isNativePlatform:()=>true,getPlatform:()=>"android",isPluginAvailable:name=>name==="HabitFiles",registerPlugin:()=>({saveDocument:async input=>{payload=input;return {cancelled:false};}})};});
  const success=await w.eval('exportDocument(new Blob(["test vsebina"],{type:"text/csv;charset=utf-8"}),"test.csv")');
  assert.equal(success,true);assert.equal(payload.filename,'test.csv');assert.equal(payload.mime,'text/csv');assert.equal(Buffer.from(payload.base64,'base64').toString(),'test vsebina');
  assert.match(w.document.getElementById('toastMessage').textContent,/shranjena/);
  w.document.getElementById('installBtn').click();assert.match(w.document.getElementById('installStatus').textContent,/Androidovi aplikaciji/);
  assert.ok(w.document.getElementById('installSteps').classList.contains('hidden'));
});
test('Android cancelled export is not reported as saved',async t=>{
  const w=boot(t,null,w=>{w.Capacitor={isNativePlatform:()=>true,getPlatform:()=>"android",isPluginAvailable:()=>true,registerPlugin:()=>({saveDocument:async()=>({cancelled:true})})};});
  assert.equal(await w.eval('exportDocument(new Blob(["{}"],{type:"application/json"}),"backup.json")'),false);
  assert.match(w.document.getElementById('toastMessage').textContent,/preklican/);
});
test('Android without the file plugin fails explicitly rather than pretending to download',async t=>{
  const w=boot(t,null,w=>{w.Capacitor={isNativePlatform:()=>true,getPlatform:()=>"android",isPluginAvailable:()=>false};});
  await assert.rejects(w.eval('exportDocument(new Blob(["{}"],{type:"application/json"}),"backup.json")'),/modul za izvoz/);
});
test('monthly heat map aligns leap February and distinguishes partial, skipped and future days',t=>{
  const w=boot(t,{habits:[habit({createdAt:new Date(2024,1,2).getTime(),kind:'quantity',metricTarget:10})],logs:{walk:{'2024-02-02':4,'2024-02-03':10}}});
  w.eval('state.skips.walk={"2024-02-04":true}');
  const month=w.eval('getHabitMonth(state.habits[0],new Date(2024,1,10))');
  assert.equal(month.days.length,29);assert.equal(month.offset,3);
  assert.equal(month.days[0].status,'rest');assert.equal(month.days[1].status,'partial');assert.equal(month.days[2].status,'done');
  assert.equal(month.days[3].status,'skipped');assert.equal(month.days[9].status,'missed');assert.equal(month.days[10].status,'future');
});
test('monthly view persists and keeps today actions alongside accessible calendar cells',t=>{
  const w=boot(t,{habits:[habit()]});change(w,'surfaceView','month');
  assert.ok(w.document.querySelector('.month-grid [aria-label]'));
  assert.ok(w.document.querySelector('[data-surface-action="complete"]'));
  const next=boot(t,stored(w));assert.equal(next.document.getElementById('surfaceView').value,'month');
});
test('shortlist limits only pinned habits, persists selection and never changes logs',t=>{
  const w=boot(t,{habits:['a','b','c','d'].map(id=>habit({id}))});
  for(const id of ['a','b','c'])assert.equal(w.toggleSurfacePin(id),true);
  assert.equal(w.toggleSurfacePin('d'),false);
  w.document.getElementById('surfacePinned').click();assert.equal(w.document.querySelectorAll('[data-surface-card]').length,3);
  const next=boot(t,stored(w));assert.equal(next.document.querySelectorAll('[data-surface-card]').length,3);
  assert.equal(next.eval('state.habits.length'),4);assert.equal(next.eval('isDone("a",todayStr())'),false);
  next.document.querySelector('[data-surface-pin="a"]').click();assert.equal(next.document.querySelectorAll('[data-surface-card]').length,2);
  assert.equal(next.document.activeElement.id,'surfacePinned');
  next.document.getElementById('surfacePinned').click();assert.equal(next.document.querySelectorAll('[data-surface-card]').length,4);
});
test('shortlist normalization rejects missing, duplicate and archived ids',t=>{
  const w=boot(t,{habits:[habit(),habit({id:'old',archived:true})],surfacePrefs:{pinnedIds:['walk','walk','missing','old'],pinnedOnly:true}});
  assert.equal(w.eval('JSON.stringify(state.surfacePrefs.pinnedIds)'), '["walk"]');
  w.toggleSurfacePin('walk');assert.ok(w.document.querySelector('.quick-empty').textContent.includes('Prikaži vse'));
  assert.equal(w.toggleSurfacePin('missing'),false);
});
test('Pomodoro pauses, resumes across reload and never awards habit progress',t=>{
  const w=boot(t,{habits:[habit()]});
  assert.equal(w.document.getElementById('pomoClock').textContent,'25:00');
  w.pomodoroAction('toggle');assert.equal(stored(w).pomodoro.status,'running');
  w.eval('state.pomodoro.deadline=Date.now()+60000');w.pomodoroAction('toggle');
  assert.equal(stored(w).pomodoro.status,'paused');assert.ok(stored(w).pomodoro.remainingMs<=60000);
  const next=boot(t,stored(w));assert.equal(next.document.getElementById('pomoToggle').textContent,'Nadaljuj');
  next.pomodoroAction('toggle');const running=boot(t,stored(next));assert.equal(running.eval('state.pomodoro.status'),'running');
  running.eval('state.pomodoro.deadline=Date.now()-1;tickTimers()');
  assert.equal(stored(running).pomodoro.status,'complete');assert.equal(running.document.getElementById('pomoClock').textContent,'0:00');
  assert.equal(running.eval('isDone("walk",todayStr())'),false);
  assert.equal(running.pomodoroAction('toggle'),false);running.tickTimers();assert.equal(stored(running).pomodoro.phase,'work');
});
test('Pomodoro requires explicit starts for breaks and subsequent work, and reset can be cancelled',t=>{
  const w=boot(t);change(w,'pomoPreset','50');assert.equal(w.document.getElementById('pomoClock').textContent,'50:00');
  assert.equal(w.pomodoroAction('next'),false);w.pomodoroAction('toggle');
  w.eval('state.pomodoro.deadline=Date.now()-1;tickPomodoro()');
  w.document.getElementById('pomoNext').click();assert.equal(w.document.activeElement.id,'pomoToggle');
  assert.equal(stored(w).pomodoro.status,'idle');assert.equal(w.document.getElementById('pomoClock').textContent,'10:00');
  w.pomodoroAction('toggle');w.confirm=()=>false;w.document.getElementById('pomoReset').click();assert.equal(stored(w).pomodoro.status,'running');
  w.eval('state.pomodoro.deadline=Date.now()-1;tickPomodoro()');w.pomodoroAction('next');assert.equal(stored(w).pomodoro.phase,'work');
  w.pomodoroAction('toggle');w.confirm=()=>true;w.document.getElementById('pomoReset').click();
  assert.equal(stored(w).pomodoro.status,'idle');assert.equal(stored(w).pomodoro.deadline,0);
});
test('expired Pomodoro reconciles on boot without auto-starting a break',t=>{
  const w=boot(t,{pomodoro:{workMinutes:25,phase:'work',status:'running',remainingMs:1500000,deadline:Date.now()-3600000}});
  assert.equal(stored(w).pomodoro.status,'complete');assert.equal(stored(w).pomodoro.phase,'work');
  assert.equal(w.document.getElementById('pomoNext').hidden,false);
});
test('Pomodoro input normalization and portable backups bound runtime state',t=>{
  const w=boot(t);
  const invalid=w.normalizePomodoro({workMinutes:999,phase:'unknown',status:'running',remainingMs:Infinity,deadline:Infinity});
  assert.equal(invalid.workMinutes,25);assert.equal(invalid.phase,'work');assert.equal(invalid.status,'paused');assert.equal(invalid.remainingMs,1500000);
  w.pomodoroAction('toggle');const backup=w.portablePomodoro();assert.equal(backup.status,'paused');assert.equal(backup.deadline,0);assert.ok(backup.remainingMs>0);
  const merged=w.eval('mergeBackupData(state,normalizeState({pomodoro:{workMinutes:50}}))');assert.equal(merged.pomodoro.status,'running');assert.equal(merged.pomodoro.workMinutes,25);
});
test('onboarding distinguishes first visit from archive and restores editor focus',t=>{
  const w=boot(t);assert.ok(w.document.body.classList.contains('first-visit'));
  w.document.getElementById('onboardingAdd').focus();w.document.getElementById('onboardingAdd').click();
  w.document.getElementById('cancelBtn').click();assert.equal(w.document.activeElement.id,'onboardingAdd');
  w.document.getElementById('onboardingAdd').click();w.document.getElementById('fName').value='Prva navada';w.document.getElementById('saveBtn').click();
  assert.equal(w.document.body.classList.contains('first-visit'),false);assert.equal(w.document.activeElement.id,'addBtn');
  const archived=boot(t,{habits:[habit({archived:true})]});
  assert.equal(archived.document.body.classList.contains('first-visit'),false);
  assert.ok(archived.document.body.classList.contains('no-active-habits'));
  assert.ok(archived.document.getElementById('emptyStateTitle').textContent.includes('arhivu'));
  archived.document.querySelector('[data-restore-habit]').click();assert.equal(archived.document.body.classList.contains('no-active-habits'),false);
});
test('update prompt can be deferred and cancelled without changing stored data',t=>{
  const w=boot(t,{habits:[habit()]});const worker={};
  w.offerAppUpdate(worker);assert.equal(w.document.getElementById('updateNotice').classList.contains('hidden'),false);
  w.confirm=()=>false;w.document.getElementById('applyUpdate').click();assert.equal(w.eval('updateReloadRequested'),false);
  w.document.getElementById('dismissUpdate').click();assert.equal(w.document.activeElement.id,'installBtn');
  w.offerAppUpdate(worker);assert.equal(w.document.getElementById('updateNotice').classList.contains('hidden'),true);
  w.offerAppUpdate({});assert.equal(w.document.getElementById('updateNotice').classList.contains('hidden'),false);
  assert.equal(w.eval('state.habits.length'),1);
});
test('Android bundled bridge exports with its injected plugin without core registerPlugin',async t=>{
  let received;
  const w=boot(t,null,w=>{w.Capacitor={isNativePlatform:()=>true,getPlatform:()=>"android",isPluginAvailable:()=>true,Plugins:{HabitFiles:{saveDocument:async input=>{received=input;return {cancelled:true};}}}};});
  assert.equal(await w.exportDocument(new w.Blob(['{}'],{type:'application/json'}),'backup.json'),false);
  assert.equal(received.filename,'backup.json');assert.equal(received.base64,'e30=');
});
