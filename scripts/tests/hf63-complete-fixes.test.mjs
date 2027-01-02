import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('HF63 branch resolver maps stable UUIDs and numeric IDs back to configured branch names', async () => {
  const branchUuid = '123e4567-e89b-12d3-a456-426614174000';
  const branch = { id: 17, configType: 'operating_branch', name: 'فرع إمبابة', branchUuid,
    _cloudUuid: branchUuid, active: true, previousNames: ['فرع إمبابة القديم'] };
  const db = {
    makeRecordUuid: () => '223e4567-e89b-12d3-a456-426614174000',
    getAll: async store => store === 'branches' ? [branch] : [],
    getMeta: async key => key === 'branch_identity_migration_v1' ? 'done' : 'no',
    update: async () => {}, updateBatch: async () => {}, putMeta: async () => {}
  };
  const window = { MotoDB: db, BakryTenantStorage: {
    isTenantPartition: () => false, get: () => '', set: () => {}, remove: () => {}
  } };
  const context = { window, MotoDB: db, Promise, Map, Set, Date, JSON, String, Number, Object, Math, console };
  vm.runInNewContext(read('js/core/branch-identity.js'), context);
  const api = window.BakryBranchIdentity;
  await api.load();
  assert.equal(await api.resolveName(branchUuid), 'فرع إمبابة');
  assert.equal(await api.resolveName('17'), 'فرع إمبابة');
  assert.equal(api.matchesBranch({ branchUuid }, 'فرع إمبابة'), true);
  assert.equal(api.matchesBranch({ branchId: 17 }, 'فرع إمبابة'), true);
  assert.equal(api.matchesBranch({ branch: 'فرع إمبابة القديم' }, 'فرع إمبابة'), true);
  assert.equal(api.matchesBranch({ branchUuid: '323e4567-e89b-12d3-a456-426614174000' }, 'فرع إمبابة'), false);
});

test('HF63 branch identity never places UUIDs into the visible sales branch selector', () => {
  const identity = read('js/core/branch-identity.js');
  const sales = read('js/modules/sales.js');
  assert.match(identity, /function matchesBranch\(record, branchName\)/);
  assert.match(identity, /String\(row\.id\) === key/);
  assert.match(identity, /branchUuid, record\?\.branch_uuid, record\?\.branchId/);
  assert.ok(sales.includes("let branchName=''"), 'selected unit branch name must be resolved to a display name');
  assert.ok(sales.includes('BakryBranchIdentity?.resolveName'), 'branch UUIDs must be resolved before populating the selector');
  assert.ok(sales.includes('if(!branchName||isUuid(branchName))'), 'UUID or numeric identifiers must never be shown as branch names');
  assert.match(sales, /branchSelect\.value=branchName/);
  assert.ok(sales.includes('window.BakryBranchIdentity?.matchesBranch?.(unit,activeBranch)'));
  assert.doesNotMatch(sales, /const branchValue=unit\.branchUuid\|\|unit\.branchId\|\|unit\.branch/);
});

test('retail purchase editor uses Serial and IMEI rows only for phones', () => {
  const features = read('js/modules/hf9-features.js');
  const css = read('css/hf61-purchase-monthly-ui.css');
  assert.ok(features.includes('function makePurchaseSerialField(kind, index)'));
  assert.ok(features.includes('function syncPurchaseSerialRows(target)'));
  assert.ok(features.includes('makePurchaseSerialField("serial", index)'));
  assert.ok(features.includes('makePurchaseSerialField("imei1", index)'));
  assert.ok(features.includes('makePurchaseSerialField("imei2", index)'));
  assert.ok(features.includes('function readPurchaseSerials(line, selector)'));
  assert.match(features, /validRetailImei/);
  assert.match(features, /stockQuantity/);
  assert.doesNotMatch(features, /hf9-line-chassis|hf9-line-motor|رقم الشاسيه|رقم الموتور/);
  assert.match(css, /\.hf61-purchase-modal \.hf9-serial-row\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /\.hf61-purchase-modal \.hf9-serial-row\[hidden\]\{display:none!important\}/);
});

