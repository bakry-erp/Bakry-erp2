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

    _key(item) {
      return item.kind === 'unit' ? 'unit:' + item.unit.id : 'product:' + item.product.id;
    },
    _findSelected() {
      const key = String(document.getElementById('cashier-item-select')?.value || '');
      return this._inventory.find(item => this._key(item) === key) || null;
    },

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
        const lists = currentLists();
        const products = lists.products;
        const units = lists.units;
        const productMap = new Map(products.map(product => [Number(product.id), product]));
        const branchSelect = document.getElementById('cashier-branch-select');
        const knownBranches = [...new Set(getBranches(units).map(value => String(value || '').trim()).filter(Boolean))];
        if (!knownBranches.length) knownBranches.push('الفرع الرئيسي');
        if (branchSelect) {
          const signature = knownBranches.join('|');
          if (branchSelect.dataset.branchSignature !== signature) {
            const previous = branchSelect.value;
            branchSelect.replaceChildren();
            knownBranches.forEach(branch => branchSelect.add(new Option(branch, branch)));
            branchSelect.dataset.branchSignature = signature;
            const savedBranch = window.BakryTenantStorage?.get?.('motomax_local_branch') || '';
            branchSelect.value = knownBranches.includes(previous) ? previous
              : knownBranches.includes(savedBranch) ? savedBranch : knownBranches[0];
          }
        }
        const selectedBranch = branchSelect?.value || knownBranches[0];
        const allowed = new Set(profile.current.activities);
        const physical = units
          .filter(unit => String(unit.status || '') === 'متاح')
          .filter(unit => !selectedBranch || String(unit.branch || 'الفرع الرئيسي') === selectedBranch)
          .map(unit => ({ unit, product: productMap.get(Number(unit.productId)), kind: 'unit' }))
          .filter(row => row.product && allowed.has(categoryOf(row.product, row.unit, profile)))
          .filter(row => ['mobiles', 'motorcycles'].includes(categoryOf(row.product, row.unit, profile)));
        const bulk = products
          .filter(product => {
            const category = categoryOf(product, null, profile);
            return allowed.has(category) && !['mobiles', 'motorcycles'].includes(category)
              && Number(product.stockQuantity || 0) > 0;
          })
          .map(product => ({ unit: null, product, kind: 'product' }));
        this._inventory = [...physical, ...bulk];
        const previous = String(select.value || '');
        select.replaceChildren(new Option(this._inventory.length ? 'اختر الصنف المتاح للبيع' : 'لا توجد أصناف متاحة للبيع', ''));
        this._inventory.forEach(item => {
          const label = item.kind === 'unit'
            ? unitLabel(item.unit, item.product, profile)
            : (item.product.brand || item.product.productName || item.product.modelName || 'منتج');
          select.add(new Option(label, this._key(item)));
        });
        if (this._inventory.some(item => this._key(item) === previous)) select.value = previous;
        this.renderInventoryCards();
        this.onItemChange();
        if (feedback) feedback.textContent = 'الأصناف المتاحة للبيع في الفرع المختار: ' + this._inventory.length + '.';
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
        host.innerHTML = '<div class="empty-state">لا توجد أصناف متاحة للبيع في الفرع المختار.</div>';
        return;
      }
      host.replaceChildren();
      const profile = getProfile();
      this._inventory.forEach(item => {
        const unit = item.unit;
        const product = item.product;
        const key = this._key(item);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'cashier-item-card';
        card.dataset.itemKey = key;
        const identity = item.kind === 'unit'
          ? unitLabel(unit, product, profile)
          : 'المتاح: ' + Number(product.stockQuantity || 0) + ' وحدة';
        const price = Number(product.price ?? unit?.price ?? 0);
        const name = product.modelName || product.brand || product.productName || 'منتج';
        const icon = categoryOf(product, unit, profile) === 'mobiles' ? 'fa-mobile-screen-button' : 'fa-box-open';
        card.innerHTML = '<span class="cashier-item-icon"><i class="fa-solid ' + icon + '"></i></span>' +
          '<span class="cashier-item-copy"><strong>' + esc(name) + '</strong><small>' + esc(identity) + '</small>' +
          '<em>' + (price > 0 ? price.toLocaleString('ar-EG') + ' ج.م' : 'حدد سعر البيع') +
          (item.kind === 'product' ? ' / وحدة' : '') + '</em></span>' +
          '<span class="cashier-stock-mark"><i class="fa-solid fa-check"></i></span>';
        card.addEventListener('click', () => {
          const itemSelect = document.getElementById('cashier-item-select');
          if (!itemSelect) return;
          itemSelect.value = key;
          this.onItemChange();
        });
        host.append(card);
      });
    },

    onItemChange() {
      const selected = this._findSelected();
      const priceInput = document.getElementById('cashier-sale-price');
      const quantityInput = document.getElementById('cashier-quantity');
      if (selected && priceInput && !priceInput.dataset.manualPrice) {
        priceInput.value = Number(selected.product.price ?? selected.unit?.price ?? 0) || '';
      }
      if (quantityInput) {
        const serialized = selected?.kind === 'unit';
        quantityInput.disabled = serialized;
        quantityInput.max = selected?.kind === 'product' ? String(Number(selected.product.stockQuantity || 0)) : '1';
        quantityInput.value = '1';
      }
      const key = selected ? this._key(selected) : '';
      document.querySelectorAll('.cashier-item-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.itemKey === key);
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
      if (button) {
        button.disabled = true;
        button.dataset.originalText = button.innerHTML;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ تسجيل البيع…';
      }
      try {
        const profile = getProfile();
        if (!profile?.isCashier) fail('طريقة البيع الحالية ليست وضع الكاشير.');
        await window.MotoDB.ensureReady();
        const item = this._findSelected();
        if (!item) fail('اختر صنفًا متاحًا من المخزون أولًا.');
        const requestedBranch = String(document.getElementById('cashier-branch-select')?.value || '').trim();
        const unitPrice = Number(document.getElementById('cashier-sale-price')?.value || 0);
        const customerName = String(document.getElementById('cashier-customer-name')?.value || '').trim() || 'عميل نقدي';
        const paymentMethod = String(document.getElementById('cashier-payment-method')?.value || 'نقدي');
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) fail('أدخل سعر بيع صحيحًا أكبر من صفر.');
        const quantity = item.kind === 'unit'
          ? 1
          : Math.max(1, Math.floor(Number(document.getElementById('cashier-quantity')?.value || 1)));
        const product = await window.MotoDB.getById('products', item.product.id);
        if (!product) fail('الصنف المرتبط غير موجود في كتالوج المنتجات.');
        const unit = item.kind === 'unit' ? await window.MotoDB.getById('units', item.unit.id) : null;
        const category = categoryOf(product, unit, profile);
        if (!profile.current.activities.includes(category)) fail('هذا الصنف لا ينتمي إلى الأنشطة المحددة في إعدادات المنشأة.');
        if (item.kind === 'unit') {
          if (!unit || unit.status !== 'متاح') fail('الوحدة لم تعد متاحة للبيع. حدّث المخزون واختر وحدة أخرى.');
          if (category === 'mobiles' && !String(unit.serialNumber || '').trim()) fail('الهاتف المختار لا يحمل الرقم التسلسلي. أكمل بيانات الجهاز أولاً.');
          const validImei = value => {
            const digits = String(value || '');
            if (!/^\d{15}$/.test(digits)) return false;
            let sum = 0;
            for (let index = digits.length - 1, parity = 0; index >= 0; index--, parity++) {
              let digit = Number(digits[index]);
              if (parity % 2 === 1) { digit *= 2; if (digit > 9) digit -= 9; }
              sum += digit;
            }
            return sum % 10 === 0;
          };
          if (category === 'mobiles' && !validImei(unit.imei1)) fail('الهاتف المختار لا يحمل IMEI 1 صالحًا. أكمل بيانات الجهاز أولاً.');
          if (category === 'mobiles' && unit.imei2 && !validImei(unit.imei2)) fail('IMEI 2 المسجل للهاتف غير صالح؛ راجع بيانات الجهاز أولاً.');
          const branch = String(unit.branch || requestedBranch || 'الفرع الرئيسي');
          if (requestedBranch && branch !== requestedBranch) fail('الوحدة المختارة لا تتبع فرع البيع المحدد.');
        } else {
          const stock = Math.max(0, Math.floor(Number(product.stockQuantity || 0)));
          if (stock < quantity) fail('الكمية المتاحة ' + stock + ' فقط؛ لا يمكن بيع ' + quantity + '.');
        }
        if (!window.MotoDB.commitBusinessBundle) fail('قاعدة البيانات لا تدعم حفظ فاتورة الكاشير كمعاملة ذرّية.');
        const now = new Date();
        const timestamp = localDateTime(now);
        const date = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
        const saleId = window.MotoDB.makeCloudLocalId();
        const invoiceNo = await window.MotoDB.generateNextInvoiceNo();
        const transactionCode = await window.MotoDB.generateNextTxCode();
        const totalAmount = Number((unitPrice * quantity).toFixed(2));
        const unitUpdated = unit ? {
          ...unit, status: 'مباع', soldPrice: totalAmount, soldDate: date, soldInvoiceNo: invoiceNo
        } : null;
        const sale = {
          id: saleId,
          _cloudUuid: window.MotoDB.makeRecordUuid(),
          _cloudRevision: 0,
          invoiceNo,
          type: 'cash',
          saleKind: 'cash',
          customerId: null,
          customerName,
          productId: Number(product.id),
          productName: String(product.modelName || product.brand || product.productName || 'منتج'),
          productCode: product.code || '',
          productManufacturer: product.manufacturer || '',
          productModel: product.modelName || product.model || '',
          businessCategory: category,
          unitId: unit ? Number(unit.id) : null,
          serialNumber: unit?.serialNumber || '',
          imei1: unit?.imei1 || '',
          imei2: unit?.imei2 || '',
          quantity,
          branch: unit?.branch || requestedBranch || 'الفرع الرئيسي',
          branchUuid: window.BakryBranchIdentity?.uuidForName?.(unit?.branch || requestedBranch || 'الفرع الرئيسي') || null,
          originalPrice: Number(product.price || 0) * quantity,
          unitPrice,
          salePrice: totalAmount,
          saleDate: date,
          notes: '',
          paymentMethod,
          paidAmount: totalAmount,
          remainingAmount: 0
        };
        const identity = unit?.serialNumber || unit?.imei1 || unit?.chassis || ('الكمية ' + quantity);
        const transaction = {
          code: transactionCode,
          date: timestamp,
          type: 'قبض',
          transactionType: 'in',
          category: 'مبيعات كاش',
          amount: totalAmount,
          description: 'فاتورة كاش ' + invoiceNo + ' — ' + (product.modelName || product.brand || 'منتج') + ' — ' + identity,
          refId: saleId,
          saleId: Number(saleId),
          unitId: unit ? Number(unit.id) : null,
          productId: Number(product.id),
          quantity,
          customerId: null,
          sourceKind: 'cash-sale',
          sourceId: String(saleId),
          paymentMethod,
          user: (typeof currentRole !== 'undefined' && currentRole === 'admin') ? 'Admin' : 'موظف مبيعات'
        };
        const details = 'بيع كاش ' + invoiceNo + ' لصنف ' + (product.modelName || product.brand || 'منتج') +
          ' — كمية ' + quantity + ' — تحديث المخزون والخزينة في معاملة SQLite واحدة.';
        if (item.kind === 'product') {
          if (typeof window.MotoDB.commitQuantitySale !== 'function') {
            fail('إصدار قاعدة البيانات لا يدعم الخصم الآمن للرصيد الكمي. لم يتم تسجيل الفاتورة.');
          }
          await window.MotoDB.commitQuantitySale({
            productId: Number(product.id),
            quantity,
            sale,
            transaction,
            details
          });
        } else {
          if (!unitUpdated) fail('تعذر تجهيز الوحدة الفردية للبيع.');
          await window.MotoDB.commitBusinessBundle([
            { store: 'units', method: 'put', value: unitUpdated },
            { store: 'sales', method: 'add', value: sale },
            { store: 'transactions', method: 'add', value: transaction }
          ], { details });
        }
        if (feedback) feedback.textContent = 'تم تسجيل الفاتورة ' + invoiceNo + ' — كمية ' + quantity + ' — ' + totalAmount.toLocaleString('ar-EG') + ' ج.م.';
        window.App?.showDesktopToast?.('تم تسجيل فاتورة كاش', invoiceNo + ' — ' + totalAmount.toLocaleString('ar-EG') + ' ج.م', { kind: 'success', category: 'sales' });
        await window.App.loadAllData();
        await this.loadInventory();
        const shouldPrint = await (window.BakryDialogs?.confirm?.('تم تسجيل الفاتورة ' + invoiceNo + ' بنجاح. هل تريد عرض وطباعة الفاتورة؟') || Promise.resolve(false));
        if (shouldPrint && window.App?.Sales?.viewInvoice) await window.App.Sales.viewInvoice(saleId);
        document.getElementById('cashier-customer-name').value = '';
        const quantityField = document.getElementById('cashier-quantity');
        if (quantityField) quantityField.value = '1';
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
