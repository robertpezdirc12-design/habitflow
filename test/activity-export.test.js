const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('function buildActivityCsv(');
const end = html.indexOf('\ndocument.getElementById("csvExportBtn")', start);
assert.notEqual(start, -1, 'CSV export builder is present');
assert.notEqual(end, -1, 'CSV export builder has an end marker');
const context = {
  validDateString: value => /^\d{4}-\d{2}-\d{2}$/.test(value),
  categoryLabel: id => id === 'health' ? 'Zdravje' : '',
  scheduleLabel: habit => habit.target === 'daily' ? 'Vsak dan' : '3× na teden'
};
runInNewContext(html.slice(start, end), context);

test('CSV export escapes fields, includes notes and partial quantity progress', () => {
  const csv = context.buildActivityCsv({
    habits: [{
      id: 'read', name: 'Branje; "počasi"', category: 'health', target: 'daily',
      metricTarget: 5, metricUnit: 'strani', archived: true, archivedAt: '2026-12-20'
    }],
    logs: { read: { '2026-12-17': 2, '2026-12-18': 5 } },
    notes: { read: { '2026-12-17': 'Prebral; "pet"' } },
    skips: { read: { '2026-12-19': true } }
  });

  assert.ok(csv.startsWith('\uFEFF"Datum";"Navada";"Kategorija"'));
  assert.ok(csv.includes('"Branje; ""počasi"""'));
  assert.ok(csv.includes('"2026-12-17";"Branje; ""počasi""";"Zdravje";"Delno opravljeno";"2";"strani";"Vsak dan";"Prebral; ""pet""";"Da (2026-12-20)"'));
  assert.ok(csv.includes('"2026-12-18";"Branje; ""počasi""";"Zdravje";"Opravljeno";"5"'));
  assert.ok(csv.includes('"2026-12-19";"Branje; ""počasi""";"Zdravje";"Preskočeno"'));
  assert.ok(csv.endsWith('\r\n'));
});

test('CSV export emits just a valid header when there are no habits', () => {
  assert.equal(context.buildActivityCsv({ habits: [] }), '\uFEFF"Datum";"Navada";"Kategorija";"Status";"Količina";"Enota";"Urnik";"Opomba";"Arhivirana"\r\n');
});
