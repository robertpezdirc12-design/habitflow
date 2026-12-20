import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

const results=[];
const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;
const java=process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',process.platform==='win32'?'java.exe':'java'):'java';
const probe=spawnSync(java,['-version'],{encoding:'utf8'});
const output=(probe.stderr||'')+(probe.stdout||'');
const major=Number(output.match(/version "(\d+)/)?.[1]);
results.push({check:'Java 21 or later',ok:probe.status===0&&major>=21,detail:probe.error?.code||output.split('\n')[0]||'Java not found'});
results.push({check:'Android SDK location',ok:!!sdk&&existsSync(sdk),detail:sdk||'Set ANDROID_HOME to your Android SDK directory'});
results.push({check:'Android SDK Platform 36',ok:!!sdk&&existsSync(join(sdk,'platforms','android-36','android.jar')),detail:'Install Android API 36 with Android Studio SDK Manager'});
results.push({check:'Android platform tools',ok:!!sdk&&existsSync(join(sdk,'platform-tools',process.platform==='win32'?'adb.exe':'adb')),detail:'Required for emulator/device installation'});
results.push({check:'Capacitor dependencies',ok:existsSync('node_modules/@capacitor/android/capacitor'),detail:'Run npm ci first'});
results.push({check:'Bundled web assets',ok:existsSync('android/app/src/main/assets/public/index.html'),detail:'Run npm run android:sync'});
for(const result of results)console.log(`${result.ok?'OK':'MISSING'} ${result.check}: ${result.detail}`);
console.log('\nThis checks prerequisites only. It does not compile the app, approve a release, or validate native behavior.');
if(results.some(result=>!result.ok))process.exitCode=1;
