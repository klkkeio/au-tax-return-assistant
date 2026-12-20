'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const cliPath = path.resolve(__dirname, '..', 'bin', 'cli.js');

test('CLI --help exits 0 and displays usage', () => {
  const res = spawnSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.match(res.stdout, /au-tax-return-assistant/);
  assert.match(res.stdout, /inventory/);
  assert.match(res.stdout, /wfh/);
  assert.match(res.stdout, /eml/);
  assert.match(res.stdout, /cgt/);
  assert.match(res.stdout, /phi/);
});

test('CLI cgt --json outputs valid ATO CGT JSON', () => {
  const res = spawnSync(
    process.execPath,
    [cliPath, 'cgt', '--prior-loss', '2000', '--current-gains', '500', '--current-losses', '800', '--json'],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.netCapitalGain_18A, 0);
  assert.equal(parsed.netCapitalLossCarriedForward_18V, 2300);
});

test('CLI phi --json outputs valid rebate difference', () => {
  const res = spawnSync(
    process.execPath,
    [cliPath, 'phi', '--premium', '2000', '--received', '492', '--rate', '0.164', '--json'],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.entitledRebate, 328);
  assert.equal(parsed.excessRebateClawback, 164);
});

test('CLI pii-check detects clean README.md with zero findings', () => {
  const readmePath = path.resolve(__dirname, '..', 'README.md');
  const res = spawnSync(process.execPath, [cliPath, 'pii-check', readmePath, '--json'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.filesScanned, 1);
  assert.equal(parsed.totalFindings, 0);
});
