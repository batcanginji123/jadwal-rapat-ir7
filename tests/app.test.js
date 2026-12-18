const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '..', 'app.js');
const source = fs.readFileSync(sourcePath, 'utf8').replace(/\ninit\(\);\s*$/, '\n');
const context = {
  localStorage: { getItem: () => null, setItem: () => {} },
  document: { getElementById: () => ({}) },
  window: { location: { search: '' } },
  URLSearchParams,
  console,
};
vm.runInNewContext(source, context);

test('normalizes Indonesian dates and rejects impossible dates', () => {
  assert.equal(context.normalizeDateString('02/03/2026'), '2026-03-02');
  assert.equal(context.normalizeDateString('03/14/2026'), '2026-03-14');
  assert.equal(context.normalizeDateString('2026-02-31'), null);
});

test('normalizes combined s/d time ranges and skips invalid times', () => {
  const record = context.normalizeRecord({
    'Ruang Rapat': 'RISK ROOM',
    'Tanggal Rapat': '18/12/2026',
    Waktu: '08:00 s/d 09:30',
    Kegiatan: 'Rapat koordinasi',
    Unit: 'IR 7',
  });
  assert.equal(record.startTime, '08:00');
  assert.equal(record.endTime, '09:30');
  assert.equal(record.date, '2026-12-18');
  assert.equal(context.normalizeTimeString('25:00'), '');
});

test('parses BOM-prefixed CSV with quoted delimiters and line breaks', () => {
  const records = context.parseCsvToObjects('\uFEFFAgenda,Unit\r\n"Rapat, evaluasi","IR 7\nTim A"\r\n');
  assert.equal(records.length, 1);
  assert.equal(records[0].Agenda, 'Rapat, evaluasi');
  assert.equal(records[0].Unit, 'IR 7\nTim A');
});
