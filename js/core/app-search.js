/* Global retail search: customers, guarantors, serialized stock, and products. */
Object.assign(App, {
  handleGlobalSearch: async function(event) {
    if (event.key !== 'Enter') return;
    const query = String(event.target?.value || '').trim();
    if (!query) return;
    const normalized = query.toLocaleLowerCase('ar-EG');
    const includes = value => String(value ?? '').toLocaleLowerCase('ar-EG').includes(normalized);
    const decrypt = value => {
      try { return App.Security?.decrypt?.(value) || ''; } catch (_) { return ''; }
    };

    const customers = Array.isArray(allCustomers) ? allCustomers : [];
    const customer = customers.find(row =>
      includes(row.name) || includes(row.code) ||
      includes(row.phone) || includes(decrypt(row.phone)) ||
      includes(row.nid) || includes(decrypt(row.nid))
    );
    if (customer) {
      await this.switchTab('customers');
      const field = document.getElementById('cust-search-term');
      if (field) field.value = customer.name || query;
      await this.Customers.search();
      return;
    }

    const sales = await (this.PageData?.get?.('sales') || MotoDB.getAll('sales')).catch(() => []);
    let guarantorMatch = null;
    for (const sale of sales || []) {
      for (const slot of [1, 2, 3]) {
        const name = String(sale[`g${slot}_name`] || '');
        const phone = decrypt(sale[`g${slot}_phone`]);
        const nid = decrypt(sale[`g${slot}_nid`]);
        if (includes(name) || includes(phone) || includes(nid)) {
          guarantorMatch = { name, phone, nid };
          break;
        }
      }
      if (guarantorMatch) break;
    }
    if (guarantorMatch) {
      await this.switchTab('guarantors');
      const field = document.getElementById('guar-search-term');
      if (field) field.value = guarantorMatch.name || guarantorMatch.phone || guarantorMatch.nid || query;
      await this.Guarantors.search();
      return;
    }

    const units = Array.isArray(allUnits) ? allUnits : [];
    const unit = units.find(row =>
      includes(row.serialNumber) || includes(row.imei1) || includes(row.imei2)
    );
    if (unit) {
      await this.switchTab('products');
      this.Products.switchSubTab('units');
      const field = document.getElementById('unit-search-term');
      if (field) field.value = query;
      await this.Products.searchUnits();
      return;
    }

    const products = Array.isArray(allProducts) ? allProducts : [];
    const product = products.find(row =>
      includes(row.brand) || includes(row.productName) || includes(row.modelName) ||
      includes(row.manufacturer) || includes(row.code)
    );
    if (product) {
      await this.switchTab('products');
      this.Products.switchSubTab('models');
      const field = document.getElementById('prod-search-term');
      if (field) field.value = query;
      await this.Products.searchModels();
      return;
    }

    const suppliers = Array.isArray(allSuppliers) ? allSuppliers : [];
    const supplier = suppliers.find(row => includes(row.name) || includes(row.phone) || includes(row.code));
    if (supplier) {
      await this.switchTab('suppliers');
      const field = document.getElementById('sup-search-term');
      if (field) field.value = supplier.name || query;
      await this.Suppliers.search();
      return;
    }

    alert('لم يتم العثور على عميل أو ضامن أو رقم تسلسلي أو منتج مطابق للبحث.');
  }
});
