const fs = require('node:fs');
const path = require('node:path');
const outputDir = path.join(__dirname, 'dist');
fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outputDir, 'icons'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(outputDir, 'index.html'));
for (const file of ['manifest.webmanifest', 'sw.js']) fs.copyFileSync(path.join(__dirname, file), path.join(outputDir, file));
for (const file of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) fs.copyFileSync(path.join(__dirname, 'icons', file), path.join(outputDir, 'icons', file));
console.log('HabitFlow PWA build ready.');
