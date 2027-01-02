import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const manifest = JSON.parse(read('release.json'));

const runtimeScripts = [
  'js/data/mobile-model-catalog.js',
  'js/core/business-profile.js',
  'js/data/moto-db-core.js',
  'js/data/moto-db-storage-adapter.js',
  'js/data/global-data-consistency.js',
  'js/data/moto-db-records.js',
  'js/data/sqlite-domain-schema-catalog.js',
  'js/data/sqlite-business-module-catalog.js',
  'js/data/sqlite-db.dedicated-worker.js',
  'js/data/sqlite-runtime-bridge.js',
  'js/data/sqlite-desktop-runtime-bridge.js',
  'js/core/app-data.js',
  'js/core/app-navigation.js',
  'js/modules/products.js',
  'js/modules/sales.js',
  'js/modules/cashier.js'
];

test('MotoDB boots the persisted activity profile database rather than a fixed legacy file', () => {
  const core = read('js/data/moto-db-core.js');
  assert.match(core, /dbName:\s*window\.BakryBusinessProfile\?\.databaseName\s*\|\|\s*window\.BAKRY_BOOT_DATABASE_NAME/);
  assert.doesNotMatch(core, /dbName:\s*window\.BAKRY_BOOT_DATABASE_NAME\s*\|\|/);
});

