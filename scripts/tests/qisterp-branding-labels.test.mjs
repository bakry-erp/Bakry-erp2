import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');

test('HF76 showroom icon picker is bundled, persisted as a safe icon key and never uploads an image',()=>{
 const html=read('index.html'),settings=read('js/modules/settings.js'),prefs=read('js/core/local-preferences.js'),icons=read('js/ui/brand-icons.js'),profile=read('js/core/business-profile.js');
 assert.match(html,/id="set-program-icon-library"/);
 assert.match(html,/BakryBrandIcons\.togglePicker\(\)/);
 assert.match(html,/<i[^>]+data-showroom-icon/);
 assert.doesNotMatch(html,/id="set-program-icon"[^>]*type="file"|id="set-program-icon-preview"[^>]*src=/);
 const apply=settings.slice(settings.indexOf('applyBrandingToUI:'),settings.indexOf('savePasswords:'));
 const save=settings.slice(settings.indexOf('saveBranding:'),settings.indexOf('savePasswords:'));
 assert.doesNotMatch(apply,/FileReader|set-program-icon/);
 assert.doesNotMatch(save,/FileReader|set-program-icon/);
 assert.match(settings,/BakryBrandIcons\?\.selectedName/);
 assert.match(prefs,/safe\.programIcon = \//);
 assert.match(icons,/const ICONS = \[/);
 assert.match(icons,/aria-expanded/);
 assert.match(profile,/BakryBrandIcons\?\.apply/);
 assert.match(read('css/qisterp-branding-labels.css'),/\.bakry-brand-surname/);
 for(const theme of ['light','dark','bluegold']) assert.match(read('css/qisterp-branding-labels.css'),new RegExp('data-theme="'+theme+'"'));
});

test('HF76 product/device forms use three normal fields and two wide device identifier fields',()=>{
 const css=read('css/qisterp-branding-labels.css'),html=read('index.html');
 assert.match(css,/qisterp-product-core-grid[^{}]*\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/qisterp-inline-device-grid[^{}]*\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/max-width:560px/);
 assert.match(html,/id="prod-code"/);
 assert.match(read('js/core/business-profile.js'),/prod-unit-imei1/);
});

test('HF76 product labels use current product code with Code39 and exact thermal media dimensions',()=>{
 const labels=read('js/modules/product-labels.js'),products=read('js/modules/products.js'),html=read('index.html');
 assert.match(labels,/30x20/);
 assert.match(labels,/40x25/);
 assert.match(labels,/50x30/);
 assert.match(labels,/\*':'nwnnwnwnn/);
 assert.match(labels,/CODE39/);
 assert.match(labels,/@page\{size:/);
 assert.match(labels,/openBulk/);
 assert.match(labels,/openSingle/);
 assert.match(products,/App\.ProductLabels\.openSingle/);
 assert.match(html,/App\.ProductLabels\.openBulk/);
 assert.doesNotMatch(labels,/\bfetch\s*\(/);
});

test('HF76 release identity and invoice version use the same new release number',()=>{
 const release=read('js/core/app-release.js'),manifest=JSON.parse(read('release.json'));
 assert.match(release,/RELEASE_VERSION = 'V9\.6\.4'/);
 assert.match(release,/build: 'R7\.4'/);
 assert.match(release,/hotfixRevision: 75/);
 assert.match(release,/invoiceVersion: RELEASE_VERSION/);
 assert.equal(manifest.version,'9.6.5');
 assert.equal(manifest.release,'R7.5');
 assert.equal(manifest.hotfixRevision,75);
 assert.equal(manifest.invoiceVersion,'V9.6.5');
 const assetNames=Object.values(manifest.desktopInstallers||{}).map(item=>item.assetName||'').join(' ');
 assert.match(assetNames,/QistERP-Setup-x64-V9\.6\.4-R7\.4/);
 assert.match(assetNames,/QistERP-Setup-Windows7-x86-V9\.6\.4-R7\.4/);
});

test('HF76 barcode workflow supports scanner entry, product-code lookup, category filtering and saved print preferences',()=>{
 const labels=read('js/modules/product-labels.js'),sales=read('js/modules/sales.js'),products=read('js/modules/products.js'),html=read('index.html');
 assert.match(labels,/qisterp-label-category/);
 assert.match(labels,/state\.category !== 'all'/);
 assert.match(labels,/PREFS_KEY/);
 assert.match(labels,/localStorage\.setItem\(PREFS_KEY/);
 assert.match(labels,/frame\.contentWindow\.print\(\)/);
 assert.match(labels,/@page\{size:/);
 assert.match(sales,/searchInput\?\.addEventListener\('keydown'/);
 assert.match(sales,/exactProducts\.length===1/);
 assert.match(sales,/normalize\(row\.code\)===needle/);
 assert.match(html,/بحث أو مسح باركود المنتج أو Serial \/ IMEI/);
 assert.match(products,/duplicateCode/);
 assert.match(products,/saveProductAndPrint/);
 assert.match(products,/openSingle\(Number\(product\.id\)\)/);
});
