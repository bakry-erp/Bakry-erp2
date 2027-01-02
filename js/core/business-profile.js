/* Multi-activity business profile and isolated SQLite database identity. */
(() => {
  'use strict';

  const STORAGE_KEY = 'bakry2_business_profile_v1';
  const ACTIVITY_OPTIONS = Object.freeze([
    { id: 'mobiles', label: 'هواتف محمولة', icon: 'fa-mobile-screen-button' },
    { id: 'accessories', label: 'إكسسوارات', icon: 'fa-headphones' },
    { id: 'homeware', label: 'أجهزة كهربائية ومنزلية', icon: 'fa-plug' },
    { id: 'airpods', label: 'سماعات وإيربودز', icon: 'fa-headphones' }
  ]);
  const SALE_MODES = Object.freeze([
    { id: 'cashier', label: 'كاشير وبيع نقدي', description: 'شاشة نقطة بيع ومخزون وفواتير نقدية.' },
    { id: 'installment', label: 'معرض وبيع بالتقسيط', description: 'العملاء والعقود والأقساط والضامنين والتحصيل.' }
  ]);
  const RETAIL_ACTIVITY_IDS = Object.freeze(['mobiles', 'accessories', 'homeware', 'airpods']);
  const RETAIL_ACTIVITY_OPTIONS = Object.freeze(ACTIVITY_OPTIONS.filter(item => RETAIL_ACTIVITY_IDS.includes(item.id)));
  const VALID_ACTIVITIES = new Set([...RETAIL_ACTIVITY_IDS, 'clothing', 'gifts', 'general', 'motorcycles']);
  const LEGACY_DATABASE_NAME = 'bakry_erp2_clean_local_v1.sqlite';

  function normalizeActivities(value) {
    const values = Array.isArray(value) ? value : ['mobiles', 'accessories'];
    const clean = [...new Set(values.map(item => String(item || '').trim().toLowerCase()).filter(item => VALID_ACTIVITIES.has(item)))].sort();
    if (clean.includes('motorcycles')) return ['motorcycles'];
    return clean;
  }
  function slug(profile) {
    const categories = normalizeActivities(profile.activities).join('_');
    const mode = SALE_MODES.some(item => item.id === profile.saleMode) ? profile.saleMode : 'cashier';
    return (categories + '_' + mode).replace(/[^a-z0-9_-]/g, '_').slice(0, 72);
  }
  function normalizeProfile(value) {
    const source = value && typeof value === 'object' ? value : {};
    const activities = normalizeActivities(source.activities);
    const saleMode = SALE_MODES.some(item => item.id === source.saleMode) ? source.saleMode : 'cashier';
    const id = slug({ activities, saleMode });
    const configured = source.configured === true;
    // Keep the original motorcycle database as its own activity profile. This
    // preserves historical records and lets the user return to them later.
    const useLegacyDatabase = activities.length === 1
      && activities[0] === 'motorcycles'
      && saleMode === 'installment';
    return Object.freeze({
      id,
      activities: Object.freeze(activities),
      saleMode,
      databaseName: useLegacyDatabase ? LEGACY_DATABASE_NAME : `bakry_erp2_activity_${id}.sqlite`,
      configured,
      useLegacyDatabase,
      updatedAt: String(source.updatedAt || '')
    });
  }
  function readStoredProfile() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return normalizeProfile({
        activities: ['general'],
        saleMode: 'cashier',
        configured: false,
        useLegacyDatabase: false
      });
      return normalizeProfile(JSON.parse(stored));
    } catch (_) {
      return normalizeProfile({
        activities: ['general'],
        saleMode: 'cashier',
        configured: false,
        useLegacyDatabase: false
      });
    }
  }

  // Keep the persisted SQLite filename/profile identity untouched. The retail UI
  // is fixed to the four requested product families and installment workflow.
  // This avoids opening a new empty database or changing an existing profile binding.
  const persistedDatabaseIdentity = readStoredProfile();
  let profile = Object.freeze({
    ...persistedDatabaseIdentity,
    activities: Object.freeze([...RETAIL_ACTIVITY_IDS])
  });
  let activeProductCategory = 'mobiles';
  const api = {
    version: '1.0.0',
    storageKey: STORAGE_KEY,
    activities: RETAIL_ACTIVITY_OPTIONS,
    saleModes: Object.freeze([]),
    get current() { return profile; },
    get databaseName() { return profile.databaseName; },
    get isMotorcycle() { return profile.activities.includes('motorcycles'); },
    get isCashier() { return false; },
    get isInstallment() { return true; },
    get productCategory() { return activeProductCategory; },
    hasActivity(id) { return profile.activities.includes(String(id)); },
    categoryLabel(id) { return ACTIVITY_OPTIONS.find(item => item.id === id)?.label || 'منتجات'; },
    getFormSnapshot() { return { activities: [...RETAIL_ACTIVITY_IDS], saleMode: 'installment' }; },
    isBusinessDatabaseName(name) { return /^bakry_erp2_activity_[a-z0-9_-]{1,72}\.sqlite$/i.test(String(name || '')); },
    _setText(node, value) {
      if (node && node.textContent !== String(value)) node.textContent = String(value);
    },
    _setHTML(node, value) {
      if (node && node.innerHTML !== String(value)) node.innerHTML = String(value);
    },

    apply() {
      const root = document.documentElement;
      root.dataset.businessActivities = profile.activities.join(',');
      root.dataset.saleMode = this.isInstallment ? 'installment' : 'cashier';
      root.dataset.motorcycle = this.isMotorcycle ? 'true' : 'false';
      document.body?.setAttribute('data-business-activities', profile.activities.join(','));
      document.body?.setAttribute('data-sale-mode', this.isInstallment ? 'installment' : 'cashier');
      this._applyNavigation();
      this._applyBranding();
      this._applyCategoryLabels();
      this.renderActivityProductTabs();
      this.ensureProductFields();
      this.ensureMobileUnitFields();
      this.ensureEditSaleDeviceFields();
    },

    _applyNavigation() {
      const installmentPages=['customers','guarantors','installments','calculator','defaults','customer-credit','guarantor-risk','unclassified-customers','six-month-audit','fully-paid-customers'];
      installmentPages.forEach(id=>{
        const menu=document.querySelector('.menu-item[data-tab="'+id+'"]')||document.getElementById('menu-'+id);
        const page=document.getElementById(id+'-page');
        if(menu)menu.hidden=false;
        if(page)page.hidden=false;
      });
      const salesMenu=document.querySelector('.menu-item[data-tab="sales"]');
      const salesPage=document.getElementById('sales-page');
      if(salesMenu){salesMenu.hidden=false;this._setText(salesMenu.querySelector('span'),'المبيعات والعقود والفواتير');}
      if(salesPage)salesPage.hidden=false;
      const productsMenu=document.querySelector('.menu-item[data-tab="products"] span');
      this._setText(productsMenu,'المنتجات والمخزون');
      const unitsTab=document.querySelector('#products-page [data-subtab="units"]');
      this._setText(unitsTab,'الأجهزة والأرقام التسلسلية');
      const customersMenu=document.querySelector('.menu-item[data-tab="customers"] span');
      this._setText(customersMenu,'عملاء العقود');
      const saleTitle=document.querySelector('#sales-page .page-title-row h1');
      this._setText(saleTitle,'المبيعات والعقود والفواتير');
      const productSelect=document.getElementById('sale-product-select');
      if(productSelect?.options?.length)productSelect.options[0].textContent='-- اختر المنتج من المخزون --';
      const unitSelect=document.getElementById('sale-unit-select');
      if(unitSelect?.options?.length)unitSelect.options[0].textContent='-- اختر الوحدة المتاحة (Serial / IMEI) --';
    },

    _hideElement(element) {
      if (!element || element.dataset.bpVisibilityManaged === '1') return;
      element.dataset.bpVisibilityManaged = '1';
      element.dataset.bpPreviousDisplay = element.style.display || '';
      element.hidden = true;
      element.setAttribute('aria-hidden', 'true');
    },
    _showElement(element) {
      if (!element || element.dataset.bpVisibilityManaged !== '1') return;
      element.hidden = false;
      element.removeAttribute('aria-hidden');
      element.style.display = element.dataset.bpPreviousDisplay || '';
      delete element.dataset.bpVisibilityManaged;
      delete element.dataset.bpPreviousDisplay;
    },
    _applyBranding() {
      const brand = document.getElementById('sidebar-brand-name');
      if (brand && !brand.dataset.customName) this._setText(brand.querySelector('span'), 'منشأتك التجارية');
      const loginTitle = document.querySelector('#login-overlay .login-header h2');
      if (loginTitle && /Bakry ERP|معرض البكري/i.test(loginTitle.textContent)) this._setText(loginTitle, 'نظام إدارة المنشأة');
      const demo = document.querySelector('#demo-mode-banner span');
      this._setText(demo, 'نظام إدارة المنشأة');
      const title = document.querySelector('#dashboard-page .page-title-row h1');
      if (title && !this.isMotorcycle) this._setText(title, 'لوحة تحكم المنشأة');
    },

    _applyCategoryLabels() {
      this._setText(document.querySelector('#products-page .page-title-row h1'),'المنتجات والمخزون');
      const add=document.querySelector('#products-page .page-title-row .btn-primary');
      if(add)this._setHTML(add,'<i class="fa-solid fa-plus-circle"></i> إضافة منتج للمخزون');
      this._setText(document.querySelector('#products-page [data-subtab="models"]'),'المنتجات والموديلات');
      const unitSearch=document.getElementById('unit-search-term');
      if(unitSearch)unitSearch.placeholder='ابحث باسم المنتج أو الكود أو Serial أو IMEI أو اللون...';
      const globalSearch=document.getElementById('global-search');
      if(globalSearch)globalSearch.placeholder='بحث بالعميل أو الضامن أو الرقم القومي أو المنتج أو الكود أو Serial / IMEI...';
      const lookup=document.getElementById('sale-unit-lookup-search');
      if(lookup)lookup.placeholder='ابحث باسم المنتج أو كود المنتج أو Serial أو IMEI...';
      const subtitle=document.querySelector('#login-overlay .login-header p');
      this._setText(subtitle,'نظام إدارة المعرض والمبيعات والمخزون والتقسيط');
    },

    renderActivityProductTabs() {
      const page = document.getElementById('products-page');
      const titleRow = page?.querySelector('.page-title-row');
      if (!page || !titleRow) return;
      let host = document.getElementById('activity-product-tabs');
      if (!host) {
        host = document.createElement('div');
        host.id = 'activity-product-tabs';
        host.className = 'activity-product-tabs';
        titleRow.after(host);
      }
      if (!profile.activities.includes(activeProductCategory)) {
        activeProductCategory = profile.activities[0] || 'general';
      }
      const signature = profile.activities.join('|');
      if (host.dataset.activitySignature !== signature) {
        host.replaceChildren();
        profile.activities.forEach(id => {
          const item = ACTIVITY_OPTIONS.find(option => option.id === id);
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'activity-product-tab';
          button.dataset.activityCategory = id;
          button.textContent = item?.label || id;
          button.addEventListener('click', () => this.setProductCategory(id));
          host.append(button);
        });
        host.dataset.activitySignature = signature;
      }
      host.hidden = profile.activities.length < 2;
      host.querySelectorAll('[data-activity-category]').forEach(button => {
        const active = button.dataset.activityCategory === activeProductCategory;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      const categoryLabel = document.getElementById('products-active-category-label');
      this._setText(categoryLabel, this.categoryLabel(activeProductCategory));
    },
    setProductCategory(categoryId) {
      const id = String(categoryId || '').trim().toLowerCase();
      if (!profile.activities.includes(id)) return false;
      if (activeProductCategory === id) return true;
      activeProductCategory = id;
      this.renderActivityProductTabs();
      const productsPage = document.getElementById('products-page');
      if (productsPage?.classList.contains('active')) {
        const products = window.App?.Products;
        if (products) {
          products.modelsCurrentPage = 1;
          products.unitsCurrentPage = 1;
          products.searchModels?.();
          products.searchUnits?.();
        }
      }
      const saleProduct = document.getElementById('sale-product-select');
      if (saleProduct && document.getElementById('sales-page')?.classList.contains('active')) {
        window.App?.Sales?.render?.();
      }
      return true;
    },

    async filterProducts(products) {
      const rows=Array.isArray(products)?products:[];
      return rows.filter(product=>RETAIL_ACTIVITY_IDS.includes(String(product.businessCategory||product.category||'').trim().toLowerCase()));
    },

    syncProductBranchDropdown(preserveSelection = true) {
      const branch = document.getElementById('prod-unit-branch');
      if (!branch) return 0;
      const selected = preserveSelection ? String(branch.value || '') : '';
      const names = Array.isArray(BRANCHES)
        ? [...new Set(BRANCHES.map(name => String(name || '').trim()).filter(Boolean))]
        : [];
      branch.replaceChildren(new Option(names.length ? 'اختر الفرع' : 'أضف فرعاً من الإعدادات أولاً', ''));
      names.forEach(name => branch.add(new Option(name, name)));
      if (selected && names.includes(selected)) branch.value = selected;
      branch.dataset.optionsReady = '1';
      return names.length;
    },

    ensureProductFields() {
      const form=document.getElementById('product-form');
      const brandInput=document.getElementById('prod-brand');
      const brandGroup=brandInput?.closest('.form-group');
      if(!form||!brandGroup)return;
      let categoryHost=form.querySelector('#prod-business-category-wrap');
      if(!categoryHost){
        categoryHost=document.createElement('div');categoryHost.id='prod-business-category-wrap';categoryHost.className='form-group';
        categoryHost.innerHTML='<label for="prod-business-category">فئة المنتج</label><select id="prod-business-category" class="form-control"></select>';
        brandGroup.after(categoryHost);
      }
      const categorySelect=categoryHost.querySelector('#prod-business-category');
      if(categorySelect&&categorySelect.dataset.retailCategories!==RETAIL_ACTIVITY_IDS.join('|')){
        const current=categorySelect.value;categorySelect.replaceChildren();
        RETAIL_ACTIVITY_OPTIONS.forEach(item=>categorySelect.add(new Option(item.label,item.id)));
        categorySelect.dataset.retailCategories=RETAIL_ACTIVITY_IDS.join('|');
        categorySelect.value=RETAIL_ACTIVITY_IDS.includes(current)?current:activeProductCategory;
      }
      let mobileHost=form.querySelector('#mobile-product-model-fields');
      if(!mobileHost){
        mobileHost=document.createElement('div');mobileHost.id='mobile-product-model-fields';
        mobileHost.className='form-grid col-span-2 qisterp-field-section qisterp-mobile-core-fields';
        mobileHost.innerHTML='<div class="form-group"><label for="prod-manufacturer">الشركة المصنعة / الماركة</label><input id="prod-manufacturer" type="text" maxlength="120" placeholder="Apple / Samsung / Xiaomi..."></div><div class="form-group"><label for="prod-model-name">اسم الموديل</label><input id="prod-model-name" type="text" maxlength="160" placeholder="اسم موديل الهاتف"></div>';
        categoryHost.after(mobileHost);
      }
      let catalogHost=form.querySelector('#retail-product-catalog-wrap');
      if(!catalogHost){
        catalogHost=document.createElement('div');catalogHost.id='retail-product-catalog-wrap';catalogHost.className='form-grid col-span-2 qisterp-field-section';
        catalogHost.innerHTML='<div class="form-group"><label for="retail-catalog-manufacturer">الشركة / الماركة من المكتبة المحلية</label><select id="retail-catalog-manufacturer" class="form-control"><option value="">اختر الشركة (اختياري)</option></select></div><div class="form-group"><label for="retail-product-model-catalog-select">الموديل الجاهز</label><select id="retail-product-model-catalog-select" class="form-control" disabled><option value="">اختر الشركة أولًا أو أدخل الموديل يدويًا</option></select></div><small class="text-muted col-span-2">يمكن إدخال بيانات الموديل يدويًا دون الاعتماد على المكتبة.</small>';
        mobileHost.after(catalogHost);
      }
      let stockHost=form.querySelector('#product-stock-quantity-wrap');
      if(!stockHost){
        stockHost=document.createElement('div');stockHost.id='product-stock-quantity-wrap';stockHost.className='form-group qisterp-stock-field';
        stockHost.innerHTML='<label for="prod-stock-quantity">رصيد المخزون الحالي (الكمية)</label><input id="prod-stock-quantity" type="number" min="0" step="1" value="0" class="form-control"><small class="text-muted">يُستخدم للأصناف التي تُدار بالكميات.</small>';
        catalogHost.after(stockHost);
      }
      let categoryFieldsHost=form.querySelector('#retail-category-fields');
      if(!categoryFieldsHost){
        categoryFieldsHost=document.createElement('section');categoryFieldsHost.id='retail-category-fields';categoryFieldsHost.className='qisterp-field-section col-span-2';
        categoryFieldsHost.innerHTML='<div class="qisterp-section-heading"><strong>بيانات الصنف</strong><small>تظهر الحقول المناسبة للفئة المختارة فقط.</small></div><div id="retail-category-fields-grid" class="qisterp-category-fields-grid"></div>';
        stockHost.after(categoryFieldsHost);
      }
      let deviceHost=form.querySelector('#qisterp-new-mobile-unit');
      if(!deviceHost){
        deviceHost=document.createElement('section');deviceHost.id='qisterp-new-mobile-unit';deviceHost.className='qisterp-field-section col-span-2';
        deviceHost.innerHTML='<div class="qisterp-section-heading"><strong>بيانات الجهاز المضاف للمخزون</strong><small>أدخل بيانات أول هاتف في نفس عملية إضافة المنتج.</small></div><div class="qisterp-inline-device-grid"><div class="form-group"><label for="prod-unit-serial">Serial Number</label><input id="prod-unit-serial" type="text" maxlength="120" dir="ltr" autocomplete="off" placeholder="Serial Number"></div><div class="form-group"><label for="prod-unit-imei1">IMEI 1</label><input id="prod-unit-imei1" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="15 digits"></div><div class="form-group"><label for="prod-unit-imei2">IMEI 2 (اختياري)</label><input id="prod-unit-imei2" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="15 digits (optional)"></div><div class="form-group"><label for="prod-unit-branch">فرع تواجد الجهاز</label><select id="prod-unit-branch" class="form-control"><option value="">اختر الفرع</option></select></div><div class="form-group"><label for="prod-unit-color">اللون</label><input id="prod-unit-color" type="text" maxlength="60" placeholder="اختياري"></div><div class="form-group"><label for="prod-unit-condition">حالة الهاتف</label><select id="prod-unit-condition"><option value="new">جديد</option><option value="used">مستعمل</option></select></div><div class="form-group"><label for="prod-unit-cost">تكلفة شراء الجهاز (ج.م)</label><input id="prod-unit-cost" type="number" min="0" step="0.01" value="0"></div></div>';
        categoryFieldsHost.after(deviceHost);
      }
      let productUnitsHost=form.querySelector('#qisterp-product-units-panel');
      if(!productUnitsHost){
        productUnitsHost=document.createElement('section');productUnitsHost.id='qisterp-product-units-panel';
        productUnitsHost.className='qisterp-product-units-panel col-span-2';
        productUnitsHost.innerHTML='<div class="qisterp-section-heading"><strong>الأجهزة المرتبطة بهذا الموديل</strong><small>بعد تسجيل أول هاتف مع الموديل، يمكنك إضافة أجهزة أخرى بأرقام مستقلة.</small></div><div class="qisterp-unit-panel-actions"><button id="qisterp-add-model-unit" type="button" class="btn btn-secondary btn-sm">إضافة جهاز آخر</button><span id="qisterp-unit-panel-hint" class="text-muted"></span></div><div id="qisterp-product-units-list" class="qisterp-product-units-list"></div>';
        deviceHost.after(productUnitsHost);
        productUnitsHost.querySelector('#qisterp-add-model-unit')?.addEventListener('click',()=>window.App?.Products?.addUnitForProduct?.(document.getElementById('prod-id')?.value));
      }
      const categoryFieldsSchema={
        accessories:[['accessoryType','نوع الإكسسوار'],['compatibility','التوافق مع الأجهزة'],['material','الخامة'],['output','نوع/منفذ التوصيل'],['warranty','الضمان']],
        homeware:[['applianceType','نوع الجهاز'],['capacity','السعة'],['power','القدرة الكهربائية'],['voltage','الجهد الكهربائي'],['energyRating','كفاءة الطاقة'],['warranty','الضمان']],
        airpods:[['connection','نوع الاتصال'],['bluetooth','إصدار Bluetooth'],['batteryLife','عمر البطارية'],['chargingCase','علبة الشحن'],['noiseCancellation','عزل الضوضاء'],['microphone','الميكروفون'],['compatibility','التوافق'],['warranty','الضمان']]
      };
      const maker=catalogHost.querySelector('#retail-catalog-manufacturer');
      const model=catalogHost.querySelector('#retail-product-model-catalog-select');
      const fillCatalog=()=>{
        if(!maker||!model)return;
        const category=categorySelect?.value||activeProductCategory,previousMaker=maker.value,previousModel=model.value;
        maker.replaceChildren(new Option('-- اختر الشركة / الماركة (اختياري) --',''));
        (window.BakryRetailProductCatalog?.manufacturers(category)||[]).forEach(name=>maker.add(new Option(name,name)));
        maker.value=Array.from(maker.options).some(option=>option.value===previousMaker)?previousMaker:'';
        model.replaceChildren(new Option('-- اختر الموديل أو أدخله يدويًا --',''));
        if(maker.value){
          (window.BakryRetailProductCatalog?.listByManufacturer(category,maker.value)||[]).forEach(item=>model.add(new Option(item.modelName,item.id)));
          model.disabled=false;model.value=Array.from(model.options).some(option=>option.value===previousModel)?previousModel:'';
        }else model.disabled=true;
      };
      if(maker&&maker.dataset.retailBound!=='1'){
        maker.addEventListener('change',()=>{
          const category=categorySelect?.value||activeProductCategory;
          model.replaceChildren(new Option('-- اختر الموديل أو أدخله يدويًا --',''));
          (window.BakryRetailProductCatalog?.listByManufacturer(category,maker.value)||[]).forEach(item=>model.add(new Option(item.modelName,item.id)));
          model.disabled=!maker.value;
        });
        model.addEventListener('change',()=>{if(model.value)window.BakryRetailProductCatalog?.applyToForm(model.value,form);});
        maker.dataset.retailBound='1';
      }
      this.syncProductBranchDropdown(true);
      [document.getElementById('prod-unit-imei1'),document.getElementById('prod-unit-imei2')].filter(Boolean).forEach(input=>{
        if(input.dataset.qisterpImeiReady==='1')return;
        input.addEventListener('input',()=>{
          const value=String(input.value||'').replace(/[٠-٩۰-۹]/g,ch=>{const code=ch.charCodeAt(0);return String(code>=0x06f0&&code<=0x06f9?code-0x06f0:code-0x0660);}).replace(/[^0-9]/g,'').slice(0,15);
          if(input.value!==value)input.value=value;
        });
        input.dataset.qisterpImeiReady='1';
      });
      const update=()=>{
        const category=categorySelect?.value||activeProductCategory,isMobile=category==='mobiles';
        const editing=Boolean(String(document.getElementById('prod-id')?.value||'').trim());
        if(brandGroup)brandGroup.hidden=isMobile;
        if(brandInput){brandInput.required=!isMobile;brandInput.placeholder='اسم المنتج أو الموديل';}
        mobileHost.hidden=!isMobile;catalogHost.hidden=!isMobile;stockHost.hidden=isMobile;
        categoryFieldsHost.hidden=isMobile||!(categoryFieldsSchema[category]||[]).length;
        deviceHost.hidden=!isMobile||editing;
        window.App?.Products?.renderProductUnitPanel?.(document.getElementById('prod-id')?.value,category);
        productUnitsHost.hidden=!isMobile||!editing;
        const fields=categoryFieldsSchema[category]||[],grid=categoryFieldsHost.querySelector('#retail-category-fields-grid');
        const signature=category+':'+fields.map(item=>item[0]).join('|');
        if(grid&&categoryFieldsHost.dataset.retailSchema!==signature){
          grid.replaceChildren();
          fields.forEach(([key,label])=>{
            const group=document.createElement('div');group.className='form-group';
            const caption=document.createElement('label');caption.htmlFor='prod-spec-'+key;caption.textContent=label;
            const input=document.createElement('input');input.type='text';input.id='prod-spec-'+key;input.maxLength=160;input.placeholder='أدخل '+label;
            group.append(caption,input);grid.append(group);
          });
          categoryFieldsHost.dataset.retailSchema=signature;
        }
        fillCatalog();
      };
      if(categorySelect&&categorySelect.dataset.retailBound!=='1'){categorySelect.addEventListener('change',()=>{activeProductCategory=categorySelect.value;update();});categorySelect.dataset.retailBound='1';}
      update();
    },

    ensureMobileUnitFields() {
      const form=document.getElementById('unit-form');
      const colorGroup=document.getElementById('unit-color')?.closest('.form-group');
      if(!form||!colorGroup)return;
      let host=form.querySelector('#mobile-unit-identifiers');
      if(!host){
        host=document.createElement('div');host.id='mobile-unit-identifiers';host.className='form-grid';
        host.innerHTML=
          '<div class="form-group"><label for="unit-serial-number">Serial Number</label><input id="unit-serial-number" type="text" maxlength="120" dir="ltr" autocomplete="off" placeholder="Serial Number"></div>'+
          '<div class="form-group"><label for="unit-imei1">IMEI 1</label><input id="unit-imei1" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="IMEI 1"></div>'+
          '<div class="form-group"><label for="unit-imei2">IMEI 2 (اختياري)</label><input id="unit-imei2" type="text" maxlength="15" minlength="15" pattern="[0-9]{15}" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="IMEI 2"></div>'+
          '<div class="form-group"><label for="unit-condition">حالة الهاتف</label><select id="unit-condition"><option value="new">جديد</option><option value="used">مستعمل</option></select></div>';
        colorGroup.parentNode?.insertBefore(host,colorGroup.nextSibling);
      }
      const select=document.getElementById('unit-prod-id');
      const update=()=>{
        const category=String(select?.selectedOptions?.[0]?.dataset?.businessCategory||'').toLowerCase();
        const mobile=category==='mobiles';
        const serial=host.querySelector('#unit-serial-number');
        const imei1=host.querySelector('#unit-imei1'),imei2=host.querySelector('#unit-imei2'),condition=host.querySelector('#unit-condition');
        host.hidden=!mobile;
        host.setAttribute('aria-hidden',String(!mobile));
        if(serial){serial.required=mobile;serial.maxLength=120;}
        if(imei1){imei1.closest('.form-group').hidden=!mobile;imei1.required=mobile;imei1.maxLength=15;imei1.minLength=15;imei1.setAttribute('maxlength','15');imei1.setAttribute('minlength','15');imei1.setAttribute('pattern','[0-9]{15}');}
        if(imei2){imei2.closest('.form-group').hidden=!mobile;imei2.required=false;imei2.maxLength=15;imei2.minLength=15;imei2.setAttribute('maxlength','15');imei2.setAttribute('minlength','15');imei2.setAttribute('pattern','[0-9]{15}');}
        if(condition){condition.closest('.form-group').hidden=!mobile;if(!condition.value)condition.value='new';}
        [imei1,imei2].filter(Boolean).forEach(input=>{
          if(input.dataset.qisterpDigitsBound==='1')return;
          input.addEventListener('input',()=>{
            const value=String(input.value||'').replace(/[٠-٩۰-۹]/g,ch=>{const code=ch.charCodeAt(0);return String(code>=0x06f0?code-0x06f0:code-0x0660);}).replace(/[^0-9]/g,'').slice(0,15);
            if(input.value!==value)input.value=value;
          });
          input.dataset.qisterpDigitsBound='1';
        });
      };
      if(select&&select.dataset.retailUnitBound!=='1'){select.addEventListener('change',update);select.dataset.retailUnitBound='1';}
      update();host.setAttribute('aria-label','Serial وIMEI للهواتف المحمولة');
    },

    ensureEditSaleDeviceFields() {
      const form=document.getElementById('edit-sale-form');
      if(!form)return;
      const serial=form.querySelector('#edit-sale-serial');
      const imei1=form.querySelector('#edit-sale-imei1');
      const imei2=form.querySelector('#edit-sale-imei2');
      if(serial){const label=serial.closest('.form-group')?.querySelector('label');if(label)label.textContent='Serial Number:';serial.placeholder='Serial Number';}
      if(imei1){const label=imei1.closest('.form-group')?.querySelector('label');if(label)label.textContent='IMEI 1:';imei1.placeholder='IMEI 1';}
      if(imei2){const label=imei2.closest('.form-group')?.querySelector('label');if(label)label.textContent='IMEI 2 (اختياري):';imei2.placeholder='IMEI 2';imei2.required=false;}
    },

    formatProductIdentity(product, unit = {}) {
      const details = [product?.manufacturer, product?.modelName || product?.productName || product?.brand, unit?.color, unit?.storage].filter(Boolean);
      if (unit?.imei1) details.push(`IMEI: ${unit.imei1}`);
      if (unit?.serialNumber) details.push(`S/N: ${unit.serialNumber}`);
      return details.join(' — ');
    }
  };

  // Business activity and sale mode are fixed in this retail edition.
  api.switchProfile = async function() { throw new Error('أنشطة المنتجات وطريقة البيع مثبتة في هذه النسخة.'); };
  api._applyBranding = function() {
    const name = String((typeof BRANDING !== 'undefined' && BRANDING?.name) || 'معرض جديد').trim() || 'معرض جديد';
    const descriptor = 'نظام إدارة ' + name;
    const brand = document.getElementById('sidebar-brand-name');
    const subtitle = document.getElementById('qisterp-showroom-subtitle');
    window.BakryBrandIcons?.apply?.();
    const nameNode = brand?.querySelector('[data-showroom-name]') || brand;
    if (nameNode) {
      const words = name.split(/\s+/).filter(Boolean);
      const expectsAccent = words.length >= 2;
      const hasAccent = Boolean(nameNode.querySelector('.bakry-brand-surname'));
      if (nameNode.textContent.trim() !== name || expectsAccent !== hasAccent) {
        nameNode.replaceChildren();
        if (expectsAccent) {
          const last = words.pop();
          nameNode.append(document.createTextNode(words.join(' ') + ' '));
          const surname = document.createElement('span');
          surname.className = 'bakry-brand-surname';
          surname.textContent = last;
          nameNode.append(surname);
        } else nameNode.textContent = name;
      }
    }
    this._setText(subtitle, descriptor);
    if (brand) brand.dataset.customName = '1';
    this._setText(document.querySelector('#demo-mode-banner span'), 'QistERP — ' + descriptor);
    this._setText(document.querySelector('.trial-label'), 'QistERP — النسخة التجريبية');
    this._setText(document.querySelector('#login-overlay .login-header h2'), 'QistERP');
    document.title = 'QistERP — ' + descriptor;
  };
  api.setProductCategory = function(categoryId) {
    const id = String(categoryId || '').trim().toLowerCase();
    if (!RETAIL_ACTIVITY_IDS.includes(id)) return false;
    if (activeProductCategory === id) return true;
    activeProductCategory = id;
    this.renderActivityProductTabs();
    const productsPage = document.getElementById('products-page');
    if (productsPage?.classList.contains('active')) {
      const products = window.App?.Products;
      if (products) { products.modelsCurrentPage = 1; products.unitsCurrentPage = 1; products.searchModels?.(); products.searchUnits?.(); }
    }
    if (document.getElementById('sales-page')?.classList.contains('active')) window.App?.Sales?.render?.();
    return true;
  };

  window.BakryBusinessProfile = api;
  window.BAKRY_BOOT_DATABASE_NAME = profile.databaseName;
  window.BAKRY_BOOT_BUSINESS_PROFILE_ID = profile.id;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => api.apply(), { once: true });
  } else {
    api.apply();
  }
  const observer = new MutationObserver(() => {
    if (observer._scheduled) return;
    observer._scheduled = true;
    requestAnimationFrame(() => {
      observer._scheduled = false;
      api.apply();
    });
  });
  const startObserver = () => {
    if (document.body && !observer._active) {
      observer._active = true;
      observer.observe(document.body, { childList: true, subtree: true });
    }
  };
  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver, { once: true });
})();