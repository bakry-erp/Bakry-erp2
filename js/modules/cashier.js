/* Local multi-activity point-of-sale module. Uses the active profile's SQLite database only. */
(() => {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function localDateTime(date = new Date()) {
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function getProfile() {
    return window.BakryBusinessProfile || null;
  }

  function categoryOf(product, unit, profile) {
    const stored = String(product?.businessCategory || product?.category || unit?.businessCategory || '').trim().toLowerCase();
    if (stored) return stored;
    return profile?.isMotorcycle ? 'motorcycles' : '';
  }

  function unitLabel(unit, product, profile) {
    return profile?.formatProductIdentity?.(product, unit)
      || [product?.brand, product?.modelName || product?.model, unit?.serialNumber, unit?.imei1].filter(Boolean).join(' — ');
  }

  function currentLists() {
    let products = [], units = [];
    try { if (typeof allProducts !== 'undefined' && Array.isArray(allProducts)) products = allProducts; } catch (_) {}
    try { if (typeof allUnits !== 'undefined' && Array.isArray(allUnits)) units = allUnits; } catch (_) {}
    if (!products.length && Array.isArray(window.allProducts)) products = window.allProducts;
    if (!units.length && Array.isArray(window.allUnits)) units = window.allUnits;
    return { products, units };
  }

  function getBranches(units) {
    try {
      if (typeof BRANCHES !== 'undefined' && Array.isArray(BRANCHES) && BRANCHES.length) return BRANCHES;
    } catch (_) {}
    return [...new Set(units.map(unit => String(unit.branch || '').trim()).filter(Boolean))];
  }

  const Cashier = {
    _inventory: [],
    _busy: false,
    _branchSignature: '',

    async loadInventory() {
      const host = document.getElementById('cashier-inventory-grid');
      const select = document.getElementById('cashier-item-select');
      const feedback = document.getElementById('cashier-feedback');
      if (!host || !select) return [];
      if (!window.MotoDB?.ensureReady || !window.App?.loadAllData) {
        if (feedback) feedback.textContent = 'تعذر تجهيز قاعدة البيانات المحلية للكاشير.';
        return [];
      }
      try {
        await window.MotoDB.ensureReady();
        await window.App.loadAllData();
        const profile = getProfile();
        if (!profile?.isCashier) return [];
        const { products, units } = currentLists();
        const productMap = new Map(products.map(product => [Number(product.id), product]));
        const branchSelect = document.getElementById('cashier-branch-select');
        const knownBranches = [...new Set(getBranches(units).map(value => String(value || '').trim()).filter(Boolean))];
        if (!knownBranches.length) knownBranches.push('الفرع الرئيسي');
        if (branchSelect) {
          const signature = knownBranches.join('|');
          if (branchSelect.dataset.branchSignature !== signature) {
            const previous = branchSelect.value;
            branchSelect.replaceChildren();
            knownBranches.forEach(branch => {
              const option = document.createElement('option');
              option.value = branch;
              option.textContent = branch;
              branchSelect.append(option);
            });
            branchSelect.dataset.branchSignature = signature;
            const savedBranch = window.BakryTenantStorage?.get?.('motomax_local_branch') || '';
            branchSelect.value = knownBranches.includes(previous) ? previous
              : knownBranches.includes(savedBranch) ? savedBranch : knownBranches[0];
          }
        }
        const selectedBranch = branchSelect?.value || knownBranches[0];
        const allowed = new Set(profile.current.activities);
        this._inventory = units
          .filter(unit => String(unit.status || '') === 'متاح')
          .filter(unit => !selectedBranch || String(unit.branch || 'الفرع الرئيسي') === selectedBranch)
          .map(unit => ({ unit, product: productMap.get(Number(unit.productId)) }))
          .filter(row => row.product && allowed.has(categoryOf(row.product, row.unit, profile)));
        const previousId = Number(select.value || 0);
        select.replaceChildren();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = this._inventory.length ? 'اختر الصنف من المخزون المتاح' : 'لا توجد أصناف متاحة في هذا الفرع';
        select.append(placeholder);
        this._inventory.forEach(({ unit, product }) => {
          const option = document.createElement('option');
          option.value = String(unit.id);
          option.textContent = unitLabel(unit, product, profile);
          select.append(option);
        });
        if (this._inventory.some(row => Number(row.unit.id) === previousId)) select.value = String(previousId);
        this.renderInventoryCards();
        this.onItemChange();
        if (feedback) feedback.textContent = `المتاح للبيع في الفرع المحدد: ${this._inventory.length} وحدة.`;
        return this._inventory;
      } catch (error) {
        console.error('Cashier inventory load failed:', error);
        host.innerHTML = '<div class="empty-state">تعذر تحميل المخزون. تحقق من اتصال قاعدة SQLite المحلية ثم أعد المحاولة.</div>';
        if (feedback) feedback.textContent = error?.message || String(error);
        return [];
      }
    },

    renderInventoryCards() {
      const host = document.getElementById('cashier-inventory-grid');
      if (!host) return;
      if (!this._inventory.length) {
        host.innerHTML = '<div class="empty-state">لا توجد وحدات متاحة للبيع في الفرع المختار.</div>';
        return;
      }
      host.replaceChildren();
      const profile = getProfile();
      this._inventory.forEach(({ unit, product }) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'cashier-item-card';
        card.dataset.unitId = String(unit.id);
        const identity = unitLabel(unit, product, profile);
        const price = Number(product.price ?? unit.price ?? 0);
        card.innerHTML = `
          <span class="cashier-item-icon"><i class="fa-solid ${profile?.hasActivity?.('mobiles') ? 'fa-mobile-screen-button' : 'fa-box-open'}"></i></span>
          <span class="cashier-item-copy">
            <strong>${esc(product.modelName || product.brand || 'منتج')}</strong>
            <small>${esc(identity)}</small>
            <em>${price > 0 ? price.toLocaleString('ar-EG') + ' ج.م' : 'حدد سعر البيع'}</em>
          </span>
          <span class="cashier-stock-mark"><i class="fa-solid fa-check"></i></span>`;
        card.addEventListener('click', () => {
          const select = document.getElementById('cashier-item-select');
          if (!select) return;
          select.value = String(unit.id);
          this.onItemChange();
        });
        host.append(card);
      });
    },

    onItemChange() {
      const select = document.getElementById('cashier-item-select');
      const priceInput = document.getElementById('cashier-sale-price');
      const selectedId = Number(select?.value || 0);
      const selected = this._inventory.find(row => Number(row.unit.id) === selectedId);
      if (selected && priceInput && !priceInput.dataset.manualPrice) {
        priceInput.value = Number(selected.product.price ?? selected.unit.price ?? 0) || '';
      }
      document.querySelectorAll('.cashier-item-card').forEach(card => {
        card.classList.toggle('selected', Number(card.dataset.unitId) === selectedId);
      });
    },

    async completeSale() {
      if (this._busy) return;
      const feedback = document.getElementById('cashier-feedback');
      const button = document.getElementById('cashier-complete-sale');
      const fail = message => {
        if (feedback) feedback.textContent = message;
        throw new Error(message);
      };
      this._busy = true;
      if (button) { button.disabled = true; button.dataset.originalText = button.innerHTML; button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ تسجيل البيع…'; }
      try {
        const profile = getProfile();
        if (!profile?.isCashier) fail('طريقة البيع الحالية ليست وضع الكاشير.');
        await window.MotoDB.ensureReady();
        const unitId = Number(document.getElementById('cashier-item-select')?.value || 0);
        const requestedBranch = String(document.getElementById('cashier-branch-select')?.value || '').trim();
        const price = Number(document.getElementById('cashier-sale-price')?.value || 0);
        const customerName = String(document.getElementById('cashier-customer-name')?.value || '').trim() || 'عميل نقدي';
        const paymentMethod = String(document.getElementById('cashier-payment-method')?.value || 'نقدي');
        if (!Number.isSafeInteger(unitId) || unitId <= 0) fail('اختر وحدة متاحة من المخزون أولاً.');
        if (!Number.isFinite(price) || price <= 0) fail('أدخل سعر بيع صحيحًا أكبر من صفر.');
        const unit = await window.MotoDB.getById('units', unitId);
        if (!unit || unit.status !== 'متاح') fail('الوحدة لم تعد متاحة للبيع. حدّث المخزون واختر وحدة أخرى.');
        const product = await window.MotoDB.getById('products', unit.productId);
        if (!product) fail('الصنف المرتبط بالوحدة غير موجود.');
        const category = categoryOf(product, unit, profile);
        if (!profile.current.activities.includes(category)) fail('هذا الصنف لا ينتمي إلى الأنشطة المحددة في إعدادات المنشأة.');
        const branch = String(unit.branch || requestedBranch || 'الفرع الرئيسي');
        if (requestedBranch && branch !== requestedBranch) fail('الوحدة المختارة لا تتبع فرع البيع المحدد. اختر وحدة من نفس الفرع.');
        if (!window.MotoDB.commitBusinessBundle) fail('إصدار قاعدة البيانات لا يدعم الحفظ الذري لفاتورة الكاشير.');
        const now = new Date();
        const timestamp = localDateTime(now);
        const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const saleId = window.MotoDB.makeCloudLocalId();
        const invoiceNo = await window.MotoDB.generateNextInvoiceNo();
        const transactionCode = await window.MotoDB.generateNextTxCode();
        const unitUpdated = {
          ...unit,
          status: 'مباع',
          soldPrice: price,
          soldDate: date,
          soldInvoiceNo: invoiceNo
        };
        const sale = {
          id: saleId,
          _cloudUuid: window.MotoDB.makeRecordUuid(),
          _cloudRevision: 0,
          invoiceNo,
          type: 'cash',
          saleKind: 'cash',
          customerId: null,
          customerName,
          unitId: Number(unit.id),
          businessCategory: category,
          productName: String(product.modelName || product.brand || 'منتج'),
          productCode: product.code || '',
          productManufacturer: product.manufacturer || '',
          productModel: product.modelName || product.model || '',
          serialNumber: unit.serialNumber || '',
          imei1: unit.imei1 || '',
          imei2: unit.imei2 || '',
          branch,
          branchUuid: window.BakryBranchIdentity?.uuidForName?.(branch) || null,
          originalPrice: Number(product.price || 0),
          salePrice: price,
          saleDate: date,
          notes: '',
          paymentMethod,
          paidAmount: price,
          remainingAmount: 0
        };
        const transaction = {
          code: transactionCode,
          date: timestamp,
          type: 'قبض',
          transactionType: 'in',
          category: 'مبيعات كاش',
          amount: price,
          description: `فاتورة كاش ${invoiceNo} — ${product.modelName || product.brand || 'منتج'} — ${unit.serialNumber || unit.imei1 || unit.chassis || unit.id}`,
          refId: saleId,
          saleId: Number(saleId),
          unitId: Number(unit.id),
          customerId: null,
          sourceKind: 'cash-sale',
          sourceId: String(saleId),
          paymentMethod,
          user: (typeof currentRole !== 'undefined' && currentRole === 'admin') ? 'Admin' : 'موظف مبيعات'
        };
        await window.MotoDB.commitBusinessBundle([
          { store: 'units', method: 'put', value: unitUpdated },
          { store: 'sales', method: 'add', value: sale },
          { store: 'transactions', method: 'add', value: transaction }
        ], { details: `بيع نقدي ${invoiceNo} من مخزون ${profile.current.activities.join('+')} وتحديث الوحدة والخزينة داخل معاملة SQLite واحدة.` });
        if (feedback) feedback.textContent = `تم تسجيل الفاتورة ${invoiceNo} بقيمة ${price.toLocaleString('ar-EG')} ج.م.`;
        window.App?.showDesktopToast?.('تم تسجيل فاتورة كاش', `${invoiceNo} — ${price.toLocaleString('ar-EG')} ج.م`, { kind: 'success', category: 'sales' });
        await window.App.loadAllData();
        await this.loadInventory();
        const shouldPrint = await (window.BakryDialogs?.confirm?.(`تم تسجيل الفاتورة ${invoiceNo} بنجاح. هل تريد عرض وطباعة الفاتورة؟`) || Promise.resolve(false));
        if (shouldPrint && window.App?.Sales?.viewInvoice) await window.App.Sales.viewInvoice(saleId);
        document.getElementById('cashier-customer-name').value = '';
      } catch (error) {
        console.error('Cashier sale failed:', error);
        if (feedback && !feedback.textContent) feedback.textContent = error?.message || String(error);
        if (error?.message && !String(feedback?.textContent || '').includes(error.message)) {
          if (feedback) feedback.textContent = error.message;
        }
        window.App?.showToast?.(error?.message || 'تعذر تسجيل البيع. لم يتم اعتماد معاملة جزئية.', 'warning');
      } finally {
        this._busy = false;
        if (button) {
          button.disabled = false;
          button.innerHTML = button.dataset.originalText || '<i class="fa-solid fa-check"></i> إتمام البيع وإصدار الفاتورة';
          delete button.dataset.originalText;
        }
      }
    }
  };

  window.BakryCashier = Cashier;
})();
