/* Multi-activity business profile and isolated SQLite database identity. */
(() => {
  'use strict';

  const STORAGE_KEY = 'bakry2_business_profile_v1';
  const ACTIVITY_OPTIONS = Object.freeze([
    { id: 'mobiles', label: 'هواتف محمولة', icon: 'fa-mobile-screen-button' },
    { id: 'accessories', label: 'إكسسوارات', icon: 'fa-headphones' },
    { id: 'homeware', label: 'أجهزة كهربائية ومنزلية', icon: 'fa-plug' },
    { id: 'airpods', label: 'سماعات وإيربودز', icon: 'fa-headphones' },
    { id: 'clothing', label: 'ملابس', icon: 'fa-shirt' },
    { id: 'gifts', label: 'ساعات وهدايا', icon: 'fa-gift' },
    { id: 'general', label: 'منتجات متنوعة', icon: 'fa-boxes-stacked' },
    { id: 'motorcycles', label: 'دراجات نارية', icon: 'fa-motorcycle' }
  ]);
  const SALE_MODES = Object.freeze([
    { id: 'cashier', label: 'كاشير وبيع نقدي', description: 'شاشة نقطة بيع ومخزون وفواتير نقدية.' },
    { id: 'installment', label: 'معرض وبيع بالتقسيط', description: 'العملاء والعقود والأقساط والضامنين والتحصيل.' }
  ]);
  const RETAIL_ACTIVITY_IDS = Object.freeze(['mobiles', 'accessories', 'homeware', 'airpods']);
  const RETAIL_ACTIVITY_OPTIONS = Object.freeze(ACTIVITY_OPTIONS.filter(item => RETAIL_ACTIVITY_IDS.includes(item.id)));
  const VALID_ACTIVITIES = new Set(ACTIVITY_OPTIONS.map(item => item.id));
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
      this._applyMotorcycleVisibility();
      this._applySaleModeVisibility();
      this._applyBranding();
      this._applyCategoryLabels();
      this.renderActivityProductTabs();
      this.ensureProductFields();
      this.ensureMobileUnitFields();
      this.ensureEditSaleDeviceFields();
      this.renderSettings();
      this.renderCashierPage();
    },

    _applyNavigation() {
      const motorcycleOnlyTabs = ['traffic'];
      motorcycleOnlyTabs.forEach(id => {
        const menu = document.querySelector(`.menu-item[data-tab="${id}"]`);
        const page = document.getElementById(`${id}-page`);
        if (menu) menu.hidden = !this.isMotorcycle;
        if (page) page.hidden = !this.isMotorcycle;
      });
      const installmentTabs = ['customers', 'guarantors', 'installments', 'calculator', 'defaults', 'customer-credit', 'guarantor-risk', 'unclassified-customers', 'six-month-audit', 'fully-paid-customers'];
      installmentTabs.forEach(id => {
        const menu = document.querySelector(`.menu-item[data-tab="${id}"]`) || document.getElementById(`menu-${id}`);
        const page = document.getElementById(`${id}-page`);
        const visible = this.isInstallment;
        if (menu) menu.hidden = !visible;
        if (page) page.hidden = !visible;
      });
      const salesMenu = document.querySelector('.menu-item[data-tab="sales"]');
      const salesPage = document.getElementById('sales-page');
      if (salesMenu) {
        salesMenu.hidden = this.isCashier;
        const label = salesMenu.querySelector('span');
        this._setText(label, 'إدارة العقود والبيع بالتقسيط');
      }
      if (salesPage) salesPage.hidden = this.isCashier;
      const cashierMenu = document.getElementById('menu-cashier');
      const cashierPage = document.getElementById('cashier-page');
      if (cashierMenu) cashierMenu.hidden = !this.isCashier;
      if (cashierPage) cashierPage.hidden = !this.isCashier;
      const saleTitle = document.querySelector('#sales-page .page-title-row h1');
      if (saleTitle) this._setText(saleTitle, this.isMotorcycle ? 'إدارة المبيعات والفواتير' : 'المبيعات والعقود والفواتير');
      const saleProduct = document.getElementById('sale-product-select');
      if (saleProduct?.options?.length) saleProduct.options[0].textContent = this.isMotorcycle ? '-- اختر موديل الدراجة النارية --' : '-- اختر المنتج / موديل الجهاز --';
      const saleUnit = document.getElementById('sale-unit-select');
      if (saleUnit?.options?.length) saleUnit.options[0].textContent = this.isMotorcycle ? '-- اختر الشاسيه المتاح --' : (this.hasActivity('mobiles') ? '-- اختر الهاتف المتاح (Serial / IMEI) --' : '-- اختر الوحدة المتاحة --');
      const menuProducts = document.querySelector('.menu-item[data-tab="products"] span');
      this._setText(menuProducts, 'المنتجات والمخزون');
      const unitsTab = document.querySelector('#products-page [data-subtab="units"]');
      this._setText(unitsTab, this.isMotorcycle ? 'القطع العينية (الشاسيهات والمحركات)' : (this.hasActivity('mobiles') ? 'الأجهزة والأرقام التسلسلية' : 'الوحدات والمخزون'));
      const menuCustomers = document.querySelector('.menu-item[data-tab="customers"] span');
      this._setText(menuCustomers, this.isInstallment ? 'عملاء العقود' : 'العملاء');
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
    _applyMotorcycleVisibility() {
      const bikeOnlyIds = [
        'traffic-page', 'menu-traffic', 'traffic-search-term', 'sale-unit-direct-container',
        'sale-direct-chassis', 'sale-direct-motor', 'unit-chassis', 'unit-motor',
        'edit-sale-chassis', 'edit-sale-motor', 'outgoing-chassis', 'outgoing-motor',
        'prod-type', 'prod-year', 'prod-cc', 'unit-type',
        'unified-new-type', 'unified-new-year', 'unified-new-cc',
        'unified-row-chassis', 'unified-row-motor'
      ];
      if (this.isMotorcycle) return;
      bikeOnlyIds.forEach(id => {
        const element = document.getElementById(id);
        if (!element) return;
        const target = element.closest('.form-group, .subtab-content, .menu-item, .page, .card, .col-span-2') || element;
        this._hideElement(target);
      });
      const quickLookup = document.getElementById('sale-unit-lookup');
      if (quickLookup) quickLookup.hidden = true;
      const directAction = document.querySelector('#sale-unit-select-container .sale-unit-direct-action');
      if (directAction) directAction.hidden = true;
      const exactBikeHeaders = /^(?:رقم الشاسيه(?:\s*\(.*\))?|رقم الموتور(?:\s*\(.*\))?|الموتور|الشاسيه|الدراجة المبيعة|موديل الدراجة)$/i;
      document.querySelectorAll('th, label, h1, h2, h3').forEach(element => {
        const text = String(element.textContent || '').replace(/\s+/g, ' ').trim();
        if (exactBikeHeaders.test(text) || /الدراجات النارية|بيانات المركبة المباعة|تفاصيل المركبة المباعة|الشاسيه والموتور/i.test(text)) {
          const target = element.closest('.form-group, .details-section, .table-responsive') || element;
          this._hideElement(target);
        }
      });
      ['batch-unit-modal', 'unified-inventory-modal'].forEach(id => {
        const modal = document.getElementById(id);
        if (modal) modal.hidden = true;
      });
      document.querySelectorAll('[onclick*="openBatchAddModal"], [onclick*="openUnifiedAddModal"]').forEach(button => {
        button.hidden = true;
      });
      document.querySelectorAll('input[placeholder], input[id], select[id]').forEach(element => {
        const value = `${element.id || ''} ${element.placeholder || ''}`;
        if (/(chassis|motor|traffic|sale-direct-chassis|sale-direct-motor)/i.test(value)) {
          this._hideElement(element.closest('.form-group, .input-group, .col-span-2') || element);
        }
      });
      const globalSearch = document.getElementById('global-search');
      if (globalSearch && /الشاسيه|الموتور/.test(globalSearch.placeholder)) globalSearch.placeholder = 'بحث بالاسم أو الهاتف أو كود المنتج أو الفاتورة...';
      const loginSubtitle = document.querySelector('#login-overlay .login-header p');
      this._setText(loginSubtitle, 'نظام إدارة الأنشطة التجارية والمبيعات والمخزون');
      const bikeIcons = document.querySelectorAll('#login-default-icon, .sidebar-brand .fa-motorcycle');
      bikeIcons.forEach(icon => { icon.className = 'fa-solid fa-store'; });
    },

    _applySaleModeVisibility() {
      const installmentSections = document.querySelectorAll('[data-sale-mode="installment"], .installment-only');
      installmentSections.forEach(element => { element.hidden = !this.isInstallment; });
      document.querySelectorAll('#sales-page input[name="sale_type"][value="installment"]').forEach(input => {
        const group = input.closest('.form-group, label, .choice-card') || input.parentElement;
        if (group) group.hidden = !this.isInstallment;
      });
      if (this.isCashier) {
        document.querySelectorAll('#sales-page .installment-only, #sales-page [data-sale-mode="installment"]').forEach(element => element.hidden = true);
      }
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
      const productTitle = document.querySelector('#products-page .page-title-row h1');
      this._setText(productTitle, this.isMotorcycle ? 'المخزون والقطع' : 'المنتجات والمخزون');
      const addButton = document.querySelector('#products-page .page-title-row .btn-primary');
      if (addButton && !this.isMotorcycle) this._setHTML(addButton, '<i class="fa-solid fa-plus-circle"></i> إضافة منتج للمخزون');
      const modelsButton = document.querySelector('#products-page [data-subtab="models"]');
      this._setText(modelsButton, this.hasActivity('mobiles') ? 'مكتبة الموديلات والمنتجات' : 'قائمة المنتجات');
      const unitSearch = document.getElementById('unit-search-term');
      if (unitSearch) unitSearch.placeholder = this.isMotorcycle
        ? 'البحث برقم الشاسيه أو الموتور أو اللون أو الموديل...'
        : (this.hasActivity('mobiles')
          ? 'البحث برقم Serial أو IMEI أو اللون أو الموديل...'
          : 'البحث باسم المنتج أو الكود أو اللون أو المورد...');
      const globalSearch = document.getElementById('global-search');
      if (globalSearch) globalSearch.placeholder = this.isMotorcycle
        ? 'بحث بالاسم أو الهاتف أو رقم الشاسيه أو الموتور أو الفاتورة...'
        : 'بحث بالاسم أو الهاتف أو كود المنتج أو الرقم التسلسلي أو الفاتورة...';
      const unitLookup = document.getElementById('sale-unit-lookup-search');
      if (unitLookup) unitLookup.placeholder = this.isMotorcycle
        ? 'ابحث برقم الشاسيه أو الموتور أو الموديل...'
        : (this.hasActivity('mobiles') ? 'ابحث برقم Serial أو IMEI أو موديل الهاتف...' : 'ابحث باسم المنتج أو كود الصنف...');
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

    renderSettings() {
      const page = document.getElementById('settings-page');
      if (!page || document.getElementById('business-profile-settings')) return;
      const anchor = page.querySelector('.page-title-row') || page.firstElementChild;
      const card = document.createElement('section');
      card.id = 'business-profile-settings';
      card.className = 'card glass-card mb-4 business-profile-card';
      card.innerHTML = `
        <div class="card-header"><h3><i class="fa-solid fa-store"></i> إعداد نوع النشاط وطريقة البيع</h3></div>
        <div class="card-body">
          <p class="text-secondary">اختر الأنشطة التي تبيعها المنشأة. لا تظهر حقول أو صفحات نشاط غير محدد.</p>
          <div class="business-activity-grid" id="business-activity-options"></div>
          <div class="form-group mt-3">
            <label for="business-sale-mode">نظام البيع الرئيسي</label>
            <select id="business-sale-mode" class="form-control">
              <option value="cashier">كاشير وبيع نقدي</option>
              <option value="installment">معرض وبيع بالتقسيط</option>
            </select>
            <small class="text-muted">اختيار الكاشير يخفي صفحات العقود والأقساط والضامنين، واختيار التقسيط يظهرها.</small>
          </div>
          <div class="business-profile-active mt-3" id="business-profile-active"></div>
          <div class="d-flex justify-content-end mt-3">
            <button type="button" class="btn btn-primary" id="business-profile-save"><i class="fa-solid fa-floppy-disk"></i> حفظ إعداد النشاط</button>
          </div>
        </div>`;
      if (anchor?.parentNode) anchor.parentNode.insertBefore(card, anchor.nextSibling);
      else page.prepend(card);
      this._renderActivityOptions();
      const mode = card.querySelector('#business-sale-mode');
      if (mode) mode.value = profile.saleMode;
      const save = card.querySelector('#business-profile-save');
      save?.addEventListener('click', () => void this.saveFromSettings());
      this._renderActiveSummary();
    },

    _renderActivityOptions() {
      const host = document.getElementById('business-activity-options');
      if (!host) return;
      host.replaceChildren();
      ACTIVITY_OPTIONS.forEach(item => {
        const label = document.createElement('label');
        label.className = 'business-activity-option';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = item.id;
        input.name = 'business-activity';
        input.checked = profile.activities.includes(item.id);
        const text = document.createElement('span');
        text.innerHTML = `<i class="fa-solid ${item.icon}"></i><strong>${item.label}</strong>`;
        input.addEventListener('change', () => {
          const peers = [...host.querySelectorAll('input[name="business-activity"]')];
          if (input.value === 'motorcycles' && input.checked) {
            peers.filter(peer => peer !== input).forEach(peer => { peer.checked = false; });
          } else if (input.checked) {
            peers.filter(peer => peer.value === 'motorcycles').forEach(peer => { peer.checked = false; });
          }
        });
        label.append(input, text);
        host.append(label);
      });
    },
    _renderActiveSummary() {
      const host = document.getElementById('business-profile-active');
      if (!host) return;
      const labels = profile.activities.map(id => this.categoryLabel(id)).join(' + ');
      const mode = SALE_MODES.find(item => item.id === profile.saleMode)?.label || 'كاشير';
      host.textContent = `النشاط الحالي: ${labels} — ${mode} — قاعدة مستقلة: ${profile.databaseName}`;
    },
    async saveFromSettings() {
      const activities = [...document.querySelectorAll('input[name="business-activity"]:checked')].map(input => input.value);
      const saleMode = document.getElementById('business-sale-mode')?.value || 'cashier';
      try {
        await this.switchProfile({ activities, saleMode });
      } catch (error) {
        this._renderActiveSummary();
        const message = error?.message || 'تعذر حفظ إعداد النشاط. لم يتم تغيير قاعدة البيانات الحالية.';
        if (typeof window.App?.showToast === 'function') window.App.showToast(message, 'warning');
        else window.alert(message);
      }
    },

    async switchProfile(nextValue) {
      const next = normalizeProfile({ ...nextValue, configured: true, updatedAt: new Date().toISOString() });
      if (!next.activities.length) throw new Error('اختر نشاطًا واحدًا على الأقل.');
      if (next.id === profile.id && next.saleMode === profile.saleMode && profile.configured) {
        this._renderActiveSummary();
        return { changed: false, profile };
      }
      if (!window.MotoDB?.ensureReady || !window.BakrySQLiteBackupEngine) {
        throw new Error('محرك SQLite أو خدمة النسخ الاحتياطي غير جاهزين؛ لم يتم تغيير النشاط.');
      }
      await window.MotoDB.ensureReady();
      if (typeof window.MotoDB._isDatabaseUsable !== 'function' || !window.MotoDB._isDatabaseUsable()) {
        throw new Error('قاعدة النشاط الحالية ليست جاهزة. أوقفنا التبديل قبل أي إجراء على الملفات.');
      }
      const backupDirectory = window.BakryBackupDirectory;
      let status = await backupDirectory?.getStatus?.().catch(() => null);
      if (!status?.selected) {
        if (typeof backupDirectory?.choose !== 'function') {
          throw new Error('لا توجد وسيلة لاختيار مجلد نسخ خارجي. لم يتم تبديل النشاط ولم تُمس قاعدة البيانات الحالية.');
        }
        status = await backupDirectory.choose('Bakry ERP 2');
      }
      if (!status?.selected || (status.permission && status.permission !== 'granted')) {
        throw new Error('مجلد النسخ الخارجي غير متاح للكتابة. لم يتم تبديل النشاط.');
      }
      const oldDatabaseName = String(window.MotoDB.dbName || profile.databaseName || '');
      const backup = await window.BakrySQLiteBackupEngine.createVerifiedSnapshot({
        databaseName: oldDatabaseName,
        automatic: false,
        createdAt: new Date()
      });
      const mirror = backup?.externalMirror || backup?.externalBackup || null;
      const externalVerified = Boolean(
        backup?.saved === true && backup?.format === 'sqlite' &&
        mirror?.saved === true && mirror?.verified === true &&
        /^[a-f0-9]{64}$/i.test(String(backup?.sha256 || '')) &&
        String(mirror?.sha256 || '').toLowerCase() === String(backup.sha256).toLowerCase() &&
        Number(mirror?.bytes) === Number(backup?.bytes) &&
        (mirror?.path || mirror?.filename)
      );
      if (!externalVerified) {
        throw new Error('فشل التحقق من النسخة الخارجية (الحجم أو SHA-256). أُلغي التبديل دون حذف البيانات.');
      }
      const bridge = window.BakrySQLiteBridge;
      if (!bridge?.closeDatabase || !oldDatabaseName) {
        throw new Error('جسر SQLite لا يدعم إغلاق قاعدة النشاط بأمان؛ تم إلغاء التبديل مع الاحتفاظ بالقاعدة والنسخة الاحتياطية.');
      }

      // Persist the requested profile before closing the source database. If the close
      // fails, restore the exact prior preference so the still-open source DB remains
      // the selected profile on this page and after any subsequent reload.
      const previousStoredProfile = localStorage.getItem(STORAGE_KEY);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (_) {
        throw new Error('تعذر حفظ إعداد النشاط محليًا. قاعدة النشاط الحالية ما زالت مفتوحة ولم يتم تبديلها.');
      }

      try {
        const closed = await bridge.closeDatabase(oldDatabaseName);
        if (closed?.closed !== true) {
          throw new Error('لم يؤكد محرك SQLite إغلاق قاعدة النشاط الحالية؛ أُلغي التبديل.');
        }
      } catch (closeError) {
        try {
          if (previousStoredProfile === null) localStorage.removeItem(STORAGE_KEY);
          else localStorage.setItem(STORAGE_KEY, previousStoredProfile);
        } catch (rollbackError) {
          console.error('تعذر استرجاع إعداد النشاط السابق بعد فشل الإغلاق:', rollbackError);
        }
        try {
          if (typeof window.MotoDB._isDatabaseUsable === 'function' && !window.MotoDB._isDatabaseUsable()) {
            await window.MotoDB.init();
          }
        } catch (reopenError) {
          console.error('تعذر إعادة التحقق من قاعدة النشاط بعد فشل الإغلاق:', reopenError);
        }
        throw new Error(`تعذر إغلاق قاعدة النشاط السابق بعد النسخ الاحتياطي. تم استرجاع إعداد النشاط السابق ولم تُحذف أي قاعدة. ${closeError?.message || ''}`);
      }
      profile = next;
      window.location.reload();
      return { changed: true, profile: next };
    },

    async filterProducts(products) {
      const rows = Array.isArray(products) ? products : [];
      return rows.filter(product => {
        const category = String(product.businessCategory || product.category || '').trim().toLowerCase();
        if (!category) return this.isMotorcycle;
        return profile.activities.includes(category);
      });
    },

    ensureProductFields() {
      const form = document.getElementById('product-form');
      const brandInput = document.getElementById('prod-brand');
      const brandGroup = brandInput?.closest('.form-group');
      if (!form || !brandGroup) return;
      let categoryHost = form.querySelector('#prod-business-category-wrap');
      if (!categoryHost) {
        categoryHost = document.createElement('div');
        categoryHost.id = 'prod-business-category-wrap';
        categoryHost.className = 'form-group';
        categoryHost.innerHTML = '<label for="prod-business-category">فئة المنتج</label><select id="prod-business-category" class="form-control"></select>';
        brandGroup.after(categoryHost);
      }
      const categorySelect = categoryHost.querySelector('#prod-business-category');
      if (categorySelect) {
        const current = categorySelect.value;
        const signature = profile.activities.join('|');
        if (categorySelect.dataset.activitySignature !== signature) {
          categorySelect.replaceChildren();
          profile.activities.forEach(id => {
            const option = document.createElement('option');
            option.value = id;
            option.textContent = this.categoryLabel(id);
            categorySelect.append(option);
          });
          categorySelect.dataset.activitySignature = signature;
          if (profile.activities.includes(current)) categorySelect.value = current;
          else if (profile.activities.length) categorySelect.value = profile.activities[0];
        }
      }
      if (brandInput) {
        const label = brandGroup.querySelector('label');
        this._setText(label, this.isMotorcycle ? 'الماركة والنوع بالتفصيل (إلزامي):' : 'اسم المنتج / الماركة (إلزامي):');
        if (!this.isMotorcycle) brandInput.placeholder = 'مثال: Samsung Galaxy A Series أو خلاط كهربائي...';
      }
      ['prod-type', 'prod-year', 'prod-cc'].forEach(id => {
        const field = document.getElementById(id);
        const group = field?.closest('.form-group');
        if (!group) return;
        if (this.isMotorcycle) {
          this._showElement(group);
          field.required = id !== 'prod-cc' ? true : true;
        } else {
          field.required = false;
          this._hideElement(group);
        }
      });
      ['unit-type', 'unit-chassis', 'unit-motor'].forEach(id => {
        const field = document.getElementById(id);
        const group = field?.closest('.form-group');
        if (!group) return;
        if (this.isMotorcycle) {
          this._showElement(group);
          field.required = true;
        } else {
          field.required = false;
          this._hideElement(group);
        }
      });
      const supplierField = document.getElementById('prod-supplier-id');
      if (supplierField) supplierField.required = this.isMotorcycle;
      let mobile = form.querySelector('#mobile-product-model-fields');
      if (!mobile) {
        mobile = document.createElement('div');
        mobile.id = 'mobile-product-model-fields';
        mobile.className = 'form-grid';
        mobile.innerHTML = `
          <div class="form-group"><label for="prod-manufacturer">الشركة المصنعة</label><input id="prod-manufacturer" type="text" maxlength="120" placeholder="Apple / Samsung / Xiaomi..."></div>
          <div class="form-group"><label for="prod-model-name">اسم الموديل</label><input id="prod-model-name" type="text" maxlength="160" placeholder="اسم موديل الهاتف"></div>
          <div class="form-group"><label for="prod-storage">السعة التخزينية</label><input id="prod-storage" type="text" maxlength="40" placeholder="128GB / 256GB"></div>
          <div class="form-group"><label for="prod-ram">الذاكرة العشوائية RAM</label><input id="prod-ram" type="text" maxlength="40" placeholder="8GB / 12GB"></div>
          <div class="form-group"><label for="prod-screen-size">حجم الشاشة</label><input id="prod-screen-size" type="text" maxlength="40" placeholder="6.7 بوصة"></div>
          <div class="form-group"><label for="prod-os">نظام التشغيل</label><input id="prod-os" type="text" maxlength="80" placeholder="Android / iOS"></div>`;
        const notes = document.getElementById('prod-notes')?.closest('.form-group');
        if (notes?.parentNode) notes.parentNode.insertBefore(mobile, notes);
        else brandGroup.parentNode?.insertBefore(mobile, categoryHost.nextSibling);
      }
      let catalogHost = form.querySelector('#mobile-model-catalog-wrap');
      if (!catalogHost) {
        catalogHost = document.createElement('div');
        catalogHost.id = 'mobile-model-catalog-wrap';
        catalogHost.className = 'form-grid col-span-2';
        catalogHost.innerHTML = '<div class="form-group"><label for="retail-catalog-manufacturer">الشركة / الماركة</label><select id="retail-catalog-manufacturer" class="form-control"><option value="">اختر الشركة</option></select></div><div class="form-group"><label for="retail-product-model-catalog-select">الموديل من المكتبة المحلية</label><select id="retail-product-model-catalog-select" class="form-control" disabled><option value="">اختر الشركة أولًا أو أدخل يدويًا</option></select></div><small class="text-muted col-span-2">المكتبة محلية بالكامل. اختيار الموديل يملأ المواصفات المتاحة، ويمكن تعديلها أو إدخالها يدويًا.</small>';
        mobile.parentNode?.insertBefore(catalogHost, mobile);
      }
      let stockHost = form.querySelector('#product-stock-quantity-wrap');
      if (!stockHost) {
        stockHost = document.createElement('div');
        stockHost.id = 'product-stock-quantity-wrap';
        stockHost.className = 'form-group';
        stockHost.innerHTML = '<label for="prod-stock-quantity">رصيد المخزون الحالي (الكمية)</label><input id="prod-stock-quantity" type="number" min="0" step="1" value="0" class="form-control" inputmode="numeric"><small class="text-muted">يستخدم للأصناف الكمية مثل الإكسسوارات والأجهزة المنزلية. الهواتف والأجهزة ذات الرقم التسلسلي تدار كوحدات مستقلة.</small>';
        catalogHost.after(stockHost);
      }
      let specsHost = form.querySelector('#retail-product-specifications');
      if (!specsHost) {
        specsHost = document.createElement('section');
        specsHost.id = 'retail-product-specifications';
        specsHost.className = 'form-grid col-span-2';
        specsHost.innerHTML = '<div class="col-span-2 details-section-title"><i class="fa-solid fa-list-check"></i> المواصفات الفنية (اختيارية وقابلة للإدخال اليدوي)</div>';
        const notesGroup = document.getElementById('prod-notes')?.closest('.form-group');
        if (notesGroup?.parentNode) notesGroup.parentNode.insertBefore(specsHost, notesGroup);
        else form.querySelector('.modal-body .form-grid')?.append(specsHost);
      }
      const specsSchema = {
        mobiles: [
          ['processor','المعالج','Snapdragon / Dimensity'],['gpu','معالج الرسوميات','GPU'],['displayType','نوع الشاشة','AMOLED / OLED / LCD'],
          ['resolution','دقة الشاشة','FHD+ / QHD+'],['refreshRate','معدل تحديث الشاشة','120Hz'],['battery','سعة البطارية','5000mAh'],
          ['charging','قدرة الشحن','W'],['rearCamera','الكاميرا الخلفية',''],['frontCamera','الكاميرا الأمامية',''],
          ['network','الشبكات','4G / 5G'],['bluetooth','Bluetooth',''],['wifi','Wi-Fi',''],['dimensions','الأبعاد','مم'],
          ['weight','الوزن','جرام'],['waterResistance','مقاومة الماء والغبار','IP'],['sim','شرائح الاتصال','Nano SIM / eSIM'],['nfc','NFC','']
        ],
        homeware: [
          ['applianceType','نوع الجهاز','ثلاجة / غسالة / شاشة'],['capacity','السعة','لتر / كجم / بوصة'],['power','القدرة الكهربائية','وات'],
          ['voltage','الجهد الكهربائي','220V'],['energyRating','كفاءة الطاقة',''],['dimensions','الأبعاد','سم'],
          ['weight','الوزن','كجم'],['features','المميزات',''],['warranty','الضمان','سنة']
        ],
        accessories: [
          ['accessoryType','نوع الإكسسوار','شاحن / كابل / جراب'],['compatibility','التوافق','USB-C / Lightning / موديلات'],
          ['power','القدرة','واط'],['output','مخرج الشحن','V / A'],['material','الخامة',''],['length','الطول','متر'],
          ['features','المميزات',''],['warranty','الضمان','']
        ],
        airpods: [
          ['connection','الاتصال','Bluetooth'],['bluetooth','إصدار Bluetooth',''],['batteryLife','عمر البطارية','ساعات'],
          ['chargingCase','بطارية العلبة',''],['noiseCancellation','عزل الضوضاء','ANC / ENC'],['microphone','الميكروفون',''],
          ['waterResistance','مقاومة الماء','IPX4'],['compatibility','التوافق','iOS / Android'],['audioCodecs','ترميزات الصوت','AAC / SBC'],['warranty','الضمان','']
        ]
      };
      const makeSpecificationFields = () => {
        const category = categorySelect?.value || profile.activities[0] || 'mobiles';
        const schema = specsSchema[category] || specsSchema.accessories;
        const signature = schema.map(item => item[0]).join('|');
        if (specsHost.dataset.schema === signature) return;
        const heading = specsHost.firstElementChild;
        specsHost.replaceChildren();
        if (heading) specsHost.append(heading);
        schema.forEach(([key,label,placeholder]) => {
          const group = document.createElement('div');
          group.className = 'form-group';
          const caption = document.createElement('label');
          caption.htmlFor = 'prod-spec-' + key;
          caption.textContent = label;
          const input = document.createElement('input');
          input.type = 'text'; input.id = 'prod-spec-' + key; input.maxLength = 240;
          input.placeholder = placeholder || ('أدخل ' + label);
          group.append(caption,input);
          specsHost.append(group);
        });
        specsHost.dataset.schema = signature;
      };
      const makerSelect = catalogHost.querySelector('#retail-catalog-manufacturer');
      const modelSelect = catalogHost.querySelector('#retail-product-model-catalog-select');
      const fillCatalogManufacturers = () => {
        const category = categorySelect?.value || profile.activities[0] || 'mobiles';
        const catalog = window.BakryRetailProductCatalog;
        if (!catalog || !makerSelect || !modelSelect) return;
        makerSelect.replaceChildren(new Option('-- اختر الشركة / الماركة --',''));
        catalog.manufacturers(category).forEach(name=>makerSelect.add(new Option(name,name)));
        modelSelect.replaceChildren(new Option('-- اختر الموديل أو أدخله يدويًا --',''));
        modelSelect.disabled = true;
      };
      if (makerSelect && makerSelect.dataset.bound !== '1') {
        makerSelect.addEventListener('change',()=>{
          const category = categorySelect?.value || profile.activities[0] || 'mobiles';
          modelSelect.replaceChildren(new Option('-- اختر الموديل أو أدخله يدويًا --',''));
          window.BakryRetailProductCatalog?.listByManufacturer(category,makerSelect.value).forEach(item=>modelSelect.add(new Option(item.modelName,item.id)));
          modelSelect.disabled = !makerSelect.value;
        });
        modelSelect.addEventListener('change',()=>{
          if (modelSelect.value) window.BakryRetailProductCatalog?.applyToForm(modelSelect.value,form);
        });
        makerSelect.dataset.bound = '1';
      }
      const updateRetailFields = () => {
        const selectedCategory = categorySelect?.value || profile.activities[0] || 'mobiles';
        const isMobileModel = selectedCategory === 'mobiles';
        const usesQuantityStock = selectedCategory !== 'mobiles';
        mobile.hidden = false;
        mobile.setAttribute('aria-hidden','false');
        ['prod-storage','prod-ram','prod-screen-size','prod-os'].forEach(id=>{
          const field=document.getElementById(id);
          const group=field?.closest('.form-group');
          if(group) group.hidden=!isMobileModel;
        });
        ['prod-manufacturer','prod-model-name'].forEach(id=>{
          const field=document.getElementById(id);
          if(field) field.required=false;
        });
        if(brandInput){
          brandInput.required=!isMobileModel;
          brandInput.placeholder=isMobileModel?'اسم موديل الهاتف أو اختره من المكتبة':'اسم المنتج أو الموديل';
        }
        stockHost.hidden = !usesQuantityStock;
        specsHost.hidden = false;
        makeSpecificationFields();
        fillCatalogManufacturers();
      };
      if (categorySelect && categorySelect.dataset.mobileFieldsBound !== '1') {
        categorySelect.addEventListener('change',updateRetailFields);
        categorySelect.dataset.mobileFieldsBound='1';
      }
      updateRetailFields();
    },
    ensureMobileUnitFields() {
      const form = document.getElementById('unit-form');
      const colorGroup = document.getElementById('unit-color')?.closest('.form-group');
      if (!form || !colorGroup) return;
      let host = form.querySelector('#mobile-unit-identifiers');
      if (!host) {
        host = document.createElement('div');
        host.id = 'mobile-unit-identifiers';
        host.className = 'form-grid';
        host.innerHTML = `
          <div class="form-group"><label for="unit-serial-number">الرقم التسلسلي (Serial Number)</label><input id="unit-serial-number" type="text" maxlength="120" dir="ltr" autocomplete="off" placeholder="Serial Number"></div>
          <div class="form-group"><label for="unit-imei1">IMEI 1</label><input id="unit-imei1" type="text" maxlength="24" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="IMEI 1"></div>
          <div class="form-group"><label for="unit-imei2">IMEI 2</label><input id="unit-imei2" type="text" maxlength="24" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="IMEI 2 (اختياري)"></div>`;
        colorGroup.parentNode?.insertBefore(host, colorGroup.nextSibling);
      }
      const select = document.getElementById('unit-prod-id');
      const update = () => {
        const selectedCategory = String(select?.selectedOptions?.[0]?.dataset?.businessCategory || '').toLowerCase();
        const mobile = !this.isMotorcycle && selectedCategory === 'mobiles';
        host.hidden = false;
        host.querySelectorAll('#unit-imei1, #unit-imei2').forEach(input => {
          const group = input.closest('.form-group');
          if (group) group.hidden = !mobile;
          input.required = mobile && input.id === 'unit-imei1';
        });
        const serial = document.getElementById('unit-serial-number');
        if (serial) serial.required = mobile;
        const chassis = document.getElementById('unit-chassis');
        const motor = document.getElementById('unit-motor');
        if (chassis) chassis.required = this.isMotorcycle;
        if (motor) motor.required = this.isMotorcycle;
      };
      if (select && select.dataset.mobileIdentifierBound !== '1') {
        select.addEventListener('change', update);
        select.dataset.mobileIdentifierBound = '1';
      }
      update();
      host.setAttribute('aria-label', 'الرقم التسلسلي وأرقام تعريف الجهاز');
    },
    ensureEditSaleDeviceFields(categoryOverride = '') {
      const form = document.getElementById('edit-sale-form');
      if (!form) return;
      const container = form.querySelector('.edit-sale-unit-identifiers');
      const chassis = form.querySelector('#edit-sale-chassis');
      const motor = form.querySelector('#edit-sale-motor');
      if (!container || !chassis || !motor) return;
      const bike = this.isMotorcycle;
      const selectedCategory = String(categoryOverride || (profile.activities.length === 1 ? profile.activities[0] : '')).trim().toLowerCase();
      const mobile = selectedCategory === 'mobiles' && !bike;
      const chassisGroup = chassis.closest('.form-group');
      const motorGroup = motor.closest('.form-group');
      const chassisLabel = chassisGroup?.querySelector('label');
      const motorLabel = motorGroup?.querySelector('label');
      if (chassisLabel) chassisLabel.textContent = bike ? 'رقم الشاسيه (قابل للتعديل):' : (mobile ? 'Serial Number (الرقم التسلسلي):' : 'الرقم التسلسلي / معرّف الوحدة:');
      if (motorLabel) motorLabel.textContent = bike ? 'رقم الموتور (قابل للتعديل):' : (mobile ? 'IMEI 1:' : 'معرّف إضافي (اختياري):');
      chassis.placeholder = bike ? 'أدخل رقم الشاسيه' : (mobile ? 'Serial Number' : 'الرقم التسلسلي');
      motor.placeholder = bike ? 'أدخل رقم الموتور' : (mobile ? 'IMEI 1' : 'معرّف إضافي');
      chassis.required = bike || mobile;
      motor.required = mobile;
      const imeiTwoGroup = (() => {
        let node = container.querySelector('#edit-sale-imei2')?.closest('.form-group');
        if (node) return node;
        node = document.createElement('div');
        node.className = 'form-group';
        node.style.margin = '10px 0 0';
        node.innerHTML = '<label for="edit-sale-imei2">IMEI 2 (اختياري):</label><input id="edit-sale-imei2" type="text" inputmode="numeric" dir="ltr" autocomplete="off" maxlength="24" placeholder="IMEI 2">';
        const colorGroup = container.querySelector('#edit-sale-color')?.closest('.form-group');
        container.insertBefore(node, colorGroup || null);
        return node;
      })();
      imeiTwoGroup.hidden = !mobile;
      const imeiTwo = imeiTwoGroup.querySelector('#edit-sale-imei2');
      if (imeiTwo) imeiTwo.required = false;
      const title = document.querySelector('#edit-sale-unit-select')?.closest('.form-group')?.querySelector('label');
      if (title) title.textContent = bike ? 'رقم الشاسيه والموتور المتاحين:' : (mobile ? 'اختر الهاتف المتاح (Serial / IMEI):' : 'اختر الوحدة المتاحة من المخزون:');
    },

    renderCashierPage() {
      const nav = document.querySelector('.sidebar-menu');
      const wrapper = document.querySelector('#main-app .content-wrapper, .content-wrapper');
      if (!nav || !wrapper) return;
      let menu = document.getElementById('menu-cashier');
      if (!menu) {
        menu = document.createElement('a');
        menu.href = '#cashier';
        menu.id = 'menu-cashier';
        menu.className = 'menu-item';
        menu.dataset.tab = 'cashier';
        menu.innerHTML = '<i class="fa-solid fa-cash-register"></i><span>الكاشير ونقطة البيع</span>';
        const productsMenu = nav.querySelector('.menu-item[data-tab="products"]');
        productsMenu?.after(menu);
      }
      let page = document.getElementById('cashier-page');
      if (!page) {
        page = document.createElement('section');
        page.id = 'cashier-page';
        page.className = 'page';
        page.innerHTML = `
          <div class="page-title-row"><div><h1>نقطة البيع والكاشير</h1><p class="subtitle">بيع سريع من الأصناف المتاحة بالمخزون، دون صفحات العقود والأقساط.</p></div></div>
          <div class="card glass-card"><div class="card-body">
            <div id="cashier-profile-category" class="text-secondary"></div>
            <div id="cashier-inventory-grid" class="cashier-inventory-grid" aria-live="polite"><div class="empty-state">سيتم عرض الأصناف المتاحة بعد تحميل المخزون.</div></div>
          </div></div>
          <div class="card glass-card mt-3"><div class="card-body">
            <h3>إتمام البيع</h3>
            <div class="form-grid">
              <div class="form-group"><label for="cashier-branch-select">فرع البيع</label><select id="cashier-branch-select" class="form-control"></select></div>
              <div class="form-group"><label for="cashier-item-select">الصنف / الجهاز المتاح</label><select id="cashier-item-select" class="form-control"><option value="">اختر الصنف</option></select></div>
              <div class="form-group"><label for="cashier-sale-price">سعر البيع (ج.م)</label><input id="cashier-sale-price" class="form-control" type="number" min="0.01" step="0.01"></div>
              <div class="form-group"><label for="cashier-customer-name">اسم العميل (اختياري)</label><input id="cashier-customer-name" class="form-control" type="text" maxlength="160" placeholder="عميل نقدي"></div>
              <div class="form-group"><label for="cashier-payment-method">طريقة الدفع</label><select id="cashier-payment-method" class="form-control"><option value="نقدي">نقدي</option><option value="بطاقة">بطاقة</option><option value="تحويل">تحويل</option></select></div>
            </div>
            <div class="d-flex justify-content-end mt-3">
              <button type="button" class="btn btn-secondary" id="cashier-refresh-stock"><i class="fa-solid fa-rotate"></i> تحديث المخزون</button>
              <button type="button" class="btn btn-primary" id="cashier-complete-sale"><i class="fa-solid fa-check"></i> إتمام البيع وإصدار الفاتورة</button>
            </div>
            <p id="cashier-feedback" class="text-secondary mt-2" role="status" aria-live="polite"></p>
          </div></div>`;
        wrapper.append(page);
      }
      page.hidden = !this.isCashier;
      menu.hidden = !this.isCashier;
      this.ensureMobileUnitFields();
      const categoryHost = document.getElementById('cashier-profile-category');
      if (categoryHost) categoryHost.textContent = 'النشاط: ' + profile.activities.map(id => this.categoryLabel(id)).join(' + ');
      if (!page.dataset.cashierBound) {
        page.querySelector('#cashier-complete-sale')?.addEventListener('click', () => window.BakryCashier?.completeSale?.());
        page.querySelector('#cashier-refresh-stock')?.addEventListener('click', () => window.BakryCashier?.loadInventory?.());
        page.querySelector('#cashier-item-select')?.addEventListener('change', () => window.BakryCashier?.onItemChange?.());
        page.querySelector('#cashier-branch-select')?.addEventListener('change', () => window.BakryCashier?.loadInventory?.());
        page.dataset.cashierBound = '1';
      }
    },
    formatProductIdentity(product, unit = {}) {
      if (this.isMotorcycle) return [product?.brand, product?.type, unit?.chassis, unit?.motor].filter(Boolean).join(' — ');
      const details = [product?.brand, product?.modelName || product?.model, unit?.color, unit?.storage].filter(Boolean);
      if (unit?.imei1) details.push(`IMEI: ${unit.imei1}`);
      if (unit?.serialNumber) details.push(`S/N: ${unit.serialNumber}`);
      return details.join(' — ');
    }
  };

  // No activity or sale-mode selection is exposed in this dedicated retail edition.
  api.saveFromSettings = async () => false;
  api._renderActivityOptions = function() {};
  api._renderActiveSummary = function() {};
  api.renderSettings = function() { document.getElementById('business-profile-settings')?.remove(); };
  api.renderCashierPage = function() { document.getElementById('cashier-page')?.remove(); };
  api.switchProfile = async function() { throw new Error('إعدادات النشاط وطريقة البيع مثبتة في هذه النسخة التجارية.'); };
  api._applyBranding = function() {
    const name = String((typeof BRANDING !== 'undefined' && BRANDING?.name) || 'معرض جديد').trim() || 'معرض جديد';
    const brand = document.getElementById('sidebar-brand-name');
    const icon = document.querySelector('.sidebar-brand .bakry-brand-mark i');
    if (icon) icon.className = 'fa-solid fa-store';
    this._setText(brand?.querySelector('span') || brand, name);
    if (brand) brand.dataset.customName = '1';
    const demo = document.querySelector('#demo-mode-banner span');
    this._setText(demo, name);
    const loginTitle = document.querySelector('#login-overlay .login-header h2');
    if (loginTitle && /Bakry ERP|معرض البكري|نظام إدارة المنشأة/i.test(loginTitle.textContent)) this._setText(loginTitle, 'نظام إدارة المعرض');
  };
  const applyRetailNavigation = api._applyNavigation;
  api._applyNavigation = function() {
    applyRetailNavigation.call(this);
    for (const id of ['cashier', 'traffic', 'outgoing-register']) {
      document.querySelectorAll('.menu-item[data-tab="' + id + '"], #menu-' + id + ', #' + id + '-page').forEach(node => { node.hidden = true; node.setAttribute('aria-hidden', 'true'); });
    }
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