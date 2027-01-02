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


test('new mobile model and first handset are committed atomically from one form',()=>{
  const profile=read('js/core/business-profile.js'),products=read('js/modules/products.js');
  assert.match(profile,/qisterp-new-mobile-unit/);
  assert.match(profile,/prod-unit-serial/);
  assert.match(profile,/prod-unit-imei1/);
  assert.match(profile,/prod-unit-imei2/);
  assert.doesNotMatch(profile,/qisterp-mobile-specifications|مواصفات الهاتف/);
  assert.match(products,/commitBusinessBundle\(writes/);
  assert.match(products,/Serial أو IMEI مسجل بالفعل/);
  assert.match(products,/condition:read\('prod-unit-condition'\)\|\|'new'/);
});

test('phone condition is preserved in linked edits and new/used purchase flow',()=>{
  const consistency=read('js/data/global-data-consistency.js'),products=read('js/modules/products.js'),purchase=read('js/modules/hf9-features.js');
  assert.match(consistency,/units: new Set\([^\n]*'condition'/);
  assert.match(products,/condition:String\(document\.getElementById\('unit-condition'\)\?\.value\|\|'new'\)/);
  assert.match(purchase,/condition:value\.condition/);
  assert.match(purchase,/value\.condition==="used"\?"مستعملة":"جديدة"/);
});


test('purchase category unlocks maker and product cascades; mobile condition is explicit',()=>{
 const purchase=read('js/modules/hf9-features.js');
 assert.match(purchase,/maker\.disabled=!category/);
 assert.match(purchase,/productSelect\.disabled=true/);
 assert.match(purchase,/hf9-line-condition/);
 assert.match(purchase,/value\.condition/);
});

test('stock alerts include quantity-managed categories and avoid nested product-unit scans',()=>{
 const dashboard=read('js/modules/dashboard.js');
 assert.match(dashboard,/availableByProduct = new Map\(\)/);
 assert.match(dashboard,/product\.stockQuantity/);
 assert.match(dashboard,/App\.PageData\?\.getSnapshot/);
 assert.doesNotMatch(dashboard,/allProducts\.forEach\(p\s*=>\s*\{\s*const count = allUnits\.filter/);
});
