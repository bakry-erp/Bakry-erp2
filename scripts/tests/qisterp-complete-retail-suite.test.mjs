import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('product form and consistency layer allow canonical productName and supported category data',()=>{
 const source=read('js/data/global-data-consistency.js');
 assert.match(source,/products: new Set\(\[[^\]]*'productName'[^\]]*'stockQuantity'[^\]]*'specifications'/);
 assert.match(source,/next\.product_name = canonicalName/);
 assert.match(source,/serialNumber','imei1','imei2/);
});
test('mobile inventory is serialized and other retail categories use saved stock quantity',()=>{
 const products=read('js/modules/products.js');
 assert.match(products,/const usesUnits = category === "mobiles"/);
 assert.match(products,/stockQuantity/);
 assert.match(products,/Math\.max\(0, Math\.floor\(Number\(product\.stockQuantity\) \|\| 0\)\)/);
 assert.match(products,/متوفر بالمخزن/);
 assert.match(products,/غير متوفر \(نافد\)/);
});
test('category-specific fields and mobile-only device identifiers are scoped',()=>{
 const profile=read('js/core/business-profile.js'),products=read('js/modules/products.js');
 assert.match(profile,/categoryFieldsSchema/);
 for(const key of ['accessoryType','applianceType','connection','compatibility','warranty']) assert.ok(profile.includes(key));
 assert.match(profile,/mobileHost\.hidden=!isMobile/);
 assert.match(profile,/host\.hidden=!mobile/);
 assert.match(profile,/qisterp-product-units-panel/);
 assert.match(profile,/qisterp-new-mobile-unit/);
 assert.doesNotMatch(profile,/qisterp-mobile-specifications|مواصفات الهاتف/);
 assert.match(products,/prod-unit-imei1/);
 assert.match(products,/prod-unit-imei2/);
 assert.match(products,/MotoDB\.commitBusinessBundle\(writes/);
 assert.match(products,/condition:read\('prod-unit-condition'\)\|\|'new'/);
 assert.doesNotMatch(profile,/retail-product-specifications|المواصفات الفنية/);
});
test('unit form can open directly for the chosen mobile model',()=>{
 const products=read('js/modules/products.js');
 assert.match(products,/openAddUnitModal\(productId=null\)/);
 assert.match(products,/this\.openAddUnitModal\(unit\.productId\)/);
 assert.match(products,/this\.openAddUnitModal\(id\)/);
});
test('branch rename and reactivation keep canonical and alias names aligned',()=>{
 const branches=read('js/core/branch-identity.js');
 assert.match(branches,/branchName: name, name, branch_name: name/);
 assert.match(branches,/branchName:duplicateName, name:duplicateName, branch_name:duplicateName/);
 assert.match(branches,/synchronizeBranchAliases/);
 assert.match(branches,/branchDisplayName/);
});
test('purchase IMEI is saved as normalized 15 digit strings',()=>{
 const purchase=read('js/modules/hf9-features.js');
 assert.match(purchase,/\[0-9\]\{15\}/);
 assert.match(purchase,/\.map\(normalizeImeiDigits\)/);
});
test('QistERP visible identity and invoice release version are aligned',()=>{
 const html=read('index.html'),setup=read('setup/BakryERP.iss'),release=read('js/core/app-release.js'),products=read('js/modules/products.js');
 assert.match(html,/<title>QistERP<\/title>/);
 assert.doesNotMatch(html,/id="qisterp-showroom-subtitle"/);
 assert.doesNotMatch(html,/qisterp-program-name|نظام إدارة معرض العشري/);
 const settings=read('js/modules/settings.js');
 assert.match(settings,/data-showroom-prefix/);
 assert.match(settings,/data-showroom-aria-prefix/);
 assert.match(settings,/QistERP/);
 assert.doesNotMatch(html,/معرض البكري|حاسبة تقسيط البكري/);
 assert.match(setup,/AppName "QistERP"/);
 assert.match(setup,/AppExeName "QistERP.exe"/);
 assert.match(setup,/AppPublisher "QistERP"/);
 assert.match(release,/RELEASE_VERSION = 'V9\.6\.3'/);
 assert.match(release,/build: 'R7\.3'/);
 assert.match(release,/hotfixRevision: 74/);
 assert.match(release,/invoiceVersion: RELEASE_VERSION/);
 assert.match(products,/renderProductUnitPanel\(product\.id/);
 assert.match(products,/unit-color/);
 assert.match(products,/unit-imei1/);
 assert.match(products,/unit-imei2/);
 assert.match(products,/unit-condition/);
});


test('sales lookup is active and searches product code/name plus serial and both IMEIs',()=>{
 const sales=read('js/modules/sales.js'),html=read('index.html');
 assert.match(sales,/function showLookupResults\(query\)/);
 assert.match(sales,/product\.code/);
 assert.match(sales,/product\.modelName/);
 assert.match(sales,/unit\.imei1/);
 assert.match(sales,/unit\.imei2/);
 assert.match(sales,/selectLookupProduct/);
 assert.doesNotMatch(html,/id="sale-unit-lookup" class="sale-unit-lookup" hidden/);
});
