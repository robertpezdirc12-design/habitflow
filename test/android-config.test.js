const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('native host packages local assets without a remote server or mixed content',()=>{
  const config=JSON.parse(read('capacitor.config.json'));
  assert.equal(config.webDir,'dist');assert.equal(config.server,undefined);
  assert.equal(config.android.allowMixedContent,false);assert.equal(config.android.webContentsDebuggingEnabled,false);
  assert.equal(config.appId,'app.habitflow.mobile');
});
test('Android manifest requests no broad storage permission and disables automatic backup',()=>{
  const doc=new JSDOM(read('android/app/src/main/AndroidManifest.xml'),{contentType:'application/xml'}).window.document;
  assert.equal(doc.querySelector('parsererror'),null);
  const app=doc.querySelector('application');assert.equal(app.getAttribute('android:allowBackup'),'false');assert.equal(app.getAttribute('android:usesCleartextTraffic'),'false');
  assert.deepEqual([...doc.querySelectorAll('uses-permission')].map(e=>e.getAttribute('android:name')),['android.permission.INTERNET']);
});
test('native export plugin is registered and uses the system document picker',()=>{
  assert.match(read('android/app/src/main/java/app/habitflow/mobile/MainActivity.java'),/registerPlugin\(HabitFilesPlugin.class\)/);
  const plugin=read('android/app/src/main/java/app/habitflow/mobile/HabitFilesPlugin.java');
  assert.match(plugin,/Intent.ACTION_CREATE_DOCUMENT/);assert.match(plugin,/@ActivityCallback/);assert.match(read('android/app/src/main/java/app/habitflow/mobile/ExportRules.java'),/MAX_BYTES = 10 \* 1024 \* 1024/);
  assert.match(read('android/.gitignore'),/^\*\.jks$/m);assert.match(read('android/.gitignore'),/^keystore.properties$/m);
});
test('native dependency versions match and the build still uses the canonical web source',()=>{
  const pkg=JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies['@capacitor/core'],pkg.dependencies['@capacitor/android']);
  assert.equal(pkg.dependencies['@capacitor/core'],pkg.devDependencies['@capacitor/cli']);
  assert.match(pkg.scripts['android:sync'],/npm run build && cap sync android/);
  assert.match(read('build.js'),/copyFileSync\(path.join\(__dirname, 'index.html'\)/);
});
