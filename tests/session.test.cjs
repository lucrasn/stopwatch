const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({Date, Error, Math});
vm.runInContext(fs.readFileSync('session.js', 'utf8'), context);
const Recorder = vm.runInContext('Recorder', context);
const start = '2026-12-03T09:00:00.000Z';

test('pausa desconta intervalo e finalização mantém IDs distintos', () => {
  const r = new Recorder();
  r.start(start, 1_000_000, 'session-1', 'import-1', 'Ler', 'Leitura', 'America/Fortaleza');
  r.pause('2026-12-03T09:10:00.000Z', 601_000_000);
  r.resume('2026-12-03T09:20:00.000Z', 1_201_000_000);
  const p = r.finish('2026-12-03T09:30:00.000Z', 1_801_000_000);
  assert.equal(p.duration_ms, 1_200_000);
  assert.equal(p.segments.length, 2);
  assert.equal(p.import_id, 'import-1');
  assert.equal(p.session_id, 'session-1');
});

test('reinício sem contar lacuna exige revisão e conserva checkpoint', () => {
  const r = new Recorder();
  r.start(start, 1_000_000, 'session-2', 'import-2');
  r.checkpoint('2026-12-03T09:10:00.000Z', 601_000_000);
  const restored = new Recorder(JSON.parse(JSON.stringify(r.state)));
  restored.recover('2026-12-03T12:00:00.000Z', 11_801_000_000, false);
  assert.equal(restored.state.status, 'needs_review');
  assert.equal(restored.duration(), 600_000);
  const p = restored.finish('2026-12-03T12:00:00.000Z', 11_801_000_000);
  assert.equal(p.duration_ms, 600_000);
});

test('bloqueio configurado para continuar só conta lacuna com relógios coerentes', () => {
  const r = new Recorder();
  r.start(start, 1_000_000, 'session-3', 'import-3');
  const resumed = new Recorder(JSON.parse(JSON.stringify(r.state)));
  resumed.recover('2026-12-03T10:00:00.000Z', 3_601_000_000, true);
  assert.equal(resumed.state.status, 'running');
  assert.equal(resumed.duration(), 3_600_000);
  const suspended = new Recorder(JSON.parse(JSON.stringify(r.state)));
  suspended.recover('2026-12-03T10:00:00.000Z', 601_000_000, true);
  assert.equal(suspended.state.status, 'needs_review');
  assert.equal(suspended.duration(), 0);
});

test('cancelamento limpa estado sem publicar', () => {
  const r = new Recorder();
  r.start(start, 1_000_000, 'session-4', 'import-4');
  r.cancel();
  assert.equal(r.state, null);
});
