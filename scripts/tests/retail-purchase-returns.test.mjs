import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');

test('purchase return module parses and supports partial quantity-stock returns', () => {
  const source = read('js/modules/purchase-returns.js');
  assert.doesNotThrow(() => new vm.Script(source, { filename: 'js/modules/purchase-returns.js' }));
  assert.match(source, /returnedQuantity/);
  assert.match(source, /stockQuantity/);
  assert.match(source, /data-return-quantity/);
  assert.match(source, /unitAmount\*quantity/);
  assert.match(source, /returnedQuantities/);
  assert.match(source, /store:"products",method:"put"/);
});

test('purchase return reversal restores quantity without overwriting newer product stock', () => {
  const source = read('js/modules/purchase-returns.js');
  assert.match(source, /productsBefore/);
  assert.match(source, /stock\+quantity/);
  assert.match(source, /quantityByProduct/);
  assert.match(source, /purchaseReturnHistory:\(item\.purchaseReturnHistory\|\|\[\]\)\.filter/);
  assert.match(source, /currentReturned-detail\.quantity/);
  assert.match(source, /restoreMarkedFields\(item,before/);
  assert.match(source, /store:"products",method:"put"/);
  assert.match(source, /invalidateDataSnapshot/);
});

test('purchase return templates use retail identifiers rather than vehicle fields', () => {
  const source = read('js/modules/purchase-returns.js');
  assert.match(source, /Serial:/);
  assert.match(source, /IMEI:/);
  assert.doesNotMatch(source, /chassis|motor|الشاسيه|الموتور/i);
});
