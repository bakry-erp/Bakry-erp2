import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');
test('product form and consistency layer allow canonical product name and supported category data',()=>{
 const source=read('js/data/global-data-consistency.js');
 assert.match(source,/products: new Set\(\[[^\]]*'productName'[^\]]*'stockQuantity'[^\]]*'specifications'/);
 assert.match(source,/next\.product_name = canonicalName/);
 assert.match(source,/serialNumber','imei1','imei2/);
});
test('mobile inventory is serialized and other retail categories use saved stock quantity',()=>{
 const products=read('js/modules/products.js');
 assert.match(products,/const usesUnits = category === "mobiles"/);
 assert.match(products,/stockQuantity/);
 assert.match(products,/متوفر بالمخزن/);assert.match(products,/غير متوفر \(نافد\)/);
});
test('category-specific fields and mobile-only device identifiers are scoped',()=>{
 const profile=read('js/core/business-profile.js'),products=read('js/modules/products.js');
 assert.match(profile,/categoryFieldsSchema/);for(const key of ['accessoryType','applianceType','connection','compatibility','warranty'])assert.ok(profile.includes(key));
 assert.match(profile,/mobileHost\.hidden=!isMobile/);assert.match(profile,/host\.hidden=!mobile/);
 assert.doesNotMatch(profile,/retail-product-specifications|المواصفات الفنية/);
 assert.match(profile,/qisterp-product-units-panel/);\n assert.match(profile,/qisterp-mobile-specifications/);\n assert.match(products,/mobiles:\['processor','gpu','displayType'/);
});
test('unit form can open directly for the chosen model, regardless of the page category',()=>{
 const products=read('js/modules/products.js');
 assert.match(products,/openAddUnitModal\(productId=null\)/);
 assert.match(products,/this\.openAddUnitModal\(unit\.productId\)/);
 assert.match(products,/this\.openAddUnitModal\(id\)/);
});
test('branch rename/reactivation keeps branchName and all aliases aligned',()=>{
 const branches=read('js/core/branch-identity.js');
 assert.match(branches,/branchName: name, name, branch_name: name/);
 assert.match(branches,/branchName:duplicateName, name:duplicateName, branch_name:duplicateName/);
});
test('purchase IMEI is saved as normalized 15 digit string',()=>{
 const purchase=read('js/modules/hf9-features.js');
 assert.match(purchase,/\[0-9\]\{15\}/);assert.match(purchase,/\.map\(normalizeImeiDigits\)/);
});