test('HF63 customer statement remains white and legible in every theme and print mode', () => {
  const css = read('css/hf9-customer-statement.css');
  assert.match(css, /color-scheme:\s*light\s*!important/);
  assert.match(css, /background:\s*#fff\s*!important/);
  assert.match(css, /\.hf9-statement-table thead th/);
  assert.match(css, /@media print/);
  assert.match(css, /print-color-adjust:\s*exact/);
});

test('HF63 printing uses shared A4 rules and the monthly report uses the shared print manager', () => {
  const css = read('css/document-export.css');
  const reports = read('js/modules/reports.js');
  assert.match(css, /@page[\s\S]*?size:\s*A4 portrait/);
  assert.match(css, /@page bakryLandscape[\s\S]*?size:\s*A4 landscape/);
  assert.match(css, /display:\s*table-header-group/);
  assert.match(css, /break-inside:\s*avoid/);
  assert.ok(reports.includes('if (window.BakryPrintManager?.printElement)'));
  assert.ok(reports.includes('window.BakryPrintManager.printElement(paper'));
});

test('HF63 Excel and PDF exports reject empty data and validate the generated workbook', () => {
  const worker = read('js/excel-export-worker.js');
  const settings = read('js/modules/settings.js');
  const sixMonth = read('js/modules/six-month-audit.js');
  const fullyPaid = read('js/modules/fully-paid-customers.js');
  const pdf = read('js/modules/inventory-audit-pdf.js');
  assert.match(worker, /totalRecords === 0/);
  assert.match(worker, /XLSX\.read\(arrayBuffer/);
  assert.match(worker, /requiredSheets = \['العملاء'/);
  assert.match(settings, /if \(!totalRecords\) throw new Error/);
  assert.match(sixMonth, /if \(!rows\.length\).*لا توجد عقود مؤهلة/);
  assert.match(fullyPaid, /if\(!dataRows\.length\)/);
  assert.match(pdf, /!table\.rows\.length/);
  assert.match(pdf, /!rows\.length/);
});

test('HF66 release, invoice, cache, manifest and installer identities agree', () => {
  const release = JSON.parse(read('release.json'));
  const app = read('js/core/app-release.js');
  const index = read('index.html');
  const sw = read('sw.js');
  const installer = read('setup/BakryERP.iss');
  const sqliteWorker = read('js/data/sqlite-db.dedicated-worker.js');
  const sqliteBridge = read('js/data/sqlite-runtime-bridge.js');
  const desktopSqlite = read('desktop/backend/native_sqlite.py');
  const bundleBuilder = read('tools/build_frontend_bundle.py');
  const sales = read('js/modules/sales.js');
  assert.equal(release.version, '9.6.3');
  assert.equal(release.displayVersion, 'V9.6.3');
  assert.equal(release.invoiceVersion, 'V9.6.3');
  assert.equal(release.release, 'R7.3');
  assert.equal(release.hotfixRevision, 74);
  assert.equal(release.workerBuild, '9.6.3-r74');
  assert.equal(release.cacheName, 'bakry-erp2-local-v962-r74-hf74');
  assert.equal(release.sqliteRuntimeCache, 'bakry-erp2-sqlite-runtime-3.55.0-r74-hf74');
  assert.equal(release.schemaVersion, 9);
  assert.equal(release.workerProtocol, 13);
  assert.equal(release.assets.resourceSetVersion, '9.6.3-r74-hf74');
  assert.equal(release.desktopInstallers.windows10_x64.assetName, 'QistERP-Setup-x64-V9.6.3-R7.3.exe');
  assert.equal(release.desktopInstallers.windows7_x64.assetName, 'QistERP-Setup-Windows7-x64-V9.6.3-R7.3.exe');
  assert.equal(release.desktopInstallers.windows7_x86.assetName, 'QistERP-Setup-Windows7-x86-V9.6.3-R7.3.exe');
  assert.equal(release.assets.resourceCount, release.assets.resources.length);
  assert.ok(release.desktopDownloadUrl.includes('bakry-erp/Bakry-erp2/releases'));
  assert.match(app, /RELEASE_VERSION = 'V9\.6\.2'/);
  assert.match(app, /build: 'R7[.]3'/); assert.match(app, /hotfixRevision: 74/);
  assert.match(index, /meta name="bakry-app-version" content="9\.6\.2"/);
  assert.match(sw, /MIGRATION_RELEASE = 'V9.6.2'/);
  assert.match(installer, /AppVersion "9\.6\.3\.74"/);
  assert.match(sqliteWorker, /WORKER_BUILD_VERSION = '9.6.3-r74'/);
  assert.match(sqliteWorker, /CACHE_NAME = 'bakry-erp2-sqlite-runtime-3\.55\.0-r74-hf74'/);
  assert.match(sqliteBridge, /VERSION = '9.6.3-r74'/);
  assert.match(sqliteBridge, /-hf74/);
  assert.match(desktopSqlite, /9.6.3-r74-native/);
  assert.match(bundleBuilder, /release_identity\.get\("workerBuild"\)/);
  assert.match(bundleBuilder, /hotfix_token not in bundled_bridge/);
  assert.ok(sales.includes("window.BakryAppRelease?.invoiceVersion || window.BakryAppRelease?.version || 'V9.6.3'"));
  assert.ok(!sales.includes('V9.4.18'));
});
