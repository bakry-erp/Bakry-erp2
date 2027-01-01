/* Multi-activity business profile and isolated SQLite database identity. */
(() => {
  'use strict';

  const STORAGE_KEY = 'bakry2_business_profile_v1';
  const ACTIVITY_OPTIONS = Object.freeze([
    { id: 'mobiles', label: 'هواتف محمولة', icon: 'fa-mobile-screen-button' },
    { id: 'accessories', label: 'إكسسوارات', icon: 'fa-headphones' },
    { id: 'homeware', label: 'أدوات منزلية', icon: 'fa-house' },
    { id: 'clothing', label: 'ملابس', icon: 'fa-shirt' },
    { id: 'gifts', label: 'ساعات وهدايا', icon: 'fa-gift' },
    { id: 'general', label: 'منتجات متنوعة', icon: 'fa-boxes-stacked' },
    { id: 'motorcycles', label: 'دراجات نارية', icon: 'fa-motorcycle' }
  ]);
  const SALE_MODES = Object.freeze([
    { id: 'cashier', label: 'كاشير وبيع نقدي', description: 'شاشة نقطة بيع ومخزون وفواتير نقدية.' },
    { id: 'installment', label: 'معرض وبيع بالتقسيط', description: 'العملاء والعقود والأقساط والضامنين والتحصيل.' }
  ]);
  const VALID_ACTIVITIES = new Set(ACTIVITY_OPTIONS.map(item => item.id));
  const LEGACY_DATABASE_NAME = 'bakry_erp_clean_local_v1.sqlite';

  function normalizeActivities(value) {
    const values = Array.isArray(value) ? value : [];
    const clean = [...new Set(values.map(item => String(item || '').trim().toLowerCase()).filter(item => VALID_ACTIVITIES.has(item)))].sort();
    return clean.length ? clean : ['mobiles', 'accessories'];
  }
  function slug(profile) {
    const categories = normalizeActivities(profile.activities).join('_');
    const mode = SALE_MODES.some(item => item.id === profile.saleMode) ? profile.saleMode : 'cashier';
    return (categories + '_' + mode).replace(/[^a-z0-9_-]/g, '_').slice(0, 54);
  }
  function normalizeProfile(value) {
    const source = value && typeof value === 'object' ? value : {};
    const activities = normalizeActivities(source.activities);
    const saleMode = SALE_MODES.some(item => item.id === source.saleMode) ? source.saleMode : 'cashier';
    const id = slug({ activities, saleMode });
    return Object.freeze({
      id,
      activities: Object.freeze(activities),
      saleMode,
      databaseName: `bakry_erp_activity_${id}.sqlite`,
      configured: source.configured === true,
      updatedAt: String(source.updatedAt || '')
    });
  }
  function readStoredProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return normalizeProfile(raw);
    } catch (_) {
      return normalizeProfile(null);
    }
  }

  let profile = readStoredProfile();
  const api = {
    version: '1.0.0',
    storageKey: STORAGE_KEY,
    activities: ACTIVITY_OPTIONS,
    saleModes: SALE_MODES,
    get current() { return profile; },
    get databaseName() { return profile.databaseName; },
    get isMotorcycle() { return profile.activities.includes('motorcycles'); },
    get isCashier() { return profile.saleMode === 'cashier'; },
    get isInstallment() { return profile.saleMode === 'installment'; },
    hasActivity(id) { return profile.activities.includes(String(id)); },
    categoryLabel(id) { return ACTIVITY_OPTIONS.find(item => item.id === id)?.label || 'منتجات'; },
    getFormSnapshot() { return { activities: [...profile.activities], saleMode: profile.saleMode }; },
    isBusinessDatabaseName(name) { return /^bakry_erp_activity_[a-z0-9_-]{1,54}\.sqlite$/i.test(String(name || '')); },

    apply() {
      const root = document.documentElement;
      root.dataset.businessActivities = profile.activities.join(',');
      root.dataset.saleMode = profile.saleMode;
      root.dataset.motorcycle = this.isMotorcycle ? 'true' : 'false';
      document.body?.setAttribute('data-business-activities', profile.activities.join(','));
      document.body?.setAttribute('data-sale-mode', profile.saleMode);
      this._applyNavigation();
      this._applyMotorcycleVisibility();
      this._applySaleModeVisibility();
      this._applyBranding();
      this._applyCategoryLabels();
    },

    _applyNavigation() {
      const motorcycleOnlyTabs = ['traffic'];
      motorcycleOnlyTabs.forEach(id => {
        const menu = document.querySelector(`.menu-item[data-tab="${id}"]`);
        const page = document.getElementById(`${id}-page`);
        if (menu) menu.hidden = !this.isMotorcycle;
        if (page) page.hidden = !this.isMotorcycle;
      });
      const installmentTabs = ['guarantors', 'installments', 'calculator', 'defaults', 'customer-credit', 'guarantor-risk', 'unclassified-customers', 'six-month-audit', 'fully-paid-customers'];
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
        if (label) label.textContent = 'إدارة العقود والبيع بالتقسيط';
      }
      if (salesPage) salesPage.hidden = this.isCashier;
      const cashierMenu = document.getElementById('menu-cashier');
      const cashierPage = document.getElementById('cashier-page');
      if (cashierMenu) cashierMenu.hidden = !this.isCashier;
      if (cashierPage) cashierPage.hidden = !this.isCashier;
      const menuProducts = document.querySelector('.menu-item[data-tab="products"] span');
      if (menuProducts) menuProducts.textContent = 'المنتجات والمخزون';
      const menuCustomers = document.querySelector('.menu-item[data-tab="customers"] span');
      if (menuCustomers) menuCustomers.textContent = this.isInstallment ? 'عملاء العقود' : 'العملاء';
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
        'traffic-page', 'menu-traffic', 'product-units-subpage', 'traffic-search-term',
        'sale-unit-lookup-search', 'sale-direct-chassis', 'sale-direct-motor',
        'unit-chassis', 'unit-motor', 'edit-sale-chassis', 'edit-sale-motor',
        'outgoing-chassis', 'outgoing-motor'
      ];
      if (this.isMotorcycle) return;
      bikeOnlyIds.forEach(id => {
        const element = document.getElementById(id);
        if (!element) return;
        const target = element.closest('.form-group, .subtab-content, .menu-item, .page, .card, .col-span-2') || element;
        this._hideElement(target);
      });
      document.querySelectorAll('#products-page [data-subtab="units"]').forEach(element => this._hideElement(element));
      const exactBikeHeaders = /^(?:رقم الشاسيه(?:\s*\(.*\))?|رقم الموتور(?:\s*\(.*\))?|الموتور|الشاسيه|الدراجة المبيعة)$/i;
      document.querySelectorAll('th, label, h1, h2, h3').forEach(element => {
        const text = String(element.textContent || '').replace(/\s+/g, ' ').trim();
        if (exactBikeHeaders.test(text) || /الدراجات النارية|موديل الدراجة|بيانات المركبة|الشاسيه والموتور/i.test(text)) {
          const target = element.closest('.form-group, .card, .page-title-row, .details-section, .table-responsive') || element;
          this._hideElement(target);
        }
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
      if (loginSubtitle) loginSubtitle.textContent = 'نظام إدارة الأنشطة التجارية والمبيعات والمخزون';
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
      if (brand && !brand.dataset.customName) brand.querySelector('span') && (brand.querySelector('span').textContent = 'منشأتك التجارية');
      const loginTitle = document.querySelector('#login-overlay .login-header h2');
      if (loginTitle && /Bakry ERP|معرض البكري/i.test(loginTitle.textContent)) loginTitle.textContent = 'نظام إدارة المنشأة';
      const demo = document.querySelector('#demo-mode-banner span');
      if (demo) demo.textContent = 'نظام إدارة المنشأة';
      const title = document.querySelector('#dashboard-page .page-title-row h1');
      if (title && !this.isMotorcycle) title.textContent = 'لوحة تحكم المنشأة';
    },

    _applyCategoryLabels() {
      const productTitle = document.querySelector('#products-page .page-title-row h1');
      if (productTitle) productTitle.textContent = this.isMotorcycle ? 'المخزون والقطع' : 'المنتجات والمخزون';
      const addButton = document.querySelector('#products-page .page-title-row .btn-primary');
      if (addButton && !this.isMotorcycle) addButton.innerHTML = '<i class="fa-solid fa-plus-circle"></i> إضافة منتج للمخزون';
      const modelsButton = document.querySelector('#products-page [data-subtab="models"]');
      if (modelsButton && !this.isMotorcycle) modelsButton.textContent = this.hasActivity('mobiles') ? 'مكتبة الموديلات والمنتجات' : 'قائمة المنتجات';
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
      await this.switchProfile({ activities, saleMode });
    },

    async switchProfile(nextValue) {
      const next = normalizeProfile({ ...nextValue, configured: true, updatedAt: new Date().toISOString() });
      if (!next.activities.length) throw new Error('اختر نشاطًا واحدًا على الأقل.');
      if (next.id === profile.id && next.saleMode === profile.saleMode && profile.configured) {
        this._renderActiveSummary();
        return { changed: false, profile };
      }
      if (window.MotoDB?.ensureReady && window.MotoDB?._isDatabaseUsable?.()) {
        await window.MotoDB.ensureReady();
        const backupDirectory = window.BakryBackupDirectory;
        let status = await backupDirectory?.getStatus?.().catch(() => null);
        if (!status?.selected) {
          status = await backupDirectory?.choose?.('Bakry ERP 2').catch(error => { throw new Error(`يجب اختيار مجلد على الكمبيوتر لحفظ نسخة النشاط السابق قبل التبديل. ${error?.message || ''}`); });
        }
        const backup = await window.BakrySQLiteBackupEngine?.createVerifiedSnapshot?.({
          databaseName: window.MotoDB.dbName,
          automatic: false,
          createdAt: new Date()
        });
        const mirror = backup?.externalMirror || backup?.externalBackup || null;
        const nativeSaved = window.BakryDesktopRuntime?.isDesktop === true && Boolean(backup?.path || backup?.saved_natively);
        if (!backup?.saved || backup?.format !== 'sqlite' || (!mirror?.saved && !mirror?.path && !nativeSaved)) {
          throw new Error('لم يتم التحقق من حفظ نسخة SQLite خارج قاعدة التشغيل على الكمبيوتر. تم إلغاء تغيير النشاط ولم تُمس البيانات.');
        }
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (_) {
        throw new Error('تعذر حفظ إعداد النشاط محليًا. لم يتم تغيير قاعدة البيانات.');
      }
      profile = next;
      window.location.reload();
      return { changed: true, profile: next };
    },

    async filterProducts(products) {
      const rows = Array.isArray(products) ? products : [];
      return rows.filter(product => {
        const category = String(product.businessCategory || product.category || '').trim();
        if (!category) return true;
        return profile.activities.includes(category);
      });
    },

    formatProductIdentity(product, unit = {}) {
      if (this.isMotorcycle) return [product?.brand, product?.type, unit?.chassis, unit?.motor].filter(Boolean).join(' — ');
      const details = [product?.brand, product?.modelName || product?.model, unit?.color, unit?.storage].filter(Boolean);
      if (unit?.imei1) details.push(`IMEI: ${unit.imei1}`);
      if (unit?.serialNumber) details.push(`S/N: ${unit.serialNumber}`);
      return details.join(' — ');
    }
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