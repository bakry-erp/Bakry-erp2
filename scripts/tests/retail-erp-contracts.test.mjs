import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');
const manifest=JSON.parse(read('release.json'));
const runtimeScripts=[
 'js/data/mobile-model-catalog.js','js/data/retail-product-catalog.js','js/core/business-profile.js',
 'js/data/moto-db-core.js','js/data/moto-db-storage-adapter.js','js/data/global-data-consistency.js',
 'js/data/moto-db-records.js','js/data/sqlite-domain-schema-catalog.js','js/data/sqlite-business-module-catalog.js',
 'js/data/sqlite-db.dedicated-worker.js','js/data/sqlite-runtime-bridge.js','js/data/sqlite-desktop-runtime-bridge.js',
 'js/core/app-data.js','js/core/app-navigation.js','js/core/app-search.js','js/core/app-notifications.js',
 'js/modules/products.js','js/modules/sales.js','js/modules/installments.js','js/modules/hf9-features.js'
];

test('MotoDB preserves the installed SQLite database identity',()=>{
 const core=read('js/data/moto-db-core.js'),profile=read('js/core/business-profile.js');
 assert.match(core,/dbName:\s*window\.BakryBusinessProfile\?\.databaseName\s*\|\|\s*window\.BAKRY_BOOT_DATABASE_NAME/);
 assert.match(profile,/const persistedDatabaseIdentity = readStoredProfile\(\)/);
 assert.match(profile,/\.\.\.persistedDatabaseIdentity/);
 assert.match(profile,/activities: Object\.freeze\(\[\.\.\.RETAIL_ACTIVITY_IDS\]\)/);
});

test('SQLite storage keeps the ERP2 namespace and rejects the original Bakry database namespace',()=>{
 const adapter=read('js/data/moto-db-storage-adapter.js'),consistency=read('js/data/global-data-consistency.js'),worker=read('js/data/sqlite-db.dedicated-worker.js');
 assert.match(adapter,/bakry_erp2_activity_\[a-z0-9_-\]\{1,72\}/);
 assert.doesNotMatch(adapter,/bakry_erp_clean_local_v1|bakry_erp_activity_/);
 assert.match(consistency,/bakry_erp2_clean_local_v1\|bakry_erp2_activity_/);
 assert.doesNotMatch(consistency,/MotoDB\.dbName === ['"]bakry_erp_clean_local_v1/);
 assert.match(worker,/ACTIVITY_DATABASE_NAME/);
});

test('retail application JavaScript parses successfully',()=>{
 for(const relative of runtimeScripts){
  const source=read(relative),isModule=/^\s*(?:import\s+(?:[\w*{]|['"])|export\s+)/m.test(source);
  if(isModule){
   const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
   assert.equal(result.status,0,'ES module syntax error in '+relative+': '+(result.stderr||result.stdout));
  }else assert.doesNotThrow(()=>new vm.Script(source,{filename:relative}),'JavaScript syntax error in '+relative);
 }
 const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:read('js/data/sqlite-storage-engine.js'),encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||result.stdout||'SQLite storage engine module parse failed.');
});

test('offline retail product catalog loads before profile and sales dependencies',()=>{
 const html=read('index.html');
 const catalog=html.indexOf('js/data/retail-product-catalog.js'),profile=html.indexOf('js/core/business-profile.js');
 const database=html.indexOf('js/data/moto-db-core.js'),products=html.indexOf('js/modules/products.js'),sales=html.indexOf('js/modules/sales.js');
 assert.ok(catalog>=0&&catalog<profile,'retail catalog must load before form field initialization');
 assert.ok(profile<database&&database<products&&products<sales,'SQLite and products must load before sales');
 assert.doesNotMatch(html,/js\/modules\/(?:cashier|traffic|outgoing-register)\.js/);
 assert.doesNotMatch(html,/business-profile-cashier\.css|outgoing-register\.css/);
 for(const id of ['traffic-page','outgoing-register-page','cashier-page'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
});

test('offline manifest contains and hashes the current retail resources',()=>{
 const required=['database/sqlite/schema-v9.sql','js/core/business-profile.js','js/data/mobile-model-catalog.js',
  'js/data/retail-product-catalog.js','js/modules/products.js','js/modules/sales.js','js/modules/installments.js',
  'js/modules/hf9-features.js','js/core/app-notifications.js'];
 const resources=manifest.assets?.resources||[];
 assert.equal(manifest.assets.resourceCount,resources.length);
 for(const relative of required){
  const entries=resources.filter(item=>String(item.url).replace(/^\.\//,'').split('?')[0]===relative);
  assert.ok(entries.length>0,'offline manifest missing '+relative);
  const bytes=fs.readFileSync(path.join(root,relative));
  const canonical=Buffer.from(bytes.toString('utf8').replace(/\r\n?/g,'\n'),'utf8');
  const digest=createHash('sha256').update(canonical).digest('hex');
  for(const entry of entries)assert.equal(entry.sha256,digest,'stale SHA-256 for '+relative);
 }
});

test('quantity stock sales use locked conditional deduction',()=>{
 const records=read('js/data/moto-db-records.js'),sales=read('js/modules/sales.js');
 assert.match(records,/async commitQuantitySale\(/);
 assert.match(records,/lockManager\.request\(/);
 assert.match(records,/currentStock < units/);
 assert.match(records,/_commitBusinessBundleUnlocked\(/);
 assert.match(sales,/MotoDB\.commitQuantitySale\(/);
});

test('installment checkout supports quantity goods without fake serialized units',()=>{
 const sales=read('js/modules/sales.js'),records=read('js/data/moto-db-records.js');
 assert.match(sales,/ensureQuantitySaleControls/);
 assert.match(sales,/this\.setUnitMode\('quantity'\)/);
 assert.match(sales,/sale-stock-quantity/);
 assert.match(sales,/quantity > stock/);
 assert.match(sales,/unitId: isQuantitySale \? null : this\.selectedUnitId/);
 assert.match(sales,/productId: Number\(this\.selectedProductId\)/);
 assert.match(sales,/MotoDB\.commitQuantitySale\(/);
 assert.match(records,/transaction = null, extraWrites = \[\]/);
 assert.match(records,/currentStock < units/);
});

test('quantity sale cancellation restores the exact original stock quantity',()=>{
 const records=read('js/data/moto-db-records.js');
 assert.match(records,/restockedQuantity = Number\(preparedSale\.quantity\)/);
 assert.match(records,/stockQuantity: stockBefore \+ restockedQuantity/);
 assert.match(records,/restockedProductId: preparedProduct\?\.id/);
 assert.match(records,/productBefore: preparedProduct \? product : null/);
});
