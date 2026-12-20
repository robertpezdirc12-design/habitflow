const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
function section(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.notEqual(from, -1, `Missing source section: ${start}`);
  assert.notEqual(to, -1, `Missing end marker: ${end}`);
  return html.slice(from, to);
}

const sandbox = {
  MAX_METRIC: 1e9,
  ICONS: ['💧', '📚'],
  COLORS: ['#6c8cff', '#3ddc84'],
  HABIT_CATEGORIES: [{ id: 'health', label: 'Zdravje' }],
  Date
};
runInNewContext([
  section('function validClockTime(', '\nconst QUOTES'),
  section('function validDateString(', '\nfunction addDays('),
  section('function normalizePomodoro(', '\nfunction pomodoroRemaining('),
  section('function normalizeState(', '\nfunction showToast('),
  section('function isActiveOn(', '\nconst WEEKDAY_NAMES'),
  section('function mergeBackupData(', '\nfunction finishImport(')
].join('\n'), sandbox);

function makeBackup(habits, logs = {}, notes = {}, skips = {}, reflections = {}) {
  return { habits, logs, notes, skips, reflections, theme: 'dark', reminderEnabled: false, reminderTime: '19:00' };
}
function habit(id, extra = {}) {
  return { id, name: `Navada ${id}`, icon: '💧', color: '#6c8cff', ...extra };
}

test('normalizes archive dates and preserves archived habit history', () => {
  const state = sandbox.normalizeState(makeBackup([
    habit('archived', { archived: true, archivedAt: '2026-12-15' }),
    habit('bad-date', { archived: true, archivedAt: '2026-02-31' })
  ], { archived: { '2026-12-14': true, '2026-12-15': true } }));

  assert.equal(state.habits[0].archivedAt, '2026-12-15');
  assert.equal(state.habits[1].archivedAt, '');
  assert.equal(state.logs.archived['2026-12-14'], true);
  assert.equal(state.logs.archived['2026-12-15'], true);
});

test('archive boundary keeps prior history visible and hides the archive date onward', () => {
  const archived = { archived: true, archivedAt: '2026-12-15' };
  assert.equal(sandbox.isActiveOn(archived, '2026-12-14'), true);
  assert.equal(sandbox.isActiveOn(archived, '2026-12-15'), false);
  assert.equal(sandbox.isActiveOn(archived, '2026-12-16'), false);
  assert.equal(sandbox.isActiveOn({ archived: false, archivedAt: '' }, '2026-12-16'), true);
});

test('backup merge imports archived habits and their history without replacing local records', () => {
  const local = sandbox.normalizeState(makeBackup([
    habit('existing', { category: 'health' })
  ], { existing: { '2026-12-17': true } }, { existing: { '2026-12-17': 'Lokalna opomba' } }));
  const incoming = sandbox.normalizeState(makeBackup([
    habit('existing', { archived: true, archivedAt: '2026-12-18' }),
    habit('imported', { archived: true, archivedAt: '2026-12-16' })
  ], {
    existing: { '2026-12-17': false, '2026-12-18': true },
    imported: { '2026-12-15': true }
  }, {
    existing: { '2026-12-17': 'Uvožena opomba', '2026-12-18': 'Nova opomba' },
    imported: { '2026-12-15': 'Ohranjena zgodovina' }
  }));

  const merged = sandbox.mergeBackupData(local, incoming);
  assert.equal(merged.habits.length, 2);
  assert.equal(merged.habits.find(item => item.id === 'existing').archived, false);
  assert.equal(merged.habits.find(item => item.id === 'imported').archived, true);
  assert.equal(merged.logs.existing['2026-12-17'], true);
  assert.equal(merged.logs.existing['2026-12-18'], true);
  assert.equal(merged.notes.existing['2026-12-17'], 'Lokalna opomba');
  assert.equal(merged.notes.existing['2026-12-18'], 'Nova opomba');
  assert.equal(merged.logs.imported['2026-12-15'], true);
  assert.equal(merged.notes.imported['2026-12-15'], 'Ohranjena zgodovina');
});