test('SQLite activity adapter accepts ERP2 production files and rejects the original namespace', () => {
  const adapter = read('js/data/moto-db-storage-adapter.js');
  assert.ok(adapter.includes('bakry_erp2_activity_[a-z0-9_-]{1,72}'));
  assert.ok(adapter.includes('bakry_erp2_activity_[a-z0-9_-]{1,72}'));
  assert.doesNotMatch(adapter, /bakry_erp_clean_local_v1|bakry_erp_activity_/);
  const consistency = read('js/data/global-data-consistency.js');
  assert.ok(consistency.includes('bakry_erp2_clean_local_v1|bakry_erp2_activity_'));
  assert.doesNotMatch(consistency, /MotoDB\\.dbName === ['"]bakry_erp_clean_local_v1/);
});

test('multi-activity runtime JavaScript files parse successfully', () => {
  for (const relative of runtimeScripts) {
    const source = read(relative);
    const isModule = /^\s*(?:import\s+(?:[\w*{]|['"])|export\s+)/m.test(source);
    if (isModule) {
      const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
        input: source,
        encoding: 'utf8'
      });
      assert.equal(result.status, 0, `ES module syntax error in ${relative}: ${result.stderr || result.stdout}`);
    } else {
      assert.doesNotThrow(
        () => new vm.Script(source, { filename: relative }),
        `JavaScript syntax error in ${relative}`
      );
    }
  }
});

test('SQLite storage engine parses as an ES module', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: read('js/data/sqlite-storage-engine.js'),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'SQLite storage engine module parse failed.');
});

test('OPFS remote writes schedule backups for the active business database', () => {
  const bridge = read('js/data/sqlite-runtime-bridge.js');
  assert.match(bridge, /const changedDatabaseName = String\(message\.payload\?\.databaseName \|\| operationalDatabaseName/);
  assert.match(bridge, /scheduleAutomatic\?\.\(\{ databaseName: changedDatabaseName/);
  assert.doesNotMatch(bridge, /scheduleAutomatic\?\.\(\{ databaseName: ['"]bakry_erp2_clean_local_v1\.sqlite['"]/);
});

test('entry point loads activity profile and cashier modules in dependency order', () => {
  const html = read('index.html');
  const catalog = html.indexOf('js/data/mobile-model-catalog.js');
  const profile = html.indexOf('js/core/business-profile.js');
  const database = html.indexOf('js/data/moto-db-core.js');
  const products = html.indexOf('js/modules/products.js');
  const sales = html.indexOf('js/modules/sales.js');
  const cashier = html.indexOf('js/modules/cashier.js');
  assert.ok(catalog >= 0 && catalog < profile, 'phone catalog must load before activity profile');
  assert.ok(profile < database, 'activity profile must set boot DB name before MotoDB initializes');
  assert.ok(database < products && products < sales && sales < cashier, 'cashier must load after product and sales modules');
  assert.ok(html.includes('css/business-profile-cashier.css'), 'activity and cashier styles must be loaded');
});

test('offline release manifest contains and hashes every new activity resource', () => {
  const required = [
    'css/business-profile-cashier.css',
    'database/sqlite/schema-v9.sql',
    'js/core/business-profile.js',
    'js/data/mobile-model-catalog.js',
    'js/modules/cashier.js'
  ];
  const resources = manifest.assets?.resources || [];
  assert.equal(manifest.assets.resourceCount, resources.length, 'resourceCount must equal the actual list length');
  for (const relative of required) {
    const entries = resources.filter(item => String(item.url).replace(/^\.\//, '').split('?')[0] === relative);
    assert.ok(entries.length > 0, `offline manifest is missing ${relative}`);
    const bytes = fs.readFileSync(path.join(root, relative));
    const canonical = Buffer.from(bytes.toString('utf8').replace(/\r\n?/g, '\n'), 'utf8');
    const digest = createHash('sha256').update(canonical).digest('hex');
    for (const entry of entries) assert.equal(entry.sha256, digest, `stale SHA-256 for ${relative}`);
  }
});

test('quantity cashier sales use a locked conditional stock deduction', () => {
  const records = read('js/data/moto-db-records.js');
  const cashier = read('js/modules/cashier.js');
  assert.match(records, /async commitQuantitySale\(/);
  assert.ok(records.includes('lockManager.request('));
  assert.match(records, /currentStock < units/);
  assert.match(records, /_commitBusinessBundleUnlocked\(/);
  assert.match(cashier, /MotoDB\.commitQuantitySale\(/);
  assert.match(cashier, /MotoDB\.commitBusinessBundle\(/, 'serialized devices keep their unit-based atomic sale path');
});

test('installment checkout supports quantity stock without creating a fake physical unit', () => {
  const sales = read('js/modules/sales.js');
  const records = read('js/data/moto-db-records.js');
  assert.match(sales, /ensureQuantitySaleControls/);
  assert.match(sales, /this\.setUnitMode\('quantity'\)/);
  assert.match(sales, /sale-stock-quantity/);
  assert.match(sales, /quantity > stock/);
  assert.match(sales, /unitId: isQuantitySale \? null : this\.selectedUnitId/);
  assert.match(sales, /productId: Number\(this\.selectedProductId\)/);
  assert.match(sales, /quantity: saleQuantity/);
  assert.match(sales, /MotoDB\.commitQuantitySale\(/);
  assert.match(records, /transaction = null, extraWrites = \[\]/);
  assert.match(records, /\.\.\.extraWrites/);
  assert.match(records, /currentStock < units/);
});

test('editing a quantity invoice preserves product and quantity without assigning a physical unit', () => {
  const sales = read('js/modules/sales.js');
  const openStart = sales.indexOf('openEditSaleModal: async function(saleId)');
  const saveStart = sales.indexOf('saveEditSale: async function(e)');
  assert.ok(openStart >= 0 && saveStart > openStart, 'invoice editing methods must be present');
  const openMethod = sales.slice(openStart, sales.indexOf('populateEditSaleUnits: function', openStart));
  const saveMethod = sales.slice(saveStart, sales.indexOf('\n        }\n    };', saveStart));
  assert.match(openMethod, /const quantityInvoice = !currentUnit && Number\(sale\.productId\) > 0 && Number\(sale\.quantity\) > 0/);
  assert.match(openMethod, /quantityInvoice \? Number\(sale\.productId\)/);
  assert.match(openMethod, /unitSelect\.disabled = true/);
  assert.match(saveMethod, /const quantityInvoice = sale\.unitId == null && Number\(sale\.productId\) > 0 && Number\(sale\.quantity\) > 0/);
  assert.match(saveMethod, /const newUnitId = quantityInvoice \? 0/);
  assert.match(saveMethod, /if \(!quantityInvoice && !unitToEdit\)/);
  assert.match(saveMethod, /if \(!quantityInvoice && isUnitChanged\)/);
  assert.match(saveMethod, /const saleUnitForDesc = quantityInvoice \? null/);
  assert.match(saveMethod, /sale\.quantity/);
});

test('quantity invoice return and full cancellation restore the exact stock quantity', () => {
  const records = read('js/data/moto-db-records.js');
  assert.match(records, /restockedQuantity = Number\(preparedSale\.quantity\)/);
  assert.match(records, /stockQuantity: stockBefore \+ restockedQuantity/);
  assert.match(records, /restockedProductId: preparedProduct\?\.id/);
  assert.match(records, /productBefore: preparedProduct \? product : null/);
});

test('activity profile switching requires verified external snapshot before closing', () => {
  const profile = read('js/core/business-profile.js');
  assert.match(profile, /createVerifiedSnapshot/);
  assert.match(profile, /mirror\?\.verified === true/);
  assert.match(profile, /mirror\?\.sha256[\s\S]*backup\.sha256/);
  assert.match(profile, /mirror\?\.bytes[\s\S]*backup\?\.bytes/);
  assert.match(profile, /closeDatabase\(oldDatabaseName\)/);
  assert.match(profile, /previousStoredProfile = localStorage\.getItem\(STORAGE_KEY\)/);
  assert.ok(
    profile.indexOf('localStorage.setItem(STORAGE_KEY, JSON.stringify(next))') < profile.indexOf('bridge.closeDatabase(oldDatabaseName)'),
    'save the next profile before closing the source database'
  );
  assert.match(profile, /localStorage\.removeItem\(STORAGE_KEY\)/);
  assert.match(profile, /تعذر إغلاق قاعدة النشاط السابق/);
  assert.match(profile, /showToast\(message, 'warning'\)/);
});

test('native and browser SQLite bind each activity file to an immutable profile', () => {
  const native = read('desktop/backend/native_sqlite.py');
  const worker = read('js/data/sqlite-db.dedicated-worker.js');
  assert.match(native, /ACTIVITY_DATABASE_NAME/);
  assert.match(native, /_ensure_business_profile_identity/);
  assert.match(native, /هوية قاعدة SQLite لا تطابق النشاط المختار/);
  assert.match(worker, /businessProfileIdentity\(databaseName\)/);
  assert.match(worker, /ensureBusinessProfileIdentity\(db, safeName\)/);
  assert.match(worker, /applyBusinessProfileSchema\(db, businessProfile\)/);
});
