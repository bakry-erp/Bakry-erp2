import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');

function bootRetail(){
 const activities=Object.freeze(['mobiles','accessories','homeware','airpods']);
 const window={BakryBusinessProfile:Object.freeze({activities,get isMotorcycle(){return false;}}),App:{}};
 const context=vm.createContext({window,console});
 const load=relative=>vm.runInContext(read(relative),context,{filename:relative});
 load('js/data/sqlite-repository-contracts.js');
 load('js/data/sqlite-domain-schema-catalog.js');
 load('js/data/sqlite-module-registry.js');
 load('js/data/sqlite-business-module-catalog.js');
 window.BakrySQLiteRepositoryRuntime=Object.freeze({createRepository:id=>Object.freeze({id})});
 load('js/data/sqlite-page-repository-bindings.js');
 load('js/data/sqlite-extension-registration.js');
 return window;
}

test('fixed retail edition binds every active page to registered SQLite modules',()=>{
 const window=bootRetail(),registry=window.BakrySQLiteModuleRegistry,pages=window.BakrySQLitePageBindings.list();
 for(const page of pages)for(const moduleId of page.moduleIds)
  assert.equal(registry.has(moduleId),true,'page '+page.key+' references missing module '+moduleId);
 for(const retired of ['traffic','outgoing-register','cashier'])
  assert.equal(registry.has(retired),false,'retired module must not be registered: '+retired);
 for(const retired of ['traffic','outgoing-register','cashier'])
  assert.equal(pages.some(page=>page.key===retired),false,'retired page must not be registered: '+retired);
 assert.doesNotThrow(()=>registry.validateGraph());
 assert.ok(window.BakrySQLiteFeatureRegistration);
 assert.ok(pages.some(page=>page.key==='products'));
 assert.ok(pages.some(page=>page.key==='sales'));
 assert.ok(pages.some(page=>page.key==='installments'));
});

test('SQLite Extension SDK still reports the exact missing dependency',()=>{
 const window={BakrySQLiteDomainSchemaCatalog:{},BakrySQLiteRepositoryContracts:{},BakrySQLiteModuleRegistry:{}};
 const context=vm.createContext({window,console});
 assert.throws(()=>vm.runInContext(read('js/data/sqlite-extension-registration.js'),context,{filename:'js/data/sqlite-extension-registration.js'}),/Page Bindings/);
});
