/* Bakry ERP 2 — retail-only products and inventory module. */
App.Products = {
  activeSubTab: "models",
  modelsCurrentPage: 1,
  modelsPageSize: 10,
  unitsCurrentPage: 1,
  unitsPageSize: 10,
  _filteredModels: [],

  render: async function() { this.switchSubTab(this.activeSubTab || "models"); },

  switchSubTab: function(subTabId) {
    const next = subTabId === "units" ? "units" : "models";
    this.activeSubTab = next;
    document.querySelectorAll("#products-page .sub-tab").forEach(button => {
      const active = button.dataset.subtab === next;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.querySelectorAll("#products-page .subtab-content").forEach(panel => {
      panel.classList.toggle("active", panel.id === "product-" + next + "-subpage");
    });
    if (next === "models") void this.searchModels();
    else void this.searchUnits();
  },

  prevModelsPage: function() {
    if (this.modelsCurrentPage > 1) { this.modelsCurrentPage--; this.renderModelsPage(); }
  },
  nextModelsPage: function() {
    const pages = Math.max(1, Math.ceil((this._filteredModels || []).length / this.modelsPageSize));
    if (this.modelsCurrentPage < pages) { this.modelsCurrentPage++; this.renderModelsPage(); }
  },

  renderModelsPage: function() {
    const body = document.getElementById("models-table-body");
    if (!body) return;
    const category = String(window.BakryBusinessProfile?.productCategory || "mobiles").trim().toLowerCase();
    const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[char]);
    const products = (this._filteredModels || []).filter(product =>
      String(product.businessCategory || product.category || "").trim().toLowerCase() === category
    );
    const total = products.length, pages = Math.max(1, Math.ceil(total / this.modelsPageSize));
    this.modelsCurrentPage = Math.min(Math.max(1, this.modelsCurrentPage), pages);
    const start = (this.modelsCurrentPage - 1) * this.modelsPageSize;
    const items = products.slice(start, start + this.modelsPageSize);
    const head = body.closest("table")?.querySelector("thead");
    if (head) head.innerHTML = "<tr><th>كود المنتج</th><th>الشركة / الماركة</th><th>الموديل / اسم المنتج</th><th>المواصفات</th><th>السعر</th><th>المورد</th><th>المتاح</th><th>حالة التوافر</th><th class='actions-col'>إجراءات</th></tr>";
    const localBranch = String(window.BakryTenantStorage?.get("motomax_local_branch") || "");
    body.replaceChildren();
    for (const product of items) {
      const units = (allUnits || []).filter(unit => Number(unit.productId) === Number(product.id)
        && (!localBranch || window.BakryBranchIdentity?.matchesBranch?.(unit, localBranch) || String(unit.branch || "") === localBranch));
      const usesUnits = category === "mobiles";
      const stock = usesUnits ? units.length : Math.max(0, Math.floor(Number(product.stockQuantity) || 0));
      const available = usesUnits ? units.filter(unit => unit.status === "متاح").length : stock;
      const supplier = (allSuppliers || []).find(item => Number(item.id) === Number(product.supplierId));
      const productName = product.modelName || product.productName || product.brand || "—";
      const specs = [
        product.manufacturer, product.storage, product.ram, product.screenSize, product.os,
        ...Object.entries(product.specifications || {}).filter(([,value]) => value !== "" && value != null)
          .map(([key,value]) => (window.BakryRetailProductCatalog?.specLabels?.[key] || key) + ": " + value)
      ].filter(Boolean).join(" • ");
      const row = document.createElement("tr");
      row.innerHTML = "<td><strong>" + escape(product.code || "—") + "</strong></td>" +
        "<td>" + escape(product.manufacturer || product.brand || "—") + "</td>" +
        "<td><strong>" + escape(productName) + "</strong></td>" +
        "<td><small>" + escape(specs || product.notes || "—") + "</small></td>" +
        "<td class='font-bold text-orange'>" + Number(product.price || 0).toLocaleString("ar-EG") + " ج.م</td>" +
        "<td>" + escape(supplier?.name || "—") + "</td><td><strong>" + stock + "</strong></td>" +
        "<td><span class='badge-status " + (available > 0 ? "success" : "danger") + "'>" +
          (available > 0 ? "متوفر بالمخزن" : "غير متوفر (نافد)") + "</span></td>" +
        "<td class='actions-col'><div class='action-buttons'>" +
        "<button class='btn btn-secondary btn-icon-only btn-edit-row' onclick='App.Products.openEditProductModal(" + Number(product.id) + ")' title='تعديل المنتج' data-permission='edit'><i class='fa-solid fa-edit text-orange'></i></button>" +
        "<button class='btn btn-secondary btn-icon-only' onclick='App.ProductLabels.openSingle(" + Number(product.id) + ")' title='طباعة ملصق الباركود'><i class='fa-solid fa-barcode'></i></button>" +
        "<button class='btn btn-secondary btn-icon-only' onclick='App.Products.openModelCard(" + Number(product.id) + ")' title='عرض بطاقة مواصفات المنتج'><i class='fa-solid fa-eye text-cyan'></i></button>" +
        "<button class='btn btn-danger btn-icon-only btn-delete-row' onclick='App.Products.deleteProduct(" + Number(product.id) + ")' title='حذف المنتج' data-permission='write'><i class='fa-solid fa-trash'></i></button>" +
        "</div></td>";
      body.appendChild(row);
    }
    const info = document.getElementById("models-pagination-info");
    if (info) info.textContent = total
      ? "عرض " + (start + 1) + "-" + Math.min(start + items.length, total) + " من " + total + " منتج — صفحة " + this.modelsCurrentPage + " من " + pages
      : "عرض 0 من 0 منتج";
    const previous = document.getElementById("models-btn-prev"), next = document.getElementById("models-btn-next");
    if (previous) previous.disabled = this.modelsCurrentPage <= 1;
    if (next) next.disabled = this.modelsCurrentPage >= pages;
    App.applyPermissions();
  },

  closeProductModal: function() { document.getElementById("product-modal")?.classList.add("hidden"); },
  closeUnitModal: function() { document.getElementById("unit-modal")?.classList.add("hidden"); },

  deleteProduct: async function(productId) {
    const id = Number(productId), product = await MotoDB.getById("products", Number(productId));
    if (!product) return;
    const [units,sales,purchaseItems] = await Promise.all([
      MotoDB.getAll("units"), MotoDB.getAll("sales"), MotoDB.getAll("purchase_items")
    ]);
    const linkedUnits = units.filter(row => Number(row.productId) === id);
    const linkedSales = sales.some(row => Number(row.productId || 0) === id
      || linkedUnits.some(unit => Number(unit.id) === Number(row.unitId)));
    const linkedPurchases = purchaseItems.some(row => Number(row.productId) === id);
    if (linkedUnits.length || linkedSales || linkedPurchases || Number(product.stockQuantity) > 0) {
      await BakryDialogs.alert("لا يمكن حذف المنتج لوجود مخزون أو فواتير بيع أو حركات مشتريات مرتبطة به. احتفظ بالسجل التاريخي وأوقف تداول المنتج بدلًا من حذفه.");
      return;
    }
    if (!await BakryDialogs.confirm("هل تريد حذف تعريف المنتج نهائيًا؟")) return;
    try {
      await MotoDB.delete("products", id);
      App.logActivity("حذف منتج", "حذف المنتج " + (product.brand || product.productName || product.code) + " (كود: " + (product.code || "—") + ")");
      await App.saveAutoBackup();
      await App.switchTab("products");
    } catch (error) { alert("تعذر حذف المنتج: " + (error?.message || error)); }
  },

  prevUnitsPage: function() {
    if (this.unitsCurrentPage > 1) { this.unitsCurrentPage--; this.searchUnits(true); }
  },
  nextUnitsPage: function() { this.unitsCurrentPage++; this.searchUnits(true); },

  openTransferUnitModal: async function(unitId) {
    const unit = await MotoDB.getById("units", Number(unitId));
    if (!unit) return;
    const product = (allProducts || []).find(item => Number(item.id) === Number(unit.productId));
    const identity = [unit.serialNumber,unit.imei1,unit.imei2].filter(Boolean).join(" / ")
      || product?.modelName || product?.brand || ("وحدة " + unit.id);
    document.getElementById("transfer-unit-id").value = String(unit.id);
    document.getElementById("transfer-unit-identity-lbl").textContent = identity;
    document.getElementById("transfer-current-branch-lbl").textContent = unit.branch || "الفرع الرئيسي";
    const target = document.getElementById("transfer-target-branch");
    target.replaceChildren(new Option("-- اختر الفرع الجديد --", ""));
    (BRANCHES || []).forEach(branch => target.add(new Option(branch, branch, false, branch === unit.branch)));
    document.getElementById("transfer-unit-modal").classList.remove("hidden");
  },

  saveTransferUnit: async function(event) {
    event.preventDefault();
    const unitId = Number(document.getElementById("transfer-unit-id")?.value || 0);
    const targetBranch = String(document.getElementById("transfer-target-branch")?.value || "").trim();
    if (!unitId || !targetBranch) { alert("اختر الوحدة والفرع الجديد."); return; }
    try {
      const unit = await MotoDB.getById("units", unitId);
      if (!unit) throw new Error("الوحدة غير موجودة.");
      const oldBranch = unit.branch || "الفرع الرئيسي";
      unit.branch = targetBranch;
      unit.branchUuid = window.BakryBranchIdentity?.uuidForName(targetBranch) || null;
      await MotoDB.update("units", unit);
      App.logActivity("تحويل مخزون", "تحويل الوحدة " + (unit.serialNumber || unit.imei1 || unit.id) +
        " من فرع (" + oldBranch + ") إلى فرع (" + targetBranch + ")");
      await App.saveAutoBackup();
      document.getElementById("transfer-unit-modal")?.classList.add("hidden");
      await App.switchTab("products");
      this.switchSubTab("units");
    } catch (error) { alert("فشل نقل الوحدة: " + (error?.message || error)); }
  }
};

Object.assign(App.Products, {
  async searchModels() {
    const term=String(document.getElementById('prod-search-term')?.value||'').trim().toLocaleLowerCase('ar');
    const category=String(window.BakryBusinessProfile?.productCategory||'mobiles').toLowerCase();
    const unitText=new Map();
    for(const unit of allUnits||[]){
      const key=Number(unit.productId);
      const value=[unit.serialNumber,unit.imei1,unit.imei2,unit.color,unit.description].filter(Boolean).join(' ').toLocaleLowerCase('ar');
      if(value)unitText.set(key,[unitText.get(key)||'',value].join(' '));
    }
    this._filteredModels=(allProducts||[]).filter(product=>{
      if(String(product.businessCategory||product.category||'').toLowerCase()!==category)return false;
      return !term||[product.code,product.brand,product.productName,product.manufacturer,product.modelName,product.storage,product.ram,product.screenSize,product.os,product.notes,JSON.stringify(product.specifications||{}),unitText.get(Number(product.id))]
        .filter(Boolean).join(' ').toLocaleLowerCase('ar').includes(term);
    });
    this.modelsCurrentPage=1;this.renderModelsPage();
  },

  openAddProductModal() {
    const form=document.getElementById('product-form');if(form)form.reset();
    const id=document.getElementById('prod-id');if(id)id.value='';
    window.BakryBusinessProfile?.ensureProductFields?.();
    const category=document.getElementById('prod-business-category');
    if(category){
      if(!category.dataset.qisterpUnitPanelBound){
        category.addEventListener('change',()=>this.renderProductUnitPanel(document.getElementById('prod-id')?.value||'',category.value));
        category.dataset.qisterpUnitPanelBound='1';
      }
      category.value=window.BakryBusinessProfile?.productCategory||'mobiles';
      category.dispatchEvent(new Event('change',{bubbles:true}));
    }
    const stock=document.getElementById('prod-stock-quantity');if(stock)stock.value='0';
    document.getElementById('product-modal-title').textContent='إضافة منتج جديد للمخزون';
    const maker=document.getElementById('retail-catalog-manufacturer'),model=document.getElementById('retail-product-model-catalog-select');
    if(maker)maker.value='';
    if(model){model.replaceChildren(new Option('-- اختر الشركة أولًا أو أدخل يدويًا --',''));model.disabled=true;}
    const supplier=document.getElementById('prod-supplier-id');
    if(supplier){supplier.replaceChildren(new Option('-- اختر المورد (اختياري) --',''));(allSuppliers||[]).forEach(item=>supplier.add(new Option(item.name,String(item.id))));}
    const code=document.getElementById('prod-code');if(code)code.value='جارٍ توليد الكود...';
    MotoDB.generateNextCode('products','P').then(value=>{if(code&&!document.getElementById('prod-id')?.value)code.value=value;});
    document.getElementById('product-modal')?.classList.remove('hidden');
    this.renderProductUnitPanel('',category?.value||'mobiles');
  },

  async openEditProductModal(id) {
    const product=(allProducts||[]).find(item=>Number(item.id)===Number(id))||await MotoDB.getById('products',id);if(!product)return;
    const form=document.getElementById('product-form');if(form)form.reset();
    window.BakryBusinessProfile?.ensureProductFields?.();
    const set=(field,value)=>{const node=document.getElementById(field);if(node)node.value=value??'';};
    set('prod-id',product.id);set('prod-code',product.code);set('prod-brand',product.brand||product.productName);
    set('prod-price',product.price);set('prod-notes',product.notes);set('prod-manufacturer',product.manufacturer);
    set('prod-model-name',product.modelName);set('prod-storage',product.storage);set('prod-ram',product.ram);
    set('prod-screen-size',product.screenSize);set('prod-os',product.os);set('prod-stock-quantity',product.stockQuantity??0);
    const category=document.getElementById('prod-business-category');
    if(category){
      if(!category.dataset.qisterpUnitPanelBound){
        category.addEventListener('change',()=>this.renderProductUnitPanel(document.getElementById('prod-id')?.value||'',category.value));
        category.dataset.qisterpUnitPanelBound='1';
      }
      category.value=product.businessCategory||product.category||'mobiles';
      category.dispatchEvent(new Event('change',{bubbles:true}));
    }
    Object.entries(product.specifications||{}).forEach(([key,value])=>set('prod-spec-'+key,value));
    const match=window.BakryRetailProductCatalog?.match?.(product.businessCategory||product.category,product.manufacturer,product.modelName||product.brand);
    const maker=document.getElementById('retail-catalog-manufacturer'),model=document.getElementById('retail-product-model-catalog-select');
    if(maker&&match){maker.value=match.manufacturer;maker.dispatchEvent(new Event('change',{bubbles:true}));if(model)model.value=match.id;}
    const supplier=document.getElementById('prod-supplier-id');
    if(supplier){supplier.replaceChildren(new Option('-- اختر المورد (اختياري) --',''));(allSuppliers||[]).forEach(item=>supplier.add(new Option(item.name,String(item.id),false,Number(item.id)===Number(product.supplierId))));}
    document.getElementById('product-modal-title').textContent='تعديل بيانات المنتج ومواصفاته';
    document.getElementById('product-modal')?.classList.remove('hidden');
    await this.renderProductUnitPanel(product.id,category?.value||'mobiles');
  },

  async saveProductAndPrint(event) { return this.saveProduct(event, { printLabel: true }); },

  async saveProduct(event, options = {}) {
    event.preventDefault();
    const read=id=>String(document.getElementById(id)?.value??'').trim();
    const id=read('prod-id'),category=read('prod-business-category')||'mobiles';
    const manufacturer=read('prod-manufacturer'),modelName=read('prod-model-name'),typedName=read('prod-brand');
    const brand=category==='mobiles'?(manufacturer&&modelName?manufacturer+' '+modelName:(modelName||typedName)):(typedName||(manufacturer&&modelName?manufacturer+' '+modelName:modelName));
    if(!brand){alert('يرجى إدخال اسم المنتج أو الموديل.');return;}
    if(category==='mobiles'&&!modelName&&!typedName){alert('يرجى إدخال موديل الهاتف.');return;}
    const existing=id?(allProducts||[]).find(item=>Number(item.id)===Number(id)):null;
    const productCode=read('prod-code').toUpperCase();
    if(!productCode){alert('تعذر توليد كود المنتج. أغلق النافذة وأعد فتحها ثم حاول مرة أخرى.');return false;}
    const duplicateCode=(allProducts||[]).find(item=>String(item.code||'').trim().toUpperCase()===productCode&&Number(item.id)!==Number(id||0));
    if(duplicateCode){alert('كود المنتج مستخدم بالفعل. أعد فتح نموذج المنتج لتوليد كود فريد.');return false;}
    const normalizeDigits=value=>String(value||'').replace(/[٠-٩۰-۹]/g,ch=>{const code=ch.charCodeAt(0);return String(code>=0x06f0&&code<=0x06f9?code-0x06f0:code-0x0660);}).replace(/[^0-9]/g,'').slice(0,15);
    const validImei=value=>{
      if(!/^\d{15}$/.test(value))return false;let sum=0;
      for(let i=value.length-1,parity=0;i>=0;i--,parity++){let digit=Number(value[i]);if(parity%2){digit*=2;if(digit>9)digit-=9;}sum+=digit;}
      return sum%10===0;
    };
    const specifications={...(existing?.specifications||{})};
    const categorySpecKeys={
      accessories:['accessoryType','compatibility','material','output','warranty'],
      homeware:['applianceType','capacity','power','voltage','energyRating','warranty'],
      airpods:['connection','bluetooth','batteryLife','chargingCase','noiseCancellation','microphone','compatibility','warranty']
    };
    (categorySpecKeys[category]||[]).forEach(key=>{const field=document.getElementById('prod-spec-'+key);if(field){const value=String(field.value||'').trim();if(value)specifications[key]=value;else delete specifications[key];}});
    const product={
      code:productCode,brand,productName:brand,manufacturer,modelName:modelName||brand,
      businessCategory:category,category,
      storage:existing?.storage||'',ram:existing?.ram||'',
      screenSize:existing?.screenSize||'',os:existing?.os||'',
      price:Math.max(0,Number(read('prod-price'))||0),
      supplierId:Number(read('prod-supplier-id'))||null,notes:read('prod-notes'),
      stockQuantity:category==='mobiles'?null:Math.max(0,Math.floor(Number(read('prod-stock-quantity'))||0)),
      specifications
    };
    if(id)product.id=Number(id);
    const serial=read('prod-unit-serial'),imei1=normalizeDigits(read('prod-unit-imei1')),imei2=normalizeDigits(read('prod-unit-imei2'));
    const unitBranch=read('prod-unit-branch'),unitColor=read('prod-unit-color'),unitCost=Math.max(0,Number(read('prod-unit-cost'))||0);
    let unit=null,transaction=null;
    if(!id&&category==='mobiles'){
      if(!serial){alert('أدخل Serial Number للجهاز في نفس شاشة إضافة المنتج.');return;}
      if(!validImei(imei1)){alert('IMEI 1 يجب أن يتكون من 15 رقمًا صحيحًا.');return;}
      if(imei2&&!validImei(imei2)){alert('IMEI 2 يجب أن يتكون من 15 رقمًا صحيحًا، أو اتركه فارغًا.');return;}
      if(imei2&&imei1===imei2){alert('IMEI 1 وIMEI 2 لا يمكن أن يكونا متطابقين.');return;}
      if(!unitBranch||!(BRANCHES||[]).includes(unitBranch)){alert('اختر فرع تواجد الجهاز قبل الحفظ.');return;}
      const duplicate=(allUnits||[]).find(row=>
        String(row.serialNumber||'').trim().toLowerCase()===serial.toLowerCase()||
        [row.imei1,row.imei2].filter(Boolean).includes(imei1)||
        (imei2&&[row.imei1,row.imei2].includes(imei2))
      );
      if(duplicate){alert('Serial أو IMEI مسجل بالفعل لجهاز آخر.');return;}
      product.id=Number(MotoDB.makeCloudLocalId());
      product._cloudUuid=MotoDB.makeRecordUuid();product._cloudRevision=0;
      unit={
        id:Number(MotoDB.makeCloudLocalId()),_cloudUuid:MotoDB.makeRecordUuid(),_cloudRevision:0,productId:product.id,businessCategory:'mobiles',
        branch:unitBranch,branchUuid:window.BakryBranchIdentity?.uuidForName(unitBranch)||null,
        serialNumber:serial,imei1,imei2,color:unitColor,condition:read('prod-unit-condition')||'new',cost:unitCost,status:'متاح',
        supplierId:product.supplierId,createdAt:new Date().toISOString()
      };
      if(unitCost>0){
        transaction={
          id:Number(MotoDB.makeCloudLocalId()),_cloudUuid:MotoDB.makeRecordUuid(),_cloudRevision:0,code:await MotoDB.generateNextTxCode(),
          date:new Date().toISOString(),type:'صرف',category:'شراء بضاعة',amount:unitCost,
          description:'إضافة '+brand+' إلى المخزون — Serial: '+serial+' — IMEI: '+imei1,
          refId:unit.id,user:currentRole==='admin'?'Admin':'موظف حسابات'
        };
      }
    }
    try{
      if(id){
        if(window.BakryGlobalDataConsistency){const result=await BakryGlobalDataConsistency.saveMaster('products',product);if(result?.cancelled)return;}
        else await MotoDB.update('products',product);
        App.logActivity('تعديل منتج','تعديل المنتج '+brand+' (كود: '+product.code+')');
      }else if(unit){
        const writes=[{store:'products',method:'add',value:product},{store:'units',method:'add',value:unit},...(transaction?[{store:'transactions',method:'add',value:transaction}]:[])];
        await MotoDB.commitBusinessBundle(writes,{details:'إضافة موديل هاتف وأول جهاز بأرقام Serial وIMEI داخل معاملة SQLite واحدة من شاشة إضافة المنتج.'});
        if(Array.isArray(allProducts))allProducts.push(product);
        if(Array.isArray(allUnits))allUnits.push(unit);
        if(transaction&&Array.isArray(allTransactions))allTransactions.push(transaction);
        App.logActivity('إضافة منتج وجهاز','إضافة '+brand+' — Serial: '+serial+' — IMEI: '+imei1);
      }else{
        product.id=await MotoDB.add('products',product);
        App.logActivity('إضافة منتج','إضافة المنتج '+brand+' (كود: '+product.code+')');
      }
      Promise.resolve().then(()=>App.saveAutoBackup?.()).catch(error=>console.warn('تعذر تنفيذ النسخ الاحتياطي بعد حفظ المنتج:',error));
      this.closeProductModal();
      await App.switchTab('products');
      if(options.printLabel&&window.App?.ProductLabels?.openSingle)await window.App.ProductLabels.openSingle(Number(product.id));
      return Number(product.id);
    }catch(error){console.error('Retail product save failed',error);alert('تعذر حفظ المنتج: '+(error?.message||error));return false;}
  },

  async renderProductUnitPanel(productId, category) {
    const host=document.getElementById('qisterp-product-units-panel');if(!host)return;
    const isMobile=String(category||'').toLowerCase()==='mobiles';host.hidden=!isMobile;if(!isMobile)return;
    const id=Number(productId||0),list=host.querySelector('#qisterp-product-units-list'),button=host.querySelector('#qisterp-add-model-unit'),hint=host.querySelector('#qisterp-unit-panel-hint');
    if(!id){if(button)button.disabled=true;if(hint)hint.textContent='احفظ الموديل أولًا ثم أضف أجهزته المسلسلة.';if(list)list.innerHTML='<p class="text-muted">سيتم عرض الأجهزة المسجلة بعد حفظ الموديل.</p>';return;}
    if(button){button.disabled=false;button.onclick=()=>this.addUnitForProduct(id);}
    if(hint)hint.textContent='كل جهاز يسجل كوحدة مستقلة، مع رقمَي IMEI واللون والفرع.';
    const units=(allUnits||[]).filter(unit=>Number(unit.productId)===id);
    if(list){if(!units.length){list.innerHTML='<p class="text-muted">لا توجد أجهزة مسجلة لهذا الموديل بعد.</p>';return;}
      const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
      list.innerHTML=units.map(unit=>'<div class="qisterp-product-unit-row"><div><strong>'+esc(unit.serialNumber||'بدون Serial')+'</strong><small>IMEI 1: '+esc(unit.imei1||'—')+' · IMEI 2: '+esc(unit.imei2||'—')+' · اللون: '+esc(unit.color||'—')+'</small><small>الفرع: '+esc(unit.branch||'—')+' · نوع الجهاز: '+(unit.condition==='used'?'مستعمل':'جديد')+' · الحالة: '+esc(unit.status||'—')+'</small></div><button type="button" class="btn btn-secondary btn-xs" onclick="App.Products.editUnitForProduct('+Number(unit.id)+')">تعديل الجهاز</button></div>').join('');
    }
  },
  addUnitForProduct(productId) {
    const id=Number(productId||0),product=(allProducts||[]).find(item=>Number(item.id)===id);
    if(!id||!product){alert('احفظ الموديل أولًا ثم أعد فتحه لإضافة الأجهزة.');return;}
    if(String(product.businessCategory||product.category||'').toLowerCase()!=='mobiles'){alert('إدارة Serial وIMEI مخصصة للهواتف المحمولة فقط.');return;}
    document.getElementById('product-modal')?.classList.add('hidden');this.openAddUnitModal(id);
  },
  editUnitForProduct(unitId) {
    document.getElementById('product-modal')?.classList.add('hidden');this.openEditUnitModal(Number(unitId));
  },

  async openModelCard(id) {
    const product=await MotoDB.getById('products',id);if(!product)return;
    const category=String(product.businessCategory||product.category||'').toLowerCase();
    const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const supplier=(allSuppliers||[]).find(item=>Number(item.id)===Number(product.supplierId));
    const specs=Object.entries(product.specifications||{}).filter(([,value])=>value!==''&&value!=null);
    const base=[['الشركة المصنعة',product.manufacturer],['الموديل',product.modelName||product.brand],['التخزين',product.storage],['RAM',product.ram],['حجم الشاشة',product.screenSize],['نظام التشغيل',product.os]];
    const entries=base.concat(specs.map(([key,value])=>[window.BakryRetailProductCatalog?.specLabels?.[key]||key,value])).filter(([,value])=>value!==''&&value!=null);
    const cells=entries.map(([label,value])=>'<div class="info-cell"><span>'+escape(label)+':</span><strong>'+escape(value)+'</strong></div>').join('');
    const units=(allUnits||[]).filter(unit=>Number(unit.productId)===Number(id));
    const unitRows=units.map(unit=>'<tr><td>'+escape(unit.serialNumber||'—')+'</td><td>'+escape([unit.imei1,unit.imei2].filter(Boolean).join(' / ')||'—')+'</td><td>'+escape(unit.branch||'—')+'</td><td>'+escape(unit.color||'—')+'</td><td>'+escape(unit.status||'—')+'</td></tr>').join('');
    const body='<div class="details-summary-header" style="display:flex;justify-content:space-between;align-items:center;width:100%;"><div><h2>'+escape(product.modelName||product.brand||product.productName)+'</h2><span class="badge-status success">'+escape(product.code||'—')+'</span></div><button class="btn btn-secondary btn-xs" onclick="App.closeDetailsViewer();App.Products.openEditProductModal('+Number(product.id)+')" data-permission="edit"><i class="fa-solid fa-edit"></i> تعديل المنتج</button></div>'+
      '<div class="details-info-table">'+cells+'<div class="info-cell"><span>التصنيف:</span><strong>'+escape(window.BakryBusinessProfile?.categoryLabel?.(category)||category)+'</strong></div><div class="info-cell"><span>سعر البيع:</span><strong>'+Number(product.price||0).toLocaleString('ar-EG')+' ج.م</strong></div><div class="info-cell"><span>المورد:</span><strong>'+escape(supplier?.name||'—')+'</strong></div><div class="info-cell col-span-2"><span>ملاحظات:</span><strong>'+escape(product.notes||'لا توجد ملاحظات')+'</strong></div></div>'+
      '<div class="details-section-title"><i class="fa-solid fa-barcode"></i> الوحدات والأجهزة المرتبطة ('+units.length+')</div>'+
      (units.length?'<div class="table-responsive"><table class="data-table small-table"><thead><tr><th>Serial Number</th><th>IMEI 1 / IMEI 2</th><th>الفرع</th><th>اللون</th><th>الحالة</th></tr></thead><tbody>'+unitRows+'</tbody></table></div>':'<p class="text-muted text-xs">لا توجد وحدات منفصلة لهذا المنتج؛ تتم إدارة الرصيد بالكمية.</p>');
    App.openDetailsViewer('بطاقة مواصفات المنتج',body);App.applyPermissions();
  },

  async searchUnits(keepPage=false) {
    if(!keepPage)this.unitsCurrentPage=1;
    const category=String(window.BakryBusinessProfile?.productCategory||'mobiles').toLowerCase();
    const term=String(document.getElementById('unit-search-term')?.value||'').trim().toLocaleLowerCase('ar');
    const status=document.getElementById('unit-filter-status')?.value||'all';
    const products=new Map((allProducts||[]).map(item=>[Number(item.id),item]));
    let rows=(allUnits||[]).filter(unit=>String(unit.businessCategory||products.get(Number(unit.productId))?.businessCategory||'').toLowerCase()===category);
    if(term)rows=rows.filter(unit=>{
      const product=products.get(Number(unit.productId));
      return [unit.serialNumber,unit.imei1,unit.imei2,unit.color,unit.branch,product?.brand,product?.modelName,product?.manufacturer,product?.code]
        .filter(Boolean).join(' ').toLocaleLowerCase('ar').includes(term);
    });
    const total=rows.length,available=rows.filter(unit=>unit.status==='متاح').length,sold=rows.filter(unit=>unit.status==='مباع').length;
    if(status!=='all')rows=rows.filter(unit=>unit.status===status);
    const pages=Math.max(1,Math.ceil(rows.length/this.unitsPageSize));
    this.unitsCurrentPage=Math.min(Math.max(1,this.unitsCurrentPage),pages);
    const start=(this.unitsCurrentPage-1)*this.unitsPageSize,items=rows.slice(start,start+this.unitsPageSize);
    const body=document.getElementById('units-table-body');if(!body)return;
    const table=body.closest('table');
    if(table?.querySelector('thead'))table.querySelector('thead').innerHTML='<tr><th>كود المنتج</th><th>اسم المنتج</th><th>Serial Number</th><th>IMEI 1 / IMEI 2</th><th>اللون</th><th>الفرع</th><th>المورد</th><th>الحالة</th><th>إجراءات</th></tr>';
    const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    body.replaceChildren();
    if(!items.length)body.innerHTML='<tr><td colspan="9" class="text-center text-muted">لا توجد أجهزة أو وحدات مطابقة.</td></tr>';
    for(const unit of items){
      const product=products.get(Number(unit.productId)),supplier=(allSuppliers||[]).find(row=>Number(row.id)===Number(unit.supplierId||product?.supplierId));
      const row=document.createElement('tr');
      row.innerHTML='<td>'+esc(product?.code||'—')+'</td><td><strong>'+esc(product?.modelName||product?.brand||product?.productName||'منتج')+'</strong></td><td>'+esc(unit.serialNumber||'—')+'</td><td>'+esc([unit.imei1,unit.imei2].filter(Boolean).join(' / ')||'—')+'</td><td>'+esc(unit.color||'—')+'</td><td>'+esc(unit.branch||'—')+'</td><td>'+esc(supplier?.name||'—')+'</td><td><span class="badge-status '+(unit.status==='متاح'?'success':'danger')+'">'+esc(unit.status||'—')+'</span></td><td class="actions-col"><div class="action-buttons"><button class="btn btn-secondary btn-icon-only" onclick="App.Products.openEditUnitModal('+Number(unit.id)+')" title="تعديل الوحدة"><i class="fa-solid fa-edit"></i></button><button class="btn btn-secondary btn-icon-only" onclick="App.Products.openTransferUnitModal('+Number(unit.id)+')" title="نقل الوحدة"><i class="fa-solid fa-right-left"></i></button><button class="btn btn-danger btn-icon-only" onclick="App.Products.deleteUnit('+Number(unit.id)+')" title="حذف الوحدة"><i class="fa-solid fa-trash"></i></button></div></td>';
      body.append(row);
    }
    const info=document.getElementById('units-pagination-info');
    if(info)info.textContent='عرض '+(items.length?start+1:0)+'-'+Math.min(start+items.length,rows.length)+' من '+rows.length+' | إجمالي '+total+' (متاح '+available+' — مباع '+sold+')';
    const prev=document.getElementById('units-btn-prev'),next=document.getElementById('units-btn-next');
    if(prev)prev.disabled=this.unitsCurrentPage<=1;if(next)next.disabled=this.unitsCurrentPage>=pages;
    App.applyPermissions();
  },

  openAddUnitModal(productId=null) {
    const form=document.getElementById('unit-form');if(form)form.reset();
    const linkedProduct=productId?(allProducts||[]).find(item=>Number(item.id)===Number(productId)):null;
    const category=String(linkedProduct?.businessCategory||linkedProduct?.category||window.BakryBusinessProfile?.productCategory||'mobiles').toLowerCase();
    if(category!=='mobiles'){
      alert('هذا القسم يُدار برصيد الكمية. تسجيل Serial وIMEI مخصص للهواتف فقط.');
      return;
    }
    const select=document.getElementById('unit-prod-id');select.replaceChildren(new Option('-- اختر المنتج المرتبط --',''));
    (allProducts||[]).filter(item=>String(item.businessCategory||item.category||'').toLowerCase()===category).forEach(item=>{
      const option=new Option((item.manufacturer?item.manufacturer+' — ':'')+(item.modelName||item.brand||item.productName||item.code),String(item.id));
      option.dataset.businessCategory=category;select.add(option);
    });
    document.getElementById('unit-id').value='';
    window.BakryBusinessProfile?.ensureMobileUnitFields?.();
    const suppliers=document.getElementById('unit-supplier-id');
    if(suppliers){suppliers.replaceChildren(new Option('-- اختر المورد (اختياري) --',''));(allSuppliers||[]).forEach(item=>suppliers.add(new Option(item.name,String(item.id))));}
    const branch=document.getElementById('unit-branch');
    if(branch){branch.replaceChildren(new Option('-- اختر الفرع --',''));(BRANCHES||[]).forEach(item=>branch.add(new Option(item,item)));}
    if(linkedProduct){select.value=String(linkedProduct.id);this.onUnitProductChange(linkedProduct.id);}
    document.getElementById('unit-modal-title').textContent='إضافة جهاز أو وحدة إلى المخزون';
    document.getElementById('unit-modal')?.classList.remove('hidden');
  },

  onUnitProductChange(productId) {
    const product=(allProducts||[]).find(item=>Number(item.id)===Number(productId));
    const category=String(product?.businessCategory||product?.category||'').toLowerCase();
    document.getElementById('mobile-unit-identifiers')?.querySelectorAll('#unit-imei1,#unit-imei2').forEach(node=>{
      const group=node.closest('.form-group');if(group)group.hidden=category!=='mobiles';
    });
  },

  async saveUnit(event) {
    event.preventDefault();
    const id=Number(document.getElementById('unit-id')?.value||0);
    const productId=Number(document.getElementById('unit-prod-id')?.value||0);
    const product=(allProducts||[]).find(item=>Number(item.id)===productId);
    if(!product){alert('اختر منتجًا صحيحًا من المخزون.');return;}
    const category=String(product.businessCategory||product.category||'').toLowerCase();
    const branch=String(document.getElementById('unit-branch')?.value||'').trim();
    if(!branch){alert('اختر فرع تواجد المنتج.');return;}
    const serial=String(document.getElementById('unit-serial-number')?.value||'').trim();
    const normalizeImei=value=>String(value||'').replace(/[٠-٩۰-۹]/g,ch=>{const code=ch.charCodeAt(0);return String(code>=0x06f0&&code<=0x06f9?code-0x06f0:code-0x0660);}).replace(/[^0-9]/g,'').slice(0,15);
    const imei1=normalizeImei(document.getElementById('unit-imei1')?.value);
    const imei2=normalizeImei(document.getElementById('unit-imei2')?.value);
    const validImei=value=>{
      if(!/^\d{15}$/.test(value))return false;let sum=0;
      for(let i=value.length-1,parity=0;i>=0;i--,parity++){let digit=Number(value[i]);if(parity%2){digit*=2;if(digit>9)digit-=9;}sum+=digit;}
      return sum%10===0;
    };
    if(category==='mobiles'){
      if(!serial){alert('أدخل الرقم التسلسلي Serial Number للهاتف.');return;}
      if(!validImei(imei1)){alert('أدخل IMEI 1 صحيحًا مكونًا من 15 رقمًا.');return;}
      if(imei2&&!validImei(imei2)){alert('IMEI 2 غير صحيح.');return;}
    }
    if(imei2&&imei1===imei2){alert('IMEI 1 وIMEI 2 لا يمكن أن يكونا متطابقين.');return;}
    const duplicate=(allUnits||[]).find(unit=>Number(unit.id)!==id&&(
      (serial&&String(unit.serialNumber||'').trim().toLowerCase()===serial.toLowerCase())||
      (imei1&&[unit.imei1,unit.imei2].includes(imei1))||(imei2&&[unit.imei1,unit.imei2].includes(imei2))
    ));
    if(duplicate){alert('الرقم التسلسلي أو IMEI موجود بالفعل على وحدة أخرى.');return;}
    const supplierId=Number(document.getElementById('unit-supplier-id')?.value||0)||null;
    const unit={
      productId,businessCategory:category,branch,branchUuid:window.BakryBranchIdentity?.uuidForName(branch)||null,
      serialNumber:serial,imei1,imei2,color:String(document.getElementById('unit-color')?.value||'').trim(),
      condition:String(document.getElementById('unit-condition')?.value||'new'),cost:Math.max(0,Number(document.getElementById('unit-cost')?.value||0)),supplierId,status:'متاح'
    };
    try{
      if(id){
        const previous=await MotoDB.getById('units',id);if(!previous)throw new Error('الوحدة غير موجودة.');
        unit.id=id;unit.status=previous.status;unit.soldPrice=previous.soldPrice;unit.soldDate=previous.soldDate;
        if(window.BakryGlobalDataConsistency){const result=await BakryGlobalDataConsistency.saveMaster('units',unit);if(result?.cancelled)return;}
        else await MotoDB.update('units',unit);
        const cachedIndex=(allUnits||[]).findIndex(row=>Number(row.id)===id);
        if(cachedIndex>=0)allUnits[cachedIndex]={...allUnits[cachedIndex],...unit};
        App.logActivity('تعديل وحدة مخزنية','تعديل الوحدة '+(serial||imei1||id));
      }else{
        const unitId=Number(MotoDB.makeCloudLocalId());
        unit.id=unitId;unit._cloudUuid=MotoDB.makeRecordUuid();unit._cloudRevision=0;
        const txCode=await MotoDB.generateNextTxCode(),now=new Date();
        const stamp=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
        const transaction={id:Number(MotoDB.makeCloudLocalId()),_cloudUuid:MotoDB.makeRecordUuid(),_cloudRevision:0,code:txCode,date:stamp,type:'صرف',category:'شراء بضاعة',amount:unit.cost,description:'إضافة '+(product.brand||product.modelName||'منتج')+' إلى المخزون'+(serial?' — Serial: '+serial:'')+(imei1?' — IMEI: '+imei1:'')+' للفرع ('+branch+')',refId:unitId,user:currentRole==='admin'?'Admin':'موظف حسابات'};
        await MotoDB.commitBusinessBundle([{store:'units',method:'add',value:unit},{store:'transactions',method:'add',value:transaction}],{details:'إضافة جهاز فعلي وحركة تكلفة الشراء في معاملة SQLite واحدة.'});
        if(Array.isArray(allUnits))allUnits.push(unit);
        if(Array.isArray(allTransactions))allTransactions.push(transaction);
        App.logActivity('إضافة وحدة مخزنية','إضافة '+(product.brand||product.modelName||'منتج')+' ('+(serial||imei1||unitId)+')');
      }
      Promise.resolve().then(()=>App.saveAutoBackup?.()).catch(error=>console.warn('تعذر تنفيذ النسخ الاحتياطي بعد حفظ الجهاز:',error));this.closeUnitModal();await App.switchTab('products');this.switchSubTab('units');
    }catch(error){console.error('Save unit failed',error);alert('تعذر حفظ الوحدة: '+(error?.message||error));}
  },

  async openEditUnitModal(id) {
    const unit=(allUnits||[]).find(row=>Number(row.id)===Number(id))||await MotoDB.getById('units',id);if(!unit)return;
    this.openAddUnitModal(unit.productId);
    document.getElementById('unit-id').value=unit.id;
    document.getElementById('unit-prod-id').value=String(unit.productId);
    document.getElementById('unit-branch').value=unit.branch||'';
    document.getElementById('unit-color').value=unit.color||'';
    document.getElementById('unit-cost').value=unit.cost??'';
    document.getElementById('unit-serial-number').value=unit.serialNumber||'';
    document.getElementById('unit-imei1').value=unit.imei1||'';
    document.getElementById('unit-imei2').value=unit.imei2||'';
    const conditionField=document.getElementById('unit-condition');if(conditionField)conditionField.value=unit.condition||'new';
    document.getElementById('unit-supplier-id').value=String(unit.supplierId||'');
    this.onUnitProductChange(unit.productId);
    document.getElementById('unit-modal-title').textContent='تعديل بيانات جهاز أو وحدة';
    document.getElementById('unit-modal').classList.remove('hidden');
  },

  async deleteUnit(id) {
    const unit=await MotoDB.getById('units',id);if(!unit)return;
    if(!await BakryDialogs.confirm('هل تريد حذف هذه الوحدة من المخزون؟'))return;
    if(unit.status==='مباع'){
      const sales=await MotoDB.getAll('sales');
      if(sales.some(sale=>Number(sale.unitId)===Number(id))){alert('لا يمكن حذف وحدة مرتبطة بفاتورة بيع محفوظة.');return;}
    }
    try{
      await MotoDB.delete('units',id);
      App.logActivity('حذف وحدة مخزنية','حذف الوحدة '+(unit.serialNumber||unit.imei1||id));
      await App.saveAutoBackup();await App.switchTab('products');this.switchSubTab('units');
    }catch(error){alert('تعذر حذف الوحدة: '+(error?.message||error));}
  }
});

