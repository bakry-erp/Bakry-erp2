import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');

test('retail products module parses and contains no vehicle inventory paths', () => {
  const source = read('js/modules/products.js');
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'js/modules/products.js' }));
  assert.doesNotMatch(source, /motorcycle|chassis|رقم الشاسيه|رقم الموتور|\bunit\.motor\b|\bunit\.year\b|\bproduct\.cc\b/i);
});

test('product catalogue view shows category-neutral specs and handles quantity or serialized inventory', () => {
  const source = read('js/modules/products.js');
  assert.match(source, /renderModelsPage/);
  assert.match(source, /product\.specifications/);
  assert.match(source, /stockQuantity/);
  assert.match(source, /category\s*===\s*['"]mobiles['"]/);
  assert.match(source, /Serial Number|serialNumber/);
  assert.match(source, /IMEI/);
});

test('retail unit editor exposes serial and IMEI fields without chassis or motor inputs', () => {
  const source = read('js/modules/products.js');
  assert.match(source, /unit-serial-number/);
  assert.match(source, /unit-imei1/);
  assert.match(source, /unit-imei2/);
  assert.match(source, /validImei/);
  assert.doesNotMatch(source, /unit-chassis|unit-motor|unitObj\.chassis|unitObj\.motor/);
});

test('all four product families and editable specification schemas remain available offline', () => {
  const profile = read('js/core/business-profile.js');
  const catalog = read('js/data/retail-product-catalog.js');
  assert.match(profile, /RETAIL_ACTIVITY_IDS = Object\.freeze\(\['mobiles', 'accessories', 'homeware', 'airpods'\]\)/);
  assert.match(profile, /categoryFieldsSchema/);
  assert.doesNotMatch(profile, /retail-product-specifications|المواصفات الفنية/);
  assert.match(profile, /accessories:\[/);
  assert.match(profile, /homeware:\[/);
  assert.match(profile, /airpods:\[/);
  assert.match(profile, /qisterp-product-units-panel/);
  for (const category of ['mobiles','homeware','accessories','airpods']) assert.ok(profile.includes(category));
  assert.match(profile, /بيانات خاصة بالقسم/);
  assert.match(catalog, /listByManufacturer/);
  assert.match(catalog, /applyToForm/);
});

test('retired vehicle, traffic, cashier and outgoing-register files are absent from runtime delivery', () => {
  for (const path of [
    'js/modules/traffic.js','js/modules/cashier.js','js/modules/outgoing-register.js',
    'css/business-profile-cashier.css','css/outgoing-register.css','icons/bakry-motorcycles-logo-source.png'
  ]) assert.equal(fs.existsSync(new URL('../../' + path, import.meta.url)), false, 'retired file remains: ' + path);
  const html = read('index.html');
  assert.doesNotMatch(html, /traffic-page|outgoing-register-page|cashier-page|js\/modules\/(?:traffic|cashier|outgoing-register)\.js/);
});
