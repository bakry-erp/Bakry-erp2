import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

function bootActivity(isMotorcycle) {
  const window = {
    BakryBusinessProfile: Object.freeze({ isMotorcycle }),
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

function assertEveryPageUsesRegisteredModules(window) {
  const registry = window.BakrySQLiteModuleRegistry;
  const pages = window.BakrySQLitePageBindings.list();
  for (const page of pages) {
    for (const moduleId of page.moduleIds) {
      assert.equal(
        registry.has(moduleId),
        true,
        `page "${page.key}" references unregistered module "${moduleId}"`
      );
    }
  }
  return pages;
}

test('non-motorcycle activities do not register the optional traffic page or module', () => {
  for (const activity of ['mobiles', 'accessories', 'clothing', 'home-goods', 'general']) {
    const window = bootActivity(false);
    const pages = assertEveryPageUsesRegisteredModules(window);
    assert.equal(window.BakrySQLiteModuleRegistry.has('traffic'), false, `${activity}: traffic module must be excluded`);
    assert.equal(pages.some(page => page.key === 'traffic'), false, `${activity}: traffic page must be excluded`);
    assert.doesNotThrow(() => window.BakrySQLiteModuleRegistry.validateGraph());
    assert.ok(window.BakrySQLiteFeatureRegistration, `${activity}: extension SDK should initialize after page bindings`);
    assert.ok(pages.length > 0, `${activity}: core page bindings must remain available`);
  }
});

test('motorcycle activity registers the traffic module and page', () => {
  const window = bootActivity(true);
  const pages = assertEveryPageUsesRegisteredModules(window);
  assert.equal(window.BakrySQLiteModuleRegistry.has('traffic'), true);
  assert.equal(pages.some(page => page.key === 'traffic'), true);
  assert.doesNotThrow(() => window.BakrySQLiteModuleRegistry.validateGraph());
  assert.ok(window.BakrySQLiteFeatureRegistration);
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
    /Page Bindings/,
  );
});
