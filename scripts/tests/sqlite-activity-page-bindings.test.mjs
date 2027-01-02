import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

function bootActivity(selectedActivities) {
  const activities = Object.freeze([...selectedActivities]);
  const window = {
    BakryBusinessProfile: Object.freeze({
      activities,
      get isMotorcycle() { return activities.includes('motorcycles'); }
    }),
    App: {}
  };
  const context = vm.createContext({ window, console });
  const load = relative => vm.runInContext(read(relative), context, { filename: relative });

  load('js/data/sqlite-repository-contracts.js');
  load('js/data/sqlite-domain-schema-catalog.js');
  load('js/data/sqlite-module-registry.js');
  load('js/data/sqlite-business-module-catalog.js');

  window.BakrySQLiteRepositoryRuntime = Object.freeze({
    createRepository: id => Object.freeze({ id })
  });

  load('js/data/sqlite-page-repository-bindings.js');
  load('js/data/sqlite-extension-registration.js');
  return window;
}

function assertEveryPageUsesRegisteredModules(window, label) {
  const registry = window.BakrySQLiteModuleRegistry;
  const pages = window.BakrySQLitePageBindings.list();
  for (const page of pages) {
    for (const moduleId of page.moduleIds) {
      assert.equal(
        registry.has(moduleId),
        true,
        `${label}: page "${page.key}" references unregistered module "${moduleId}"`
      );
    }
  }
  return pages;
}

test('non-motorcycle activity profiles omit the optional traffic page and module', () => {
  const profiles = [
    ['mobiles'],
    ['accessories'],
    ['clothing'],
    ['home-goods'],
    ['general'],
    ['mobiles', 'accessories']
  ];
  for (const selected of profiles) {
    const label = selected.join('+');
    const window = bootActivity(selected);
    const pages = assertEveryPageUsesRegisteredModules(window, label);
    assert.equal(window.BakrySQLiteModuleRegistry.has('traffic'), false, `${label}: traffic module must be excluded`);
    assert.equal(pages.some(page => page.key === 'traffic'), false, `${label}: traffic page must be excluded`);
    assert.doesNotThrow(() => window.BakrySQLiteModuleRegistry.validateGraph(), label);
    assert.ok(window.BakrySQLiteFeatureRegistration, `${label}: extension SDK should initialize`);
    assert.ok(pages.length > 0, `${label}: core page bindings must remain available`);
  }
});

test('motorcycle-only and combined motorcycle profiles register the traffic module and page', () => {
  for (const selected of [['motorcycles'], ['mobiles', 'motorcycles']]) {
    const label = selected.join('+');
    const window = bootActivity(selected);
    const pages = assertEveryPageUsesRegisteredModules(window, label);
    assert.equal(window.BakrySQLiteModuleRegistry.has('traffic'), true, `${label}: traffic module must be registered`);
    assert.equal(pages.some(page => page.key === 'traffic'), true, `${label}: traffic page must be registered`);
    assert.doesNotThrow(() => window.BakrySQLiteModuleRegistry.validateGraph(), label);
    assert.ok(window.BakrySQLiteFeatureRegistration, `${label}: extension SDK should initialize`);
  }
});

test('SQLite Extension SDK reports the exact missing dependency instead of a generic cascade', () => {
  const window = {
    BakrySQLiteDomainSchemaCatalog: {},
    BakrySQLiteRepositoryContracts: {},
    BakrySQLiteModuleRegistry: {}
  };
  const context = vm.createContext({ window, console });
  assert.throws(
    () => vm.runInContext(read('js/data/sqlite-extension-registration.js'), context, {
      filename: 'js/data/sqlite-extension-registration.js'
    }),
    /Page Bindings/
  );
});
