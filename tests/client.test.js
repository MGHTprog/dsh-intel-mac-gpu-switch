import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

function loadClient({ platform = 'darwin', desktop = true } = {}) {
  let moduleDefinition;
  runInNewContext(source, {
    window: {
      dshDesktop: desktop ? {} : undefined,
      __ModuleLoader__: { load(definition) { moduleDefinition = definition; } },
    },
    document: { documentElement: { dataset: { platform } } },
  });
  assert.equal(moduleDefinition.id, manifest.name);
  return moduleDefinition.factory((name) => {
    assert.equal(name, 'react');
    return {};
  });
}

test('desktop Client registers the GPU control in the root overlay with its locale', () => {
  const calls = [];
  const unregisterLocale = () => {};
  const unregisterOverlay = () => {};
  const client = loadClient();
  assert.deepEqual([...client.inject], ['slots', 'locale']);
  client.apply({
    effect(register) { assert.equal(register(), unregisterLocale); },
    locale: {
      register(namespace, copy) {
        calls.push('locale');
        assert.equal(namespace, 'intelMacGpuSwitch');
        assert.deepEqual(Object.keys(copy.en), Object.keys(copy.zh));
        assert.equal(copy.en.toggle, 'GPU');
        return unregisterLocale;
      },
    },
    slots: {
      inject(name, register) {
        calls.push('inject');
        assert.equal(name, 'shell.overlay');
        assert.equal(register(), unregisterOverlay);
      },
      register(options, component) {
        calls.push('register');
        assert.deepEqual({ ...options }, { name: 'shell.overlay', id: 'intelMacGpuSwitch', locale: 'intelMacGpuSwitch' });
        assert.equal(typeof component, 'function');
        return unregisterOverlay;
      },
    },
  });
  assert.deepEqual(calls, ['locale', 'inject', 'register']);
});

test('non-desktop or non-macOS Client does not register the GPU control', () => {
  loadClient({ desktop: false }).apply({});
  loadClient({ platform: 'win32' }).apply({});
});
