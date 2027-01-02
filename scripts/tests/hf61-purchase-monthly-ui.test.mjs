import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('supplier purchase editor separates serialized phones from quantity-stock products',()=>{
 const source=read('js/modules/hf9-features.js');
 assert.match(source,/hf9-purchase-line-modal/);assert.match(source,/role="dialog" aria-modal="true"/);
 assert.match(source,/function makePurchaseSerialField\(kind, index\)/);
 assert.match(source,/hf9-line-serial/);assert.match(source,/hf9-line-imei1/);assert.match(source,/hf9-line-imei2/);
 assert.match(source,/function commitPurchaseLine\(\)/);assert.match(source,/function syncPurchaseSerialRows\(target\)/);
 assert.match(source,/function readPurchaseSerials\(line, selector\)/);assert.match(source,/validRetailImei/);
 assert.match(source,/stockQuantity/);assert.doesNotMatch(source,/hf9-line-chassis|hf9-line-motor|رقم الشاسيه|رقم الموتور/);
});

test('monthly dues report keeps its three theme palettes',()=>{
 const css=read('css/hf61-purchase-monthly-ui.css');
 for(const theme of ['light','dark','bluegold'])assert.ok(css.includes(`html[data-theme="${theme}"] #monthly-dues-subtab .bakry-monthly-dues`));
 assert.match(css,/\.data-table thead th/);assert.match(css,/\.health-card/);assert.match(css,/\.btn\.btn-secondary/);
});

test('entry points and release identity are aligned',()=>{
 const html=read('index.html'),app=read('js/core/app-release.js'),manifest=JSON.parse(read('release.json'));
 assert.ok(html.includes('hf61-purchase-monthly-ui.css?v=9.6.1-r72-hf72'));
 assert.match(app,/hotfixRevision: 72/);
 assert.equal(manifest.hotfixRevision,72);
 assert.equal(manifest.cacheName,'bakry-erp2-local-v961-r72-hf72');
 assert.equal(manifest.assets.resourceSetVersion,'9.6.1-r72-hf72');
});
