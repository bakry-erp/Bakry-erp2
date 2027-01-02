import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('central retail release source parses and identifies the current build',()=>{
 const source=read('js/core/app-release.js');
 assert.doesNotThrow(()=>new vm.Script(source,{filename:'js/core/app-release.js'}));
 assert.match(source,/RELEASE_VERSION = 'V9\.6\.3'/);
 assert.match(source,/build: 'R7\.3'/);
 assert.match(source,/hotfixRevision: 74/);
 assert.match(source,/invoiceVersion: RELEASE_VERSION/);
});

test('active UI is limited to the four requested retail families',()=>{
 const profile=read('js/core/business-profile.js'),html=read('index.html');
 assert.match(profile,/RETAIL_ACTIVITY_IDS = Object\.freeze\(\['mobiles', 'accessories', 'homeware', 'airpods'\]\)/);
 assert.match(profile,/saleModes: Object\.freeze\(\[\]\)/);
 assert.match(profile,/get isCashier\(\) \{ return false; \}/);
 for(const id of ['traffic-page','outgoing-register-page','cashier-page','traffic-letter-modal','outgoing-modal','prod-type','prod-year','prod-cc','unit-type','unit-chassis','unit-motor'])
  assert.doesNotMatch(html,new RegExp('id="'+id+'"'),'retired UI must be absent: '+id);
 for(const text of ['دراجة نارية','موتوسيكل','رقم الشاسيه','رقم الموتور','خطابات المرور'])
  assert.ok(!html.includes(text),'retired vehicle wording remains in active HTML: '+text);
});

test('offline retail catalog supports manufacturer/model lookup and editable specifications',()=>{
 const catalog=read('js/data/retail-product-catalog.js'),profile=read('js/core/business-profile.js'),products=read('js/modules/products.js');
 assert.match(catalog,/listByManufacturer/);assert.match(catalog,/manufacturers\(category\)/);assert.match(catalog,/applyToForm/);
 assert.match(profile,/retail-category-fields/);assert.match(profile,/categoryFieldsSchema/);assert.doesNotMatch(profile,/retail-product-specifications|المواصفات الفنية/);assert.match(profile,/بيانات الصنف/);
 assert.match(products,/specifications/);assert.match(products,/openModelCard/);assert.match(products,/BakryRetailProductCatalog/);
});

test('purchase flow separates serialized phones from quantity-stock retail goods',()=>{
 const purchases=read('js/modules/hf9-features.js');
 assert.match(purchases,/hf9-line-serial/);assert.match(purchases,/hf9-line-imei1/);assert.match(purchases,/hf9-line-imei2/);
 assert.match(purchases,/stockQuantity/);assert.match(purchases,/purchaseCategory\(product,line\)/);
 assert.match(purchases,/hf9-line-category/);
 assert.match(purchases,/hf9-line-manufacturer/);
 assert.match(purchases,/hf9-line-condition/);
 assert.match(purchases,/onPurchaseCategoryChange/);
 assert.match(purchases,/IMEI 1 وIMEI 2 لا يمكن أن يكونا متطابقين/);
 assert.doesNotMatch(purchases,/hf9-line-chassis|hf9-line-motor|رقم الشاسيه|رقم الموتور/);
});

test('local Bakry AI remains SQLite-backed without remote inference resources',()=>{
 const source=read('js/modules/bakry-ai.js');
 assert.match(source,/async function readLocalStore\(name\)/);
 assert.match(source,/return MotoDB\.getAll\(name\)/);
});
