import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const products = read('js/modules/products.js');

test('products module parses after activity-aware inventory changes', () => {
  assert.doesNotThrow(() => new vm.Script(products, { filename: 'js/modules/products.js' }));
});

test('product detail card selects its schema from the product activity', () => {
  const start = products.indexOf('openModelCard: async function(id)');
  const end = products.indexOf('unitsCurrentPage: 1', start);
  assert.ok(start >= 0 && end > start, 'product details method must exist');
  const method = products.slice(start, end);
  assert.match(method, /const category = String\(product\.businessCategory \|\| product\.category/);
  assert.match(method, /const motorcycle = category === 'motorcycles'/);
  assert.match(method, /const mobile = category === 'mobiles'/);
  assert.match(method, /IMEI 1/);
  assert.match(method, /رقم الشاسيه/);
  assert.match(method, /الوحدات الفعلية/);
  assert.match(method, /App\.applyPermissions\(\)/);
});

test('unit inventory table is filtered and labeled by the active product category', () => {
  const start = products.indexOf('searchUnits: async function(keepPage = false)');
  const end = products.indexOf('openAddUnitModal: function()', start);
  assert.ok(start >= 0 && end > start, 'unit search method must exist');
  const method = products.slice(start, end);
  assert.match(method, /category === selectedCategory/);
  assert.match(method, /رقم الشاسيه/);
  assert.match(method, /IMEI 1 \/ IMEI 2/);
  assert.match(method, /اسم المنتج/);
  assert.match(method, /escape\(unit\.color/);
  assert.match(method, /App\.applyPermissions\(\)/);
});

test('editing a physical unit loads only products from its selected activity', () => {
  const start = products.indexOf('openEditUnitModal: async function(id)');
  const end = products.indexOf('openTransferUnitModal: async function(id)', start);
  assert.ok(start >= 0 && end > start, 'unit edit method must exist');
  const method = products.slice(start, end);
  assert.match(method, /product\.businessCategory \|\| product\.category/);
  assert.match(method, /category === selectedCategory/);
  assert.match(method, /option\.selected = Number\(product\.id\) === Number\(unit\.productId\)/);
  assert.match(method, /unit-imei1/);
  assert.match(method, /unit-imei2/);
  assert.match(method, /تعديل بيانات جهاز فعلي/);
});

test('saving mobile stock requires serial and valid IMEI while non-motorcycle records omit chassis fields', () => {
  const start = products.indexOf('saveUnit: async function(e)');
  const end = products.indexOf('deleteUnit: async function(id)', start);
  assert.ok(start >= 0 && end > start, 'unit save method must exist');
  const method = products.slice(start, end);
  assert.match(method, /if \(!serialNumber\)/);
  assert.match(method, /validImei\(imei1\)/);
  assert.match(method, /unitObj\.chassis = chassis/);
  assert.match(method, /if \(motorcycle\)/);
  assert.match(method, /if \(mobileActivity\)/);
});
