/* Offline product barcode label printing for QistERP. No external fonts or services. */
(() => {
  'use strict';
  const SIZES = Object.freeze({
    '30x20': { width: 30, height: 20, label: '30 × 20 مم' },
    '40x25': { width: 40, height: 25, label: '40 × 25 مم' },
    '50x30': { width: 50, height: 30, label: '50 × 30 مم' }
  });
  const CODE39 = Object.freeze({
    '*':'nwnnwnwnn','0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw',
    '5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
    'A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn',
    'F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
    'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn',
    'P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
    'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn',
    'Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn',
    '$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn'
  });
  let modal = null;
  const PREFS_KEY = 'qisterp_product_label_preferences_v1';
  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return {
        size: Object.prototype.hasOwnProperty.call(SIZES, saved.size) ? saved.size : '40x25',
        showName: saved.showName !== false,
        showPrice: saved.showPrice !== false,
        showShop: saved.showShop === true
      };
    } catch (_) { return { size: '40x25', showName: true, showPrice: true, showShop: false }; }
  }
  let state = { mode: 'single', products: [], selected: new Map(), search: '', category: 'all', ...loadPreferences(), sampleId: null };
  function savePreferences() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ size: state.size, showName: state.showName, showPrice: state.showPrice, showShop: state.showShop })); } catch (_) {}
  }
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char]));
  const productName = product => String(product?.modelName || product?.productName || product?.brand || 'منتج').trim();
  const productCode = product => String(product?.code || '').trim().toUpperCase();
  const money = value => Number(value || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) + ' ج.م';
  function barcodeSvg(code) {
    const normalized = productCode({ code });
    if (!normalized || [...normalized].some(char => !CODE39[char])) throw new Error('كود المنتج يحتوي على رموز لا يدعمها الباركود؛ يجب أن يتكون من أحرف إنجليزية وأرقام وشرطة أو نقطة.');
    const sequence = '*' + normalized + '*';
    const narrow = 1, wide = 2.5, gap = 1;
    let x = 0, bars = '';
    for (const char of sequence) {
      const pattern = CODE39[char];
      for (let i = 0; i < pattern.length; i++) {
        const width = pattern[i] === 'w' ? wide : narrow;
        if (i % 2 === 0) bars += '<rect x="' + x.toFixed(2) + '" y="0" width="' + width.toFixed(2) + '" height="34" fill="#111"/>';
        x += width;
      }
      x += gap;
    }
    return '<svg class="qisterp-label-barcode" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + x.toFixed(2) + ' 34" role="img" aria-label="Barcode ' + escapeHtml(normalized) + '" preserveAspectRatio="none">' + bars + '</svg>';
  }
  function labelHtml(product, options = {}) {
    const size = SIZES[state.size] || SIZES['40x25'];
    const code = productCode(product);
    const name = productName(product);
    let defaultShopName = 'المعرض'; try { defaultShopName = String(BRANDING.name || defaultShopName); } catch (_) {}
    const shop = String(options.shopName || defaultShopName);
    return '<article class="qisterp-product-label" style="width:' + size.width + 'mm;height:' + size.height + 'mm">' +
      (state.showShop ? '<div class="label-shop">' + escapeHtml(shop) + '</div>' : '') +
      (state.showName ? '<div class="label-name">' + escapeHtml(name) + '</div>' : '') +
      barcodeSvg(code) +
      '<div class="label-code">' + escapeHtml(code) + '</div>' +
      (state.showPrice ? '<div class="label-price">' + escapeHtml(money(product.price)) + '</div>' : '') +
      '</article>';
  }
  function getModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'qisterp-label-modal';
    modal.className = 'qisterp-label-modal-layer';
    modal.hidden = true;
    modal.innerHTML = `
      <section class="qisterp-label-dialog" role="dialog" aria-modal="true" aria-labelledby="qisterp-label-title">
        <header class="qisterp-label-head"><div><h3 id="qisterp-label-title">طباعة ملصقات المنتجات</h3><p>باركود كود المنتج وملصق صغير للطابعة الحرارية</p></div><button type="button" class="qisterp-label-close" aria-label="إغلاق">×</button></header>
        <div class="qisterp-label-content">
          <div class="qisterp-label-controls">
            <div class="label-size-row"><label for="qisterp-label-size">مقاس الملصق</label><select id="qisterp-label-size"><option value="30x20">30 × 20 مم</option><option value="40x25" selected>40 × 25 مم</option><option value="50x30">50 × 30 مم</option></select></div>
            <div class="label-toggle-row">
              <label><input type="checkbox" id="qisterp-label-show-name" checked> اسم المنتج</label>
              <label><input type="checkbox" id="qisterp-label-show-price" checked> السعر</label>
              <label><input type="checkbox" id="qisterp-label-show-shop"> اسم المعرض</label>
            </div>
            <div class="qisterp-label-preview-wrap"><div class="qisterp-label-preview-title">معاينة الملصق</div><div id="qisterp-label-preview"></div><div class="qisterp-label-hint">تأكد من اختيار نفس مقاس الملصق في إعدادات الطابعة قبل الطباعة.</div></div>
          </div>
          <div class="qisterp-label-bulk" id="qisterp-label-bulk" hidden>
            <div class="qisterp-label-bulk-tools"><select id="qisterp-label-category" aria-label="تصفية حسب فئة المنتج"><option value="all">كل الفئات</option></select><input type="search" id="qisterp-label-search" placeholder="ابحث بالاسم أو كود المنتج..."><button type="button" class="btn btn-secondary" id="qisterp-label-select-all">تحديد الكل</button><button type="button" class="btn btn-secondary" id="qisterp-label-clear-all">إلغاء التحديد</button></div>
            <div class="qisterp-label-bulk-summary" id="qisterp-label-bulk-summary">لم يتم تحديد منتجات</div>
            <div class="qisterp-label-product-list" id="qisterp-label-product-list"></div>
          </div>
          <div class="qisterp-label-single" id="qisterp-label-single" hidden>
            <div class="qisterp-label-product-summary" id="qisterp-label-product-summary"></div>
            <label class="qisterp-label-copies">عدد النسخ <input id="qisterp-label-copies" type="number" min="1" max="500" value="1" inputmode="numeric"></label>
          </div>
        </div>
        <footer class="qisterp-label-footer"><span id="qisterp-label-status" role="status" aria-live="polite"></span><div><button type="button" class="btn btn-secondary" id="qisterp-label-cancel">إلغاء</button><button type="button" class="btn btn-primary" id="qisterp-label-print"><i class="fa-solid fa-print"></i> طباعة الملصقات</button></div></footer>
      </section>`;
    document.body.appendChild(modal);
    modal.querySelector('.qisterp-label-close').addEventListener('click', close);
    modal.querySelector('#qisterp-label-cancel').addEventListener('click', close);
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    modal.querySelector('#qisterp-label-size').addEventListener('change', event => { state.size = event.target.value; savePreferences(); refreshPreview(); });
    modal.querySelector('#qisterp-label-show-name').addEventListener('change', event => { state.showName = event.target.checked; savePreferences(); refreshPreview(); });
    modal.querySelector('#qisterp-label-show-price').addEventListener('change', event => { state.showPrice = event.target.checked; savePreferences(); refreshPreview(); });
    modal.querySelector('#qisterp-label-show-shop').addEventListener('change', event => { state.showShop = event.target.checked; savePreferences(); refreshPreview(); });
    modal.querySelector('#qisterp-label-copies').addEventListener('input', refreshPreview);
    modal.querySelector('#qisterp-label-search').addEventListener('input', event => { state.search = event.target.value; renderProductList(); });
    modal.querySelector('#qisterp-label-category').addEventListener('change', event => { state.category = event.target.value || 'all'; renderProductList(); refreshPreview(); });
    modal.querySelector('#qisterp-label-select-all').addEventListener('click', () => {
      visibleProducts().forEach(product => state.selected.set(Number(product.id), state.selected.get(Number(product.id)) || 1));
      renderProductList(); refreshPreview();
    });
    modal.querySelector('#qisterp-label-clear-all').addEventListener('click', () => { state.selected.clear(); renderProductList(); refreshPreview(); });
    modal.querySelector('#qisterp-label-product-list').addEventListener('change', event => {
      const row = event.target.closest('[data-label-product]');
      if (!row) return;
      const id = Number(row.dataset.labelProduct);
      if (event.target.matches('[data-label-selected]')) {
        if (event.target.checked) state.selected.set(id, 1); else state.selected.delete(id);
      } else if (event.target.matches('[data-label-quantity]')) {
        const value = Math.max(1, Math.min(500, Number(event.target.value) || 1));
        state.selected.set(id, value);
      }
      renderProductList(); refreshPreview();
    });
    modal.querySelector('#qisterp-label-print').addEventListener('click', printLabels);
    return modal;
  }
  function close() { if (modal) { modal.hidden = true; document.body.classList.remove('qisterp-label-modal-open'); } }
  function currentSelectedProducts() {
    const byId = new Map(state.products.map(product => [Number(product.id), product]));
    const result = [];
    state.selected.forEach((quantity, id) => { const product = byId.get(Number(id)); if (product) result.push({ product, quantity }); });
    return result;
  }
  function visibleProducts() {
    const query = String(state.search || '').trim().toLocaleLowerCase('ar');
    return state.products.filter(product => {
      const category = String(product.businessCategory || product.category || '').toLowerCase();
      if (state.category !== 'all' && category !== state.category) return false;
      return !query || [productCode(product), productName(product), product.manufacturer]
        .filter(Boolean).join(' ').toLocaleLowerCase('ar').includes(query);
    });
  }
  function renderCategoryOptions() {
    if (!modal) return;
    const select = modal.querySelector('#qisterp-label-category');
    const labels = { mobiles: 'هواتف محمولة', accessories: 'إكسسوارات', homeware: 'أجهزة كهربائية ومنزلية', airpods: 'سماعات وإيربودز' };
    const categories = [...new Set(state.products.map(product => String(product.businessCategory || product.category || '').toLowerCase()).filter(Boolean))];
    select.replaceChildren(new Option('كل الفئات', 'all'));
    categories.forEach(category => select.add(new Option(labels[category] || category, category)));
    if (![...select.options].some(option => option.value === state.category)) state.category = 'all';
    select.value = state.category;
  }
  function renderProductList() {
    if (!modal || state.mode !== 'bulk') return;
    const host = modal.querySelector('#qisterp-label-product-list');
    host.replaceChildren();
    visibleProducts().forEach(product => {
      const id = Number(product.id), quantity = state.selected.get(id) || 1, selected = state.selected.has(id);
      const row = document.createElement('div'); row.className = 'qisterp-label-product-row'; row.dataset.labelProduct = String(id);
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = selected; check.dataset.labelSelected = '1'; check.setAttribute('aria-label','تحديد ' + productName(product));
      const details = document.createElement('div'); details.className = 'qisterp-label-product-info';
      const name = document.createElement('strong'); name.textContent = productName(product);
      const code = document.createElement('small'); code.textContent = 'الكود: ' + (productCode(product) || 'غير محدد');
      details.append(name, code);
      const qty = document.createElement('input'); qty.type = 'number'; qty.min = '1'; qty.max = '500'; qty.value = String(quantity); qty.disabled = !selected; qty.dataset.labelQuantity = '1'; qty.setAttribute('aria-label','عدد الملصقات للمنتج');
      row.append(check, details, qty); host.appendChild(row);
    });
    if (!host.childElementCount) { const empty = document.createElement('p'); empty.className = 'qisterp-label-empty'; empty.textContent = state.products.length ? 'لا توجد منتجات مطابقة للبحث أو الفئة المختارة.' : 'لا توجد منتجات في المخزون بعد. أضف المنتجات من صفحة المخزون أو المشتريات ثم افتح الملصقات مرة أخرى.'; host.appendChild(empty); }
  }
  function selectedSample() {
    if (state.mode === 'single') return state.products[0] || null;
    return currentSelectedProducts()[0]?.product || state.products[0] || null;
  }
  function refreshPreview() {
    if (!modal) return;
    const preview = modal.querySelector('#qisterp-label-preview');
    const product = selectedSample();
    preview.replaceChildren();
    if (product) {
      try {
        const wrapper = document.createElement('div');
        wrapper.className = 'qisterp-label-preview-surface';
        wrapper.innerHTML = labelHtml(product);
        preview.appendChild(wrapper);
      } catch (error) {
        const warning = document.createElement('p'); warning.className = 'qisterp-label-empty'; warning.textContent = error.message; preview.appendChild(warning);
      }
    } else {
      const empty = document.createElement('p'); empty.className = 'qisterp-label-empty'; empty.textContent = 'اختر منتجًا لعرض معاينة الملصق.'; preview.appendChild(empty);
    }
    const summary = modal.querySelector('#qisterp-label-bulk-summary');
    if (state.mode === 'bulk') {
      const selected = currentSelectedProducts();
      const count = selected.reduce((total,item) => total + item.quantity, 0);
      summary.textContent = selected.length + ' منتج محدد — ' + count + ' ملصق';
    }
    const status = modal.querySelector('#qisterp-label-status');
    status.textContent = state.mode === 'single'
      ? 'عدد الملصقات: ' + Math.max(1, Math.min(500, Number(modal.querySelector('#qisterp-label-copies').value) || 1))
      : 'عدد الملصقات: ' + currentSelectedProducts().reduce((total,item) => total + item.quantity, 0);
  }
  function open(options) {
    const instance = getModal();
    state = { ...state, ...options, selected: options.selected || new Map(), search: '' };
    instance.querySelector('#qisterp-label-size').value = state.size;
    instance.querySelector('#qisterp-label-show-name').checked = state.showName;
    instance.querySelector('#qisterp-label-show-price').checked = state.showPrice;
    instance.querySelector('#qisterp-label-show-shop').checked = state.showShop;
    instance.querySelector('#qisterp-label-bulk').hidden = state.mode !== 'bulk';
    instance.querySelector('#qisterp-label-single').hidden = state.mode !== 'single';
    instance.querySelector('#qisterp-label-title').textContent = state.mode === 'single' ? 'طباعة ملصق المنتج' : 'طباعة ملصقات المنتجات';
    instance.querySelector('#qisterp-label-search').value = '';
    instance.querySelector('#qisterp-label-copies').value = String(state.copies || 1);
    renderCategoryOptions();
    instance.querySelector('#qisterp-label-category').value = state.category;
    if (state.mode === 'single') {
      const product = state.products[0];
      instance.querySelector('#qisterp-label-product-summary').textContent = productName(product) + ' — ' + productCode(product);
    } else renderProductList();
    instance.hidden = false;
    document.body.classList.add('qisterp-label-modal-open');
    refreshPreview();
  }
  async function openSingle(id) {
    try {
      const product = await window.MotoDB.getById('products', Number(id));
      if (!product) { alert('تعذر العثور على المنتج.'); return; }
      state.size = state.size || '40x25';
      open({ mode: 'single', products: [product], selected: new Map(), copies: 1 });
    } catch (error) { alert('تعذر تحميل بيانات المنتج: ' + String(error?.message || error)); }
  }
  async function openBulk() {
    try {
      const products = await window.MotoDB.getAll('products');
      state.size = state.size || '40x25';
      open({ mode: 'bulk', products: products || [], selected: new Map(), category: 'all' });
    } catch (error) { alert('تعذر تحميل قائمة المنتجات: ' + String(error?.message || error)); }
  }
  function collectLabels() {
    if (state.mode === 'single') {
      const product = state.products[0];
      const count = Math.max(1, Math.min(500, Number(modal.querySelector('#qisterp-label-copies').value) || 1));
      return Array.from({ length: count }, () => product);
    }
    return currentSelectedProducts().flatMap(item => Array.from({ length: item.quantity }, () => item.product));
  }
  function printLabels() {
    const products = collectLabels();
    if (!products.length) { alert('حدد منتجًا واحدًا على الأقل لطباعة الملصقات.'); return; }
    if (products.length > 500) { alert('الحد الأقصى للطباعة في المرة الواحدة هو 500 ملصق.'); return; }
    let labels = '';
    try { labels = products.map(product => labelHtml(product)).join(''); }
    catch (error) { alert(error.message); return; }
    const size = SIZES[state.size] || SIZES['40x25'];
    const title = 'ملصقات المنتجات - QistERP';
    const css = `@page{size:${size.width}mm ${size.height}mm;margin:0}
      html,body{margin:0;padding:0;background:#fff}
      body{font-family:Arial,sans-serif;color:#111}
      .qisterp-product-label{box-sizing:border-box;width:${size.width}mm;height:${size.height}mm;padding:1mm 1.2mm;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:space-around;gap:.35mm;border:0;background:#fff;page-break-after:always;break-after:page}
      .qisterp-product-label:last-child{page-break-after:auto;break-after:auto}
      .label-shop{font-size:5.8pt;line-height:1;max-height:2.8mm;overflow:hidden;font-weight:700}
      .label-name{width:100%;font-size:6.2pt;line-height:1.05;text-align:center;max-height:3.2mm;overflow:hidden;font-weight:700;white-space:nowrap}
      .qisterp-label-barcode{display:block;width:92%;height:9mm;max-height:9mm}
      .label-code{font-size:6pt;font-weight:700;line-height:1;letter-spacing:.15pt}
      .label-price{font-size:6.5pt;font-weight:700;line-height:1}
      @media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.setAttribute('aria-hidden','true');
    Object.assign(frame.style,{position:'fixed',width:'1px',height:'1px',right:'-10000px',bottom:'-10000px',border:'0'});
    frame.onload = () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (error) { alert('تعذر فتح نافذة الطباعة: ' + String(error?.message || error)); }
    };
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    doc.open();
    doc.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title><style>' + css + '</style></head><body>' + labels + '</body></html>');
    doc.close();
    window.setTimeout(() => { if (frame.isConnected) frame.remove(); }, 60000);
  }
  window.App = window.App || {};
  window.App.ProductLabels = Object.freeze({ openSingle, openBulk, sizes: SIZES });
})();