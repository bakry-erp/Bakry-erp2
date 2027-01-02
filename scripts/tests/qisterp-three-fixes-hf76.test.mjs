import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

function normalizeDigits(value) {
  return String(value || '').replace(/[٠-٩۰-۹]/g, ch => {
    const code = ch.charCodeAt(0);
    return String(code >= 0x06f0 && code <= 0x06f9 ? code - 0x06f0 : code - 0x0660);
  }).replace(/[^0-9]/g, '').slice(0, 15);
}
function validImei(value) {
  if (!/^\d{15}$/.test(value)) return false;
  let sum = 0;
  for (let index = value.length - 1, parity = 0; index >= 0; index--, parity++) {
    let digit = Number(value[index]);
    if (parity % 2) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
  }
  return sum % 10 === 0;
}

test('QistERP HF76 branch picker refreshes after branch loading and keeps a valid selection', () => {
  const profile = read('js/core/business-profile.js');
  const settings = read('js/modules/settings.js');
  assert.doesNotThrow(() => new vm.Script(profile, { filename: 'js/core/business-profile.js' }));
  assert.doesNotThrow(() => new vm.Script(settings, { filename: 'js/modules/settings.js' }));
  assert.match(profile, /syncProductBranchDropdown\(preserveSelection = true\)/);
  assert.match(profile, /const selected = preserveSelection \? String\(branch\.value \|\| ''\) : ''/);
  assert.match(profile, /if \(selected && names\.includes\(selected\)\) branch\.value = selected/);
  assert.match(profile, /this\.syncProductBranchDropdown\(true\)/);
  assert.match(settings, /'prod-unit-branch':\s*false/);
  assert.match(settings, /BakryBusinessProfile\?\.syncProductBranchDropdown\?\.\(true\)/);
});

test('QistERP HF76 purchase and stock IMEI fields allow exactly 15 digits', () => {
  const profile = read('js/core/business-profile.js');
  const products = read('js/modules/products.js');
  const purchases = read('js/modules/hf9-features.js');
  for (const source of [profile, products, purchases]) {
    assert.doesNotThrow(() => new vm.Script(source));
  }
  assert.ok(profile.includes('id="prod-unit-imei1" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}"'));
  assert.ok(profile.includes('id="unit-imei1" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}"'));
  assert.match(profile, /imei1\.setAttribute\('pattern','\[0-9\]\{15\}'\)/);
  assert.match(purchases, /input\.maxLength = item\[3\]/);
  assert.match(purchases, /input\.minLength = 15/);
  assert.match(purchases, /input\.pattern = "\[0-9\]\{15\}"/);
  assert.match(purchases, /return sum % 10 === 0/);
  assert.ok(products.includes(".replace(/[^0-9]/g,'').slice(0,15)"));
  assert.match(products, /if\(!\/\^\\d\{15\}\$\/\.test\(value\)\)return false/);
});

test('QistERP HF76 IMEI digit normalization accepts Arabic digits without truncating below 15', () => {
  const sample = '490154203237518';
  const arabicSample = '٤٩٠١٥٤٢٠٣٢٣٧٥١٨';
  assert.equal(normalizeDigits(arabicSample), sample);
  assert.equal(normalizeDigits(sample).length, 15);
  assert.equal(normalizeDigits(sample.slice(0, 12)).length, 12);
  assert.equal(validImei(sample), true);
  assert.equal(validImei(sample.slice(0, 12)), false);
  assert.equal(normalizeDigits(sample + '9'), sample);
});

test('QistERP HF76 exposes Qist ERP in user-facing dialogs, updater and diagnostics', () => {
  const dialogs = read('js/ui/dialogs.js');
  const updater = read('js/platform/release-updater.js');
  const nativeBridge = read('js/platform/desktop-native-bridge.js');
  const policy = read('js/platform/local-runtime-policy.js');
  const login = read('js/login-diagnostics.js');
  const sync = read('js/sync/sync-diagnostics.js');
  const installments = read('js/modules/installments.js');
  assert.match(dialogs, /<strong id="bakry-dialog-title">Qist ERP<\/strong>/);
  assert.match(updater, /معلومات إصدار Qist ERP/);
  assert.match(updater, /تحديث Qist ERP/);
  assert.match(updater, /إغلاق Qist ERP وتشغيل برنامج التثبيت/);
  assert.match(updater, /مثبت Qist ERP والتحقق منه/);
  assert.match(nativeBridge, /راجع سجل Qist ERP المحلي/);
  assert.match(policy, /Qist ERP local-only mode blocked network request/);
  assert.match(login, /product: 'Qist ERP'/);
  assert.match(sync, /product: 'Qist ERP'/);
  assert.match(installments, /product:'Qist ERP'/);
  assert.match(installments, /QistERP_Installment_Audit_/);
});

test('QistERP HF76 central release and invoice versions stay aligned', () => {
  const html = read('index.html');
  const manifest = JSON.parse(read('release.json'));
  const appRelease = read('js/core/app-release.js');
  const sales = read('js/modules/sales.js');
  assert.equal(manifest.version, '9.6.5');
  assert.equal(manifest.displayVersion, 'V9.6.5');
  assert.equal(manifest.release, 'R7.5');
  assert.equal(manifest.hotfixRevision, 76);
  assert.equal(manifest.workerBuild, '9.6.5-r76');
  assert.equal(manifest.cacheName, 'bakry-erp2-local-v965-r76-hf76');
  assert.equal(manifest.sqliteRuntimeCache, 'bakry-erp2-sqlite-runtime-3.55.0-r76-hf76');
  assert.equal(manifest.invoiceVersion, 'V9.6.5');
  assert.equal(manifest.schemaVersion, 9);
  assert.match(html, /name="bakry-app-version" content="9\.6\.5"/);
  assert.match(appRelease, /RELEASE_VERSION = 'V9\.6\.5'/);
  assert.match(appRelease, /build: 'R7\.5'/);
  assert.match(appRelease, /hotfixRevision: 76/);
  assert.match(sales, /'V9\.6\.5'/);
});
