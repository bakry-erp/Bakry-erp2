/* Bakry ERP V9.4.21 R6.5 HF65 — independent outgoing register with license lookup. */
(() => {
  'use strict';

  const STORE = 'outgoing_records';
  const baseFields = [
    ['name', 'الاسم', 'name'],
    ['nid', 'الرقم القومي', 'nid'],
    ['trader', 'اسم التاجر', 'trader'],
    ['licenseNumber', 'رقم الرخصة', 'license']
  ];
  const motorcycleFields = [
    ['chassis', 'رقم الشاسيه', 'chassis'],
    ['motor', 'رقم الموتور', 'motor']
  ];
  const genericFields = [
    ['referenceNumber1', 'رقم التعريف الأول (Serial / IMEI)', 'chassis'],
    ['referenceNumber2', 'رقم التعريف الثاني (اختياري)', 'motor']
  ];
  const tailFields = [
    ['outgoingNumber', 'رقم الصادر', 'number'],
    ['issueDate', 'تاريخ الصدور', 'date'],
    ['authority', 'جهة الصدور', 'authority']
  ];
  const isMotorcycle = () => window.BakryBusinessProfile?.isMotorcycle === true;
  const fields = () => [...baseFields, ...(isMotorcycle() ? motorcycleFields : genericFields), ...tailFields];
  const byKey = key => {
    const row = [...baseFields, ...motorcycleFields, ...tailFields].find(item => item[0] === key)
      || (key === 'referenceNumber1' ? genericFields[0] : key === 'referenceNumber2' ? genericFields[1] : null);
    return row ? `outgoing-${row[2]}` : null;
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const normalize = value => String(value ?? '').trim().toLocaleLowerCase('ar');
  const dateLabel = value => value ? (window.BakryDateFields?.formatDate(value) || value) : '—';

  App.OutgoingRegister = {
    rows: [],
    filtered: [],
    page: 1,
    pageSize: 10,
    loading: false,
    saving: false,

    async render() {
      this.applyActivityFields();
      await this.load();
      this.search();
    },

    applyActivityFields() {
      const motorcycle = isMotorcycle();
      const chassis = document.getElementById('outgoing-chassis');
      const motor = document.getElementById('outgoing-motor');
      const chassisGroup = chassis?.closest('.form-group');
      const motorGroup = motor?.closest('.form-group');
      const chassisLabel = chassisGroup?.querySelector('label');
      const motorLabel = motorGroup?.querySelector('label');
      const chassisHelp = chassisGroup?.querySelector('small');
      if (chassisGroup) chassisGroup.hidden = false;
      if (motorGroup) motorGroup.hidden = false;
      if (chassisLabel) chassisLabel.textContent = motorcycle ? 'رقم الشاسيه' : 'رقم التعريف الأول (Serial / IMEI)';
      if (motorLabel) motorLabel.textContent = motorcycle ? 'رقم الموتور' : 'رقم التعريف الثاني (اختياري)';
      if (chassis) {
        chassis.required = motorcycle;
        chassis.placeholder = motorcycle ? 'رقم الشاسيه' : 'Serial Number أو IMEI';
      }
      if (motor) {
        motor.required = false;
        motor.placeholder = motorcycle ? 'رقم الموتور' : 'IMEI إضافي أو معرّف آخر';
      }
      if (chassisHelp) chassisHelp.hidden = true;
      const search = document.getElementById('outgoing-search');
      if (search) search.placeholder = motorcycle
        ? 'بحث بالاسم أو الرقم القومي أو الرخصة أو الشاسيه أو الموتور...'
        : 'بحث بالاسم أو الرقم القومي أو رقم الرخصة أو Serial أو IMEI أو رقم الصادر...';
      const table = document.getElementById('outgoing-table-body')?.closest('table');
      const head = table?.querySelector('thead tr');
      if (head) head.innerHTML = motorcycle
        ? '<th>الاسم</th><th>الرقم القومي</th><th>اسم التاجر</th><th>رقم الرخصة</th><th>الشاسيه</th><th>الموتور</th><th>رقم الصادر</th><th>تاريخ الصدور</th><th>جهة الصدور</th><th>إجراءات</th>'
        : '<th>الاسم</th><th>الرقم القومي</th><th>اسم التاجر</th><th>رقم الرخصة</th><th>معرّف الوحدة 1</th><th>معرّف الوحدة 2</th><th>رقم الصادر</th><th>تاريخ الصدور</th><th>جهة الصدور</th><th>إجراءات</th>';
    },

    async load() {
      if (this.loading) return;
      this.loading = true;
      try {
        await MotoDB.ensureReady();
        const rows = await MotoDB.getAll(STORE);
        this.rows = Array.isArray(rows) ? rows.sort((a, b) => Number(b.id) - Number(a.id)) : [];
      } finally {
        this.loading = false;
      }
    },

    search() {
      const term = normalize(document.getElementById('outgoing-search')?.value);
      const searchableFields = ['name', 'nid', 'trader', 'licenseNumber', ...(isMotorcycle() ? ['chassis', 'motor'] : ['referenceNumber1', 'referenceNumber2']), 'outgoingNumber', 'authority'];
      this.filtered = term
        ? this.rows.filter(row => searchableFields.some(key => normalize(row[key]).includes(term)))
        : this.rows.slice();
      this.page = 1;
      this.renderPage();
    },

    prevPage() {
      if (this.page > 1) {
        this.page -= 1;
        this.renderPage();
      }
    },

    nextPage() {
      if (this.page < Math.ceil(this.filtered.length / this.pageSize)) {
        this.page += 1;
        this.renderPage();
      }
    },

    renderPage() {
      const body = document.getElementById('outgoing-table-body');
      if (!body) return;

      const total = this.filtered.length;
      const pages = Math.max(1, Math.ceil(total / this.pageSize));
      this.page = Math.min(Math.max(1, this.page), pages);
      const start = (this.page - 1) * this.pageSize;
      const items = this.filtered.slice(start, start + this.pageSize);
      const fragment = document.createDocumentFragment();

      if (!items.length) {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="10" class="text-center text-muted">لا توجد سجلات أرقام صادر بعد. اضغط «إضافة رقم صادر» لتسجيل أول سجل، أو غيّر عبارة البحث.</td>';
        fragment.appendChild(row);
      } else {
        items.forEach(record => {
          const row = document.createElement('tr');
          const referenceOne = isMotorcycle() ? record.chassis : record.referenceNumber1;
          const referenceTwo = isMotorcycle() ? record.motor : record.referenceNumber2;
          row.innerHTML = `
            <td>${esc(record.name)}</td>
            <td dir="ltr">${esc(record.nid)}</td>
            <td>${esc(record.trader)}</td>
            <td dir="auto">${esc(record.licenseNumber || '—')}</td>
            <td dir="ltr">${esc(referenceOne || '—')}</td>
            <td dir="ltr">${esc(referenceTwo || '—')}</td>
            <td><strong>${esc(record.outgoingNumber)}</strong></td>
            <td>${esc(dateLabel(record.issueDate))}</td>
            <td>${esc(record.authority)}</td>
            <td>
              <div class="action-buttons">
                <button type="button" class="btn btn-secondary btn-icon-only" title="تعديل" aria-label="تعديل سجل الصادر" onclick="App.OutgoingRegister.edit(${Number(record.id)})"><i class="fa-solid fa-pen"></i></button>
                <button type="button" class="btn btn-danger btn-icon-only" title="حذف" aria-label="حذف سجل الصادر" onclick="App.OutgoingRegister.remove(${Number(record.id)})"><i class="fa-solid fa-trash"></i></button>
              </div>
            </td>`;
          fragment.appendChild(row);
        });
      }

      body.replaceChildren(fragment);
      const info = document.getElementById('outgoing-pagination-info');
      if (info) info.textContent = total
        ? `عرض ${start + 1}-${Math.min(start + items.length, total)} من ${total} سجل — صفحة ${this.page} من ${pages}`
        : 'عرض 0 من 0 سجل';
      const previous = document.getElementById('outgoing-prev');
      const next = document.getElementById('outgoing-next');
      if (previous) previous.disabled = this.page === 1;
      if (next) next.disabled = this.page === pages;
      const count = document.getElementById('outgoing-count');
      if (count) count.textContent = `إجمالي السجلات: ${total.toLocaleString('ar-EG')}`;
    },

    openAdd() {
      const form = document.getElementById('outgoing-form');
      form?.reset();
      document.getElementById('outgoing-id').value = '';
      document.getElementById('outgoing-modal-title').textContent = 'إضافة رقم صادر جديد';
      document.getElementById('outgoing-modal').classList.remove('hidden');
      requestAnimationFrame(() => document.getElementById('outgoing-name')?.focus());
    },

    async edit(id) {
      const record = this.rows.find(item => Number(item.id) === Number(id)) || await MotoDB.getById(STORE, id);
      if (!record) return;

      document.getElementById('outgoing-form')?.reset();
      document.getElementById('outgoing-id').value = record.id;
      fields().forEach(([key]) => {
        const element = document.getElementById(byKey(key));
        if (element) element.value = record[key] ?? '';
      });
      document.getElementById('outgoing-modal-title').textContent = 'تعديل بيانات رقم الصادر';
      document.getElementById('outgoing-modal').classList.remove('hidden');
      requestAnimationFrame(() => document.getElementById('outgoing-name')?.focus());
    },

    closeModal() {
      document.getElementById('outgoing-modal')?.classList.add('hidden');
    },

    async save(event) {
      event.preventDefault();
      if (this.saving) return;
      const form = document.getElementById('outgoing-form');
      if (!form?.reportValidity()) return;

      const id = document.getElementById('outgoing-id').value;
      const record = {};
      fields().forEach(([key]) => {
        const element = document.getElementById(byKey(key));
        record[key] = key === 'licenseNumber' && window.BakryDesktopRuntime?.isDesktop === true
          ? String(element?.value ?? '')
          : String(element?.value ?? '').trim();
      });

      if (fields().some(([key]) => key !== 'referenceNumber2' && !record[key])) {
        alert('أكمل جميع بيانات سجل رقم الصادر قبل الحفظ.');
        return;
      }
      if (!isMotorcycle()) {
        record.referenceNumber1 = String(record.referenceNumber1 || '').trim();
        record.referenceNumber2 = String(record.referenceNumber2 || '').trim();
      }
      if (!/^\d{14}$/.test(record.nid)) {
        alert('الرقم القومي يجب أن يتكون من 14 رقماً.');
        return;
      }
      if (window.BakryDesktopRuntime?.isDesktop !== true && record.licenseNumber && !/^[\p{L}\p{N}\/]+$/u.test(record.licenseNumber)) {
        alert('رقم الرخصة يقبل الحروف والأرقام والشرطة المائلة / فقط، دون مسافات أو رموز أخرى.');
        return;
      }

      this.saving = true;
      const submit = form.querySelector('[type="submit"]');
      if (submit) {
        submit.disabled = true;
        submit.dataset.originalText = submit.textContent;
        submit.textContent = 'جارٍ الحفظ...';
      }

      try {
        const allRecords = await MotoDB.getAll(STORE);
        const duplicate = allRecords.find(item => Number(item.id) !== Number(id || 0) && (
          String(item.outgoingNumber || '').trim() === record.outgoingNumber ||
          (isMotorcycle() && (
            (record.chassis && String(item.chassis || '').trim().toLowerCase() === record.chassis.toLowerCase()) ||
            (record.motor && String(item.motor || '').trim().toLowerCase() === record.motor.toLowerCase())
          )) ||
          (!isMotorcycle() && (
            (record.referenceNumber1 && String(item.referenceNumber1 || '').trim().toLowerCase() === record.referenceNumber1.toLowerCase()) ||
            (record.referenceNumber2 && String(item.referenceNumber2 || '').trim().toLowerCase() === record.referenceNumber2.toLowerCase())
          ))
        ));
        if (duplicate) {
          alert(isMotorcycle() ? 'رقم الصادر أو الشاسيه أو الموتور مسجل مسبقاً. راجع السجل قبل الحفظ.' : 'رقم الصادر أو أحد معرفات الوحدة مسجل مسبقاً. راجع السجل قبل الحفظ.');
          return;
        }

        const now = new Date().toISOString();
        record.updatedAt = now;
        if (id) {
          const oldRecord = await MotoDB.getById(STORE, id);
          record.id = Number(id);
          record.createdAt = oldRecord?.createdAt || now;
          await MotoDB.update(STORE, record);
          try { App.logActivity('تعديل رقم صادر', `تعديل رقم الصادر ${record.outgoingNumber}`); } catch (logError) { console.warn('تعذر تسجيل نشاط تعديل الصادر:', logError); }
        } else {
          record.createdAt = now;
          await MotoDB.add(STORE, record);
          try { App.logActivity('إضافة رقم صادر', `تسجيل رقم الصادر ${record.outgoingNumber}`); } catch (logError) { console.warn('تعذر تسجيل نشاط إضافة الصادر:', logError); }
        }

        await this.load();
        this.search();
        this.closeModal();
      } catch (error) {
        console.error('Outgoing register save failed:', error);
        alert(error?.message || 'تعذر حفظ سجل رقم الصادر. لم يتم إغلاق النموذج حتى تتمكن من مراجعة البيانات والمحاولة مجدداً.');
      } finally {
        this.saving = false;
        if (submit) {
          submit.disabled = false;
          submit.textContent = submit.dataset.originalText || 'حفظ البيانات';
          delete submit.dataset.originalText;
        }
      }
    },

    async remove(id) {
      if (!await BakryDialogs.confirm('هل تريد حذف سجل رقم الصادر المحدد؟')) return;
      try {
        await MotoDB.delete(STORE, id);
        try { App.logActivity('حذف رقم صادر', `حذف سجل رقم الصادر رقم ${id}`); } catch (logError) { console.warn('تعذر تسجيل نشاط حذف الصادر:', logError); }
        await this.load();
        this.search();
      } catch (error) {
        console.error('Outgoing register delete failed:', error);
        alert(error?.message || 'تعذر حذف سجل رقم الصادر.');
      }
    }
  };
})();
