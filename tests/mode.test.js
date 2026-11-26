import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { supportsGpuSwitch } from '../hardware.js';
import { InvalidModeFile, modePath, modes, readMode, writeMode } from '../mode-store.js';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-gpu-switch-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('handoff path uses the same DSH_HOME fallback as the launcher', () => {
  const suffix = 'plugin-data/dsh-intel-mac-gpu-switch/mode';
  assert.equal(modePath({ DSH_HOME: '/override', HOME: '/example' }), `/override/${suffix}`);
  assert.equal(modePath({ DSH_HOME: '', HOME: '/example' }), `/example/.dsh/${suffix}`);
});

test('missing is Automatic; saves one line exactly; optional LF is accepted on read', async (t) => {
  const root = await fixture(t);
  const path = modePath({ DSH_HOME: root });
  assert.equal(await readMode(path), 'automatic');
  for (const mode of modes) {
    assert.equal(await writeMode(path, mode), mode);
    assert.equal(await readFile(path, 'utf8'), `${mode}\n`);
    assert.equal(await readMode(path), mode);
    await writeFile(path, mode);
    assert.equal(await readMode(path), mode);
  }
  await assert.rejects(writeMode(path, 'invalid'), TypeError);
  assert.equal(await readMode(path), 'discrete');
  assert.deepEqual(await readdir(dirname(path)), ['mode']);
});

test('malformed handoffs fail closed and can be replaced by an explicit save', async (t) => {
  const root = await fixture(t);
  const path = join(root, 'mode');
  for (const text of ['', 'automatic\n\n', '\nintegrated', 'discrete\r\n', 'discrete\0', 'Discrete', 'x'.repeat(1000)]) {
    await writeFile(path, text);
    await assert.rejects(readMode(path), InvalidModeFile);
    assert.equal(await readFile(path, 'utf8'), text);
  }
  await assert.rejects(readMode(root), InvalidModeFile);
  await symlink(join(root, 'absent'), join(root, 'broken'));
  await assert.rejects(readMode(join(root, 'broken')), InvalidModeFile);
  await writeMode(path, 'integrated');
  assert.equal(await readMode(path), 'integrated');
});

test('gates on native Intel and read-only gpuswitch detection', async () => {
  const calls = [];
  const command = async (bin, args) => {
    calls.push([bin, ...args]);
    if (args[1] === 'sysctl.proc_translated') {
      throw Object.assign(new Error('missing optional key'), { code: 1, stderr: 'sysctl: unknown oid' });
    }
    return { stdout: bin.endsWith('sysctl') ? '0\n' : 'Battery Power:\n gpuswitch 2\n' };
  };
  const intel = { platform: 'darwin', arch: 'x64' };
  assert.equal(await supportsGpuSwitch({ platform: 'darwin', arch: 'arm64', command }), false);
  assert.equal(await supportsGpuSwitch({ platform: 'linux', arch: 'x64', command }), false);
  assert.deepEqual(calls, []);
  assert.equal(await supportsGpuSwitch({ ...intel, command }), true);
  assert.deepEqual(calls, [
    ['/usr/sbin/sysctl', '-n', 'hw.optional.arm64'],
    ['/usr/sbin/sysctl', '-n', 'sysctl.proc_translated'],
    ['/usr/bin/pmset', '-g', 'custom'],
  ]);
  assert.equal(await supportsGpuSwitch({ ...intel, command: async () => ({ stdout: '1' }) }), false);
  assert.equal(await supportsGpuSwitch({ ...intel, command: async (bin) => ({ stdout: bin.endsWith('sysctl') ? '0' : 'no_gpuswitch 2' }) }), false);
  assert.equal(await supportsGpuSwitch({ ...intel, command: async () => { throw new Error('timeout'); } }), false);
});
