/* Bakry ERP V9.4.21 R6.5 HF65 — Products business module. Load after js/app.js. */
App.Products = {
        activeSubTab: 'models',
        modelsCurrentPage: 1, modelsPageSize: 10,

        render: async function() {
            this.switchSubTab(this.activeSubTab);
        },

        switchSubTab: function(subTabId) {
            this.activeSubTab = subTabId;
            
            document.querySelectorAll('.sub-tab').forEach(btn => {
                btn.classList.remove('active');
                if (btn.getAttribute('data-subtab') === subTabId) btn.classList.add('active');
            });

            document.querySelectorAll('.subtab-content').forEach(div => div.classList.remove('active'));
            document.getElementById(`product-${subTabId}-subpage`).classList.add('active');

            if (subTabId === 'models') {
                this.searchModels();
            } else {
                this.searchUnits();
            }
        },

        prevModelsPage: function(){if(this.modelsCurrentPage>1){this.modelsCurrentPage--;this.renderModelsPage();}},
        nextModelsPage: function(){if(this.modelsCurrentPage<Math.ceil((this._filteredModels||[]).length/this.modelsPageSize)){this.modelsCurrentPage++;this.renderModelsPage();}},
        renderModelsPage: function() {
            const body = document.getElementById('models-table-body');
            if (!body) return;
            const profile = window.BakryBusinessProfile;
            const activities = profile?.current?.activities || [];
            const selectedCategory = String(profile?.productCategory || activities[0] || '').toLowerCase();
            const motorcycle = selectedCategory === 'motorcycles';
            const mobileOnly = selectedCategory === 'mobiles';
            const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
                '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
            })[char]);
            const rows = (this._filteredModels || []).filter(product => {
                const category = String(product.businessCategory || product.category || '').trim().toLowerCase();
                return category ? category === selectedCategory : motorcycle;
            });
            const total = rows.length;
            const pages = Math.max(1, Math.ceil(total / this.modelsPageSize));
            this.modelsCurrentPage = Math.min(Math.max(1, this.modelsCurrentPage), pages);
            const start = (this.modelsCurrentPage - 1) * this.modelsPageSize;
            const items = rows.slice(start, start + this.modelsPageSize);
            body.replaceChildren();

            const table = body.closest('table');
            const head = table?.querySelector('thead');
            if (head) {
                head.innerHTML = motorcycle
                    ? '<tr><th>كود الموديل</th><th>الماركة / النوع</th><th>سنة الموديل</th><th>السعة (CC)</th><th>السعر الافتراضي</th><th>المورد المرتبط</th><th>الكمية المتاحة</th><th>حالة التوافر</th><th class="actions-col">إجراءات</th></tr>'
                    : mobileOnly
                        ? '<tr><th>كود المنتج</th><th>الشركة المصنعة</th><th>الموديل والمواصفات</th><th>السعر</th><th>المورد</th><th>المتاح</th><th>حالة التوافر</th><th class="actions-col">إجراءات</th></tr>'
                        : '<tr><th>كود المنتج</th><th>فئة النشاط</th><th>اسم المنتج</th><th>المواصفات</th><th>السعر</th><th>المورد</th><th>المتاح</th><th>حالة التوافر</th><th class="actions-col">إجراءات</th></tr>';
            }

            items.forEach(product => {
                const category = String(product.businessCategory || product.category || '').trim().toLowerCase();
                const mobileProduct = category === 'mobiles';
                const supplier = allSuppliers.find(row => Number(row.id) === Number(product.supplierId));
                const supplierName = supplier?.name || '—';
                const savedBranch = window.BakryTenantStorage?.get('motomax_local_branch') || '';
                const localBranch = BRANCHES.includes(savedBranch) ? savedBranch : (BRANCHES[0] || '');
                const units = allUnits.filter(unit => Number(unit.productId) === Number(product.id)
                    && (!localBranch || unit.branch === localBranch));
                const availableUnits = units.filter(unit => unit.status === 'متاح').length;
                const usesPhysicalUnits = motorcycle || mobileProduct || units.length > 0;
                const available = usesPhysicalUnits ? availableUnits : Math.max(0, Number(product.stockQuantity || 0));
                const totalStock = usesPhysicalUnits ? units.length : Math.max(0, Number(product.stockQuantity || 0));
                const name = motorcycle
                    ? (product.brand || '—')
                    : (mobileProduct ? (product.modelName || product.brand || '—') : (product.brand || product.productName || '—'));
                const specifications = motorcycle
                    ? [product.year, product.cc].filter(Boolean).join(' — ')
                    : mobileProduct
                        ? [product.storage, product.ram, product.screenSize, product.os].filter(Boolean).join(' • ')
                        : String(product.notes || product.description || '—');
                const detailCells = motorcycle
                    ? `<td>${escape(name)}</td><td>${escape(product.year || '—')}</td><td>${escape(product.cc || '—')}</td>`
                    : mobileOnly
                        ? `<td>${escape(product.manufacturer || '—')}</td><td><strong>${escape(name)}</strong><small class="d-block text-muted">${escape(specifications || '—')}</small></td>`
                        : `<td>${escape(profile?.categoryLabel?.(category) || category || '—')}</td><td><strong>${escape(name)}</strong></td><td>${escape(mobileProduct ? [product.manufacturer, specifications].filter(Boolean).join(' • ') : specifications)}</td>`;
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${escape(product.code || '—')}</strong></td>
                    ${detailCells}
                    <td class="font-bold text-orange">${Number(product.price || 0).toLocaleString('ar-EG')} ج.م</td>
                    <td><span class="text-xs text-muted">${escape(supplierName)}</span></td>
                    <td><strong>${available} ${motorcycle || mobileProduct ? 'متاح' : 'وحدة'}</strong> (من ${totalStock})</td>
                    <td><span class="badge-status ${available > 0 ? 'success' : 'danger'}">${available > 0 ? 'متوفر بالمخزن' : 'غير متوفر (نافد)'}</span></td>
                    <td class="actions-col"><div class="action-buttons">
                        <button class="btn btn-secondary btn-icon-only btn-edit-row" onclick="App.Products.openEditProductModal(${Number(product.id)})" title="تعديل المنتج" data-permission="edit"><i class="fa-solid fa-edit text-orange"></i></button>
                        <button class="btn btn-secondary btn-icon-only" onclick="App.Products.openModelCard(${Number(product.id)})" title="عرض تفاصيل المخزون"><i class="fa-solid fa-eye text-cyan"></i></button>
                        <button class="btn btn-danger btn-icon-only btn-delete-row" onclick="App.Products.deleteProduct(${Number(product.id)})" title="حذف المنتج" data-permission="write"><i class="fa-solid fa-trash"></i></button>
                    </div></td>`;
                body.appendChild(tr);
            });
            const info = document.getElementById('models-pagination-info');
            if (info) info.textContent = total
                ? `عرض ${start + 1}-${Math.min(start + items.length, total)} من ${total} ${motorcycle ? 'موديل' : 'منتج'} — صفحة ${this.modelsCurrentPage} من ${pages}`
                : `عرض 0 من 0 ${motorcycle ? 'موديل' : 'منتج'}`;
            const previous = document.getElementById('models-btn-prev');
            const next = document.getElementById('models-btn-next');
            if (previous) previous.disabled = this.modelsCurrentPage === 1;
            if (next) next.disabled = this.modelsCurrentPage === pages;
            App.applyPermissions();
        },

        searchModels: async function() {
            const term = String(document.getElementById('prod-search-term')?.value || '').trim().toLowerCase();
            const profile = window.BakryBusinessProfile;
            const activities = profile?.current?.activities || [];
            const selectedCategory = String(profile?.productCategory || activities[0] || '').toLowerCase();
            const motorcycle = selectedCategory === 'motorcycles';
            let filtered = (allProducts || []).filter(product => {
                const category = String(product.businessCategory || product.category || '').trim().toLowerCase();
                return category ? category === selectedCategory : motorcycle;
            });
            if (term) {
                const unitTextByProduct = new Map();
                for (const unit of (allUnits || [])) {
                    const key = Number(unit.productId);
                    const values = [
                        unit.serialNumber, unit.imei1, unit.imei2,
                        motorcycle ? unit.chassis : '', motorcycle ? unit.motor : ''
                    ].filter(Boolean).join(' ').toLowerCase();
                    if (!values) continue;
                    unitTextByProduct.set(key, [unitTextByProduct.get(key) || '', values].join(' '));
                }
                filtered = filtered.filter(product => [
                    product.code, product.brand, product.productName, product.manufacturer,
                    product.modelName, product.storage, product.ram, product.screenSize, product.os,
                    motorcycle ? product.type : '', motorcycle ? product.year : '', motorcycle ? product.cc : '',
                    product.notes, unitTextByProduct.get(Number(product.id))
                ].filter(Boolean).join(' ').toLowerCase().includes(term));
            }
            this._filteredModels = filtered;
            this.modelsCurrentPage = 1;
            this.renderModelsPage();
        },

        openAddProductModal: function() {
            const form = document.getElementById('product-form');
            form?.reset();
            document.getElementById('prod-id').value = '';
            window.BakryBusinessProfile?.ensureProductFields?.();
            const profile = window.BakryBusinessProfile;
            const category = document.getElementById('prod-business-category');
            if (category) {
                category.value = profile?.productCategory || profile?.current?.activities?.[0] || '';
                category.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const stockField = document.getElementById('prod-stock-quantity');
            if (stockField) stockField.value = '0';
            document.getElementById('product-modal-title').textContent = profile?.isMotorcycle
                ? 'إضافة موديل دراجة نارية'
                : (category?.value === 'mobiles' ? 'إضافة موديل هاتف محمول' : 'إضافة منتج جديد');

            MotoDB.generateNextCode('products', 'P').then(code => {
                const field = document.getElementById('prod-code');
                if (field) field.value = code;
            });

            const catalogSelect = document.getElementById('mobile-model-catalog-select');
            if (catalogSelect) catalogSelect.value = '';
            const supplierSelect = document.getElementById('prod-supplier-id');
            if (supplierSelect) {
                supplierSelect.replaceChildren(new Option('-- اختر المورد (اختياري) --', ''));
                allSuppliers.forEach(supplier => supplierSelect.add(new Option(
                    `${supplier.name}${supplier.type ? ' (' + supplier.type + ')' : ''}`,
                    String(supplier.id)
                )));
            }
            document.getElementById('product-modal').classList.remove('hidden');
        },

        openEditProductModal: async function(id) {
            const product = await MotoDB.getById('products', id);
            if (!product) return;
            const form = document.getElementById('product-form');
            form?.reset();
            window.BakryBusinessProfile?.ensureProductFields?.();
            document.getElementById('prod-id').value = product.id;
            document.getElementById('prod-code').value = product.code || '';
            document.getElementById('prod-brand').value = product.brand || '';
            document.getElementById('prod-type').value = product.type || '';
            document.getElementById('prod-year').value = product.year || '';
            document.getElementById('prod-cc').value = product.cc || '';
            document.getElementById('prod-price').value = product.price ?? '';
            document.getElementById('prod-notes').value = product.notes || '';
            const category = document.getElementById('prod-business-category');
            if (category) {
                category.value = product.businessCategory || product.category || category.value;
                category.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const fields = {
                manufacturer: 'prod-manufacturer',
                modelName: 'prod-model-name',
                storage: 'prod-storage',
                ram: 'prod-ram',
                screenSize: 'prod-screen-size',
                os: 'prod-os',
                stockQuantity: 'prod-stock-quantity'
            };
            Object.entries(fields).forEach(([key, fieldId]) => {
                const field = document.getElementById(fieldId);
                if (field) field.value = product[key] ?? (key === 'stockQuantity' ? 0 : '');
            });
            const mobileCatalog = window.BakryMobileModelCatalog;
            const catalogItem = mobileCatalog?.match?.(product.manufacturer, product.modelName || product.brand);
            const catalogSelect = document.getElementById('mobile-model-catalog-select');
            if (catalogSelect) catalogSelect.value = catalogItem?.id || '';
            const supplierSelect = document.getElementById('prod-supplier-id');
            if (supplierSelect) {
                supplierSelect.replaceChildren(new Option('-- اختر المورد (اختياري) --', ''));
                allSuppliers.forEach(supplier => supplierSelect.add(new Option(
                    `${supplier.name}${supplier.type ? ' (' + supplier.type + ')' : ''}`,
                    String(supplier.id),
                    false,
                    Number(supplier.id) === Number(product.supplierId)
                )));
            }
            const profile = window.BakryBusinessProfile;
            document.getElementById('product-modal-title').textContent = profile?.isMotorcycle
                ? 'تعديل موديل دراجة نارية'
                : (String(product.businessCategory || '') === 'mobiles' ? 'تعديل موديل هاتف محمول' : 'تعديل منتج');
            document.getElementById('product-modal').classList.remove('hidden');
        },

        closeProductModal: function() {
            document.getElementById('product-modal').classList.add('hidden');
        },

        saveProduct: async function(e) {
            e.preventDefault();
            
            const id = document.getElementById('prod-id').value;
            const code = document.getElementById('prod-code').value;
            const profile = window.BakryBusinessProfile;
            const motorcycle = profile?.isMotorcycle === true;
            const businessCategory = document.getElementById('prod-business-category')?.value || profile?.current?.activities?.[0] || 'general';
            const manufacturer = document.getElementById('prod-manufacturer')?.value.trim() || '';
            const modelName = document.getElementById('prod-model-name')?.value.trim() || '';
            const typedBrand = document.getElementById('prod-brand').value.trim();
            const brand = typedBrand || (businessCategory === 'mobiles' ? `${manufacturer} ${modelName}`.trim() : modelName);
            const type = motorcycle ? (document.getElementById('prod-type')?.value || '') : '';
            const year = motorcycle ? (Number(document.getElementById('prod-year')?.value) || null) : null;
            const cc = motorcycle ? (document.getElementById('prod-cc')?.value.trim() || '') : '';
            const price = Number(document.getElementById('prod-price').value);
            const supplierId = Number(document.getElementById('prod-supplier-id').value) || null;
            const notes = document.getElementById('prod-notes').value.trim();
            const existingProduct = id ? allProducts.find(row => Number(row.id) === Number(id)) : null;
            const stockField = document.getElementById('prod-stock-quantity');
            const stockQuantity = businessCategory === 'mobiles' || motorcycle
                ? null
                : Math.max(0, Math.floor(Number(stockField?.value ?? existingProduct?.stockQuantity ?? 0) || 0));
            const savedModelName = modelName || brand;
            const storage = document.getElementById('prod-storage')?.value.trim() || '';
            const ram = document.getElementById('prod-ram')?.value.trim() || '';
            const screenSize = document.getElementById('prod-screen-size')?.value.trim() || '';
            const os = document.getElementById('prod-os')?.value.trim() || '';
            if (!brand) {
                alert('يرجى إدخال اسم المنتج أو الموديل.');
                return;
            }
            if (businessCategory === 'mobiles' && (!manufacturer || !savedModelName)) {
                alert('يرجى إدخال الشركة المصنعة واسم موديل الهاتف.');
                return;
            }
            const prodObj = {
                code, brand, type, year, cc, price, supplierId, notes,
                businessCategory, manufacturer, modelName: savedModelName, storage, ram, screenSize, os,
                stockQuantity
            };
            if (id) prodObj.id = Number(id);

            try {
                if (id) {
                    if (window.BakryGlobalDataConsistency) { const editResult = await BakryGlobalDataConsistency.saveMaster('products', prodObj); if (editResult?.cancelled) return; }
                    else await MotoDB.update('products', prodObj);
                    App.logActivity("تعديل موديل", `تعديل موديل منتج: ${brand} (كود: ${code})`);
                } else {
                    await MotoDB.add('products', prodObj);
                    App.logActivity("إضافة موديل", `إضافة موديل منتج جديد: ${brand} (كود: ${code})`);
                }
                await App.saveAutoBackup();
                this.closeProductModal();
                App.switchTab('products');
            } catch (err) {
                alert(err);
            }
        },

        deleteProduct: async function(id) {
            if (await BakryDialogs.confirm("هل تريد حذف هذا الموديل نهائياً؟")) {
                try {
                    const units = allUnits.filter(u => u.productId === id);
                    if (units.length > 0) {
                        alert("لا يمكن حذف هذا الموديل لوجود قطع وشاسيهات مسجلة عليه.");
                        return;
                    }
                    const prod = await MotoDB.getById('products', id);
                    const brand = prod ? prod.brand : '';
                    const code = prod ? prod.code : '';
                    await MotoDB.delete('products', id);
                    App.logActivity("حذف موديل", `حذف موديل منتج: ${brand} (كود: ${code})`);
                    await App.saveAutoBackup();
                    App.switchTab('products');
                } catch (err) {
                    alert(err);
                }
            }
        },

        openModelCard: async function(id) {
            const product = await MotoDB.getById('products', id);
            if (!product) return;
            const profile = window.BakryBusinessProfile;
            const category = String(product.businessCategory || product.category || profile?.productCategory || '').trim().toLowerCase();
            const motorcycle = category === 'motorcycles';
            const mobile = category === 'mobiles';
            const supplier = allSuppliers.find(row => Number(row.id) === Number(product.supplierId));
            const supplierName = supplier?.name || '—';
            const units = (allUnits || []).filter(unit => Number(unit.productId) === Number(id));
            const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
                '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
            })[char]);
            let unitsListHtml = '';
            if (!units.length) {
                unitsListHtml = '<p class="text-muted text-xs">لا توجد وحدات مضافة لهذا المنتج حتى الآن.</p>';
            } else {
                const headers = motorcycle
                    ? '<th>رقم الشاسيه</th><th>رقم الموتور</th><th>النوع</th>'
                    : mobile
                        ? '<th>Serial Number</th><th>IMEI 1</th><th>IMEI 2</th>'
                        : '<th>الرقم التسلسلي</th><th>النوع / الوصف</th><th>كود الوحدة</th>';
                unitsListHtml = `<table class="data-table small-table mt-2"><thead><tr>${headers}<th>الفرع</th><th>اللون</th><th>المورد</th><th>تكلفة التوريد</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>`;
                units.forEach(unit => {
                    const unitSupplier = allSuppliers.find(row => Number(row.id) === Number(unit.supplierId || product.supplierId));
                    const identity = motorcycle
                        ? `<td><strong>${escape(unit.chassis || '—')}</strong></td><td>${escape(unit.motor || '—')}</td><td>${escape(unit.type || product.type || '—')}</td>`
                        : mobile
                            ? `<td>${escape(unit.serialNumber || '—')}</td><td>${escape(unit.imei1 || '—')}</td><td>${escape(unit.imei2 || '—')}</td>`
                            : `<td>${escape(unit.serialNumber || '—')}</td><td>${escape(unit.description || '—')}</td><td>${escape(unit.code || unit.id)}</td>`;
                    unitsListHtml += `<tr>${identity}
                        <td>${escape(unit.branch || '—')}</td><td>${escape(unit.color || '—')}</td>
                        <td>${escape(unitSupplier?.name || '—')}</td>
                        <td>${Number(unit.cost || 0).toLocaleString('ar-EG')} ج.م</td>
                        <td><span class="badge-status ${unit.status === 'متاح' ? 'success' : 'danger'}">${escape(unit.status || '—')}</span></td>
                        <td class="actions-col"><div class="action-buttons">
                          <button class="btn btn-secondary btn-icon-only btn-edit-row" onclick="App.closeDetailsViewer(); App.Products.openEditUnitModal(${Number(unit.id)});" title="تعديل الوحدة" data-permission="edit"><i class="fa-solid fa-edit text-orange"></i></button>
                          <button class="btn btn-danger btn-icon-only btn-delete-row" onclick="App.closeDetailsViewer(); App.Products.deleteUnit(${Number(unit.id)});" title="حذف الوحدة" data-permission="delete"><i class="fa-solid fa-trash"></i></button>
                        </div></td></tr>`;
                });
                unitsListHtml += '</tbody></table>';
            }
            const specs = motorcycle
                ? [
                    ['النوع', product.type], ['سنة الصنع', product.year], ['سعة المحرك', product.cc]
                  ]
                : mobile
                    ? [
                        ['الشركة المصنعة', product.manufacturer], ['الموديل', product.modelName || product.brand],
                        ['التخزين', product.storage], ['RAM', product.ram], ['الشاشة', product.screenSize], ['النظام', product.os]
                      ]
                    : [['اسم المنتج', product.brand], ['التصنيف', product.businessCategory || product.category]];
            const specCells = specs.filter(([, value]) => value !== undefined && value !== null && value !== '')
                .map(([label, value]) => `<div class="info-cell"><span>${escape(label)}:</span><strong>${escape(value)}</strong></div>`).join('');
            const contentHtml = `
                <div class="details-summary-header" style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                    <div><h2>${escape(mobile ? (product.modelName || product.brand) : product.brand)}</h2><span class="badge-status success">${escape(product.code || '—')}</span></div>
                    <button class="btn btn-secondary btn-xs btn-edit-row" onclick="App.closeDetailsViewer(); App.Products.openEditProductModal(${Number(product.id)});" data-permission="edit"><i class="fa-solid fa-edit"></i> تعديل المنتج</button>
                </div>
                <div class="details-info-table">
                    ${specCells}
                    <div class="info-cell"><span>السعر الافتراضي:</span><strong>${Number(product.price || 0).toLocaleString('ar-EG')} ج.م</strong></div>
                    <div class="info-cell"><span>المورد:</span><strong>${escape(supplierName)}</strong></div>
                    <div class="info-cell col-span-2"><span>ملاحظات:</span><strong>${escape(product.notes || 'لا توجد ملاحظات.')}</strong></div>
                </div>
                <div class="details-section-title"><i class="fa-solid fa-barcode"></i> ${motorcycle || mobile ? "الأجهزة / القطع الفعلية" : "الوحدات الفعلية"} في المخزون (${units.length})</div>
                ${unitsListHtml}`;
            App.openDetailsViewer(motorcycle ? "تفاصيل الموديل والمخزون" : (mobile ? "تفاصيل موديل الهاتف والمخزون" : "تفاصيل المنتج والمخزون"), contentHtml);
            App.applyPermissions();
        },

        unitsCurrentPage: 1,
        unitsPageSize: 10,
        prevUnitsPage: function() {
            if (this.unitsCurrentPage > 1) {
                this.unitsCurrentPage--;
                this.searchUnits(true);
            }
        },
        nextUnitsPage: function() {
            this.unitsCurrentPage++;
            this.searchUnits(true);
        },

        // Single Units Methods
        searchUnits: async function(keepPage = false) {
            if (!keepPage) this.unitsCurrentPage = 1;
            const profile = window.BakryBusinessProfile;
            const selectedCategory = String(profile?.productCategory || profile?.current?.activities?.[0] || '').toLowerCase();
            const motorcycle = selectedCategory === 'motorcycles';
            const mobileActivity = selectedCategory === 'mobiles';
            const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
                '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
            })[char]);
            const termField = document.getElementById('unit-search-term');
            const filterField = document.getElementById('unit-filter-status');
            const term = String(termField?.value || '').trim().toLowerCase();
            const filterStatus = filterField?.value || 'all';
            if (termField) termField.placeholder = motorcycle
                ? 'البحث بالشاسيه أو الموتور أو الموديل أو اللون...'
                : (mobileActivity ? 'البحث بالموديل أو Serial Number أو IMEI...' : 'البحث باسم المنتج أو الرقم التسلسلي أو اللون...');
            if (filterField) {
                const allOption = filterField.querySelector('option[value="all"]');
                if (allOption) allOption.textContent = motorcycle ? 'كل القطع' : 'كل الوحدات';
            }
            const tableBody = document.getElementById('units-table-body');
            if (!tableBody) return;
            const productMap = new Map((allProducts || []).map(product => [Number(product.id), product]));
            const rows = (allUnits || []).filter(unit => {
                const product = productMap.get(Number(unit.productId));
                const category = String(unit.businessCategory || product?.businessCategory || product?.category || '').trim().toLowerCase();
                return category ? category === selectedCategory : motorcycle;
            });
            const matchesSearchTerm = term ? rows.filter(unit => {
                const product = productMap.get(Number(unit.productId));
                const identity = motorcycle
                    ? [unit.chassis, unit.motor]
                    : [unit.serialNumber, unit.imei1, unit.imei2];
                return [
                    ...identity, unit.color, unit.branch, product?.brand, product?.modelName,
                    product?.manufacturer, product?.code, product?.storage, product?.ram,
                    motorcycle ? product?.type : ''
                ].filter(Boolean).join(' ').toLowerCase().includes(term);
            }) : [...rows];
            let filtered = matchesSearchTerm;
            if (filterStatus !== 'all') filtered = filtered.filter(unit => unit.status === filterStatus);
            const totalCount = matchesSearchTerm.length;
            const availableCount = matchesSearchTerm.filter(unit => unit.status === 'متاح').length;
            const soldCount = matchesSearchTerm.filter(unit => unit.status === 'مباع').length;
            const unitLabel = motorcycle ? 'قطعة' : 'وحدة';
            const statsText = ` | الإجمالي: ${totalCount} (المتاح: ${availableCount} — المباع: ${soldCount})`;

            const table = tableBody.closest('table');
            const head = table?.querySelector('thead');
            if (head) {
                head.innerHTML = motorcycle
                    ? '<tr><th>رمز المنتج</th><th>المواصفات</th><th>رقم الشاسيه</th><th>رقم الموتور</th><th>اللون</th><th>الفرع</th><th>المورد</th><th>الحالة</th><th class="actions-col">إجراءات</th></tr>'
                    : mobileActivity
                        ? '<tr><th>كود الموديل</th><th>الموديل</th><th>Serial Number</th><th>IMEI 1 / IMEI 2</th><th>اللون</th><th>الفرع</th><th>المورد</th><th>الحالة</th><th class="actions-col">إجراءات</th></tr>'
                        : '<tr><th>كود المنتج</th><th>اسم المنتج</th><th>الرقم التسلسلي</th><th>وصف الوحدة</th><th>اللون</th><th>الفرع</th><th>المورد</th><th>الحالة</th><th class="actions-col">إجراءات</th></tr>';
            }

            const totalPages = Math.max(1, Math.ceil(filtered.length / this.unitsPageSize));
            this.unitsCurrentPage = Math.min(Math.max(1, this.unitsCurrentPage), totalPages);
            const pageStart = (this.unitsCurrentPage - 1) * this.unitsPageSize;
            const pageItems = filtered.slice(pageStart, pageStart + this.unitsPageSize);
            tableBody.replaceChildren();
            if (!pageItems.length) {
                tableBody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">لا توجد ${unitLabel} مطابقة لخيارات البحث والتصفية.</td></tr>`;
            } else {
                pageItems.forEach(unit => {
                    const product = productMap.get(Number(unit.productId));
                    const code = product?.code || '—';
                    const name = motorcycle
                        ? [product?.brand, product?.year ? `(${product.year})` : '', product?.cc].filter(Boolean).join(' ')
                        : (product?.modelName || product?.brand || product?.productName || 'منتج');
                    const supplierId = unit.supplierId || product?.supplierId;
                    const supplier = allSuppliers.find(row => Number(row.id) === Number(supplierId));
                    const identifiers = motorcycle
                        ? [unit.chassis || '—', unit.motor || '—']
                        : mobileActivity && String(unit.businessCategory || product?.businessCategory || '') === 'mobiles'
                            ? [unit.serialNumber || '—', [unit.imei1, unit.imei2].filter(Boolean).join(' / ') || '—']
                            : [unit.serialNumber || '—', unit.description || unit.code || '—'];
                    const cells = motorcycle
                        ? `<td>${escape(name)}</td><td><strong>${escape(identifiers[0])}</strong></td><td>${escape(identifiers[1])}</td>`
                        : `<td><strong>${escape(name)}</strong></td><td>${escape(identifiers[0])}</td><td>${escape(identifiers[1])}</td>`;
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${escape(code)}</strong></td>
                        ${cells}
                        <td>${escape(unit.color || '—')}</td>
                        <td><span class="text-xs">${escape(unit.branch || '—')}</span></td>
                        <td><span class="text-xs text-muted">${escape(supplier?.name || '—')}</span></td>
                        <td><span class="badge-status ${unit.status === 'متاح' ? 'success' : 'danger'}">${escape(unit.status || '—')}</span></td>
                        <td class="actions-col" data-permission="write"><div class="action-buttons">
                            <button class="btn btn-secondary btn-icon-only btn-edit-row" onclick="App.Products.openEditUnitModal(${Number(unit.id)})" title="تعديل بيانات الوحدة" data-permission="edit"><i class="fa-solid fa-edit text-orange"></i></button>
                            <button class="btn btn-secondary btn-icon-only" onclick="App.Products.openTransferUnitModal(${Number(unit.id)})" title="تحويل فرع الوحدة"><i class="fa-solid fa-right-left text-cyan"></i></button>
                            <button class="btn btn-danger btn-icon-only btn-delete-row" onclick="App.Products.deleteUnit(${Number(unit.id)})" title="حذف الوحدة" data-permission="write"><i class="fa-solid fa-trash"></i></button>
                        </div></td>`;
                    tableBody.appendChild(tr);
                });
            }
            const info = document.getElementById('units-pagination-info');
            if (info) info.textContent = pageItems.length
                ? `عرض ${pageStart + 1}-${Math.min(pageStart + pageItems.length, filtered.length)} من ${filtered.length} ${unitLabel}${statsText}`
                : `عرض 0 من 0 ${unitLabel}${statsText}`;
            const previous = document.getElementById('units-btn-prev');
            const next = document.getElementById('units-btn-next');
            if (previous) previous.disabled = this.unitsCurrentPage === 1;
            if (next) next.disabled = this.unitsCurrentPage === totalPages;
            App.applyPermissions();
        },

        openAddUnitModal: function() {
            document.getElementById('unit-form').reset();
            const profile = window.BakryBusinessProfile;
            const selectedCategory = String(profile?.productCategory || profile?.current?.activities?.[0] || '').toLowerCase();
            const motorcycle = selectedCategory === 'motorcycles';
            const prodSelect = document.getElementById('unit-prod-id');
            prodSelect.replaceChildren(new Option('-- اختر المنتج المرتبط --', ''));
            const activeProducts = (allProducts || []).filter(product => {
                const category = String(product.businessCategory || product.category || '').toLowerCase();
                return category ? category === selectedCategory : motorcycle;
            });
            activeProducts.forEach(product => {
                const category = String(product.businessCategory || product.category || (motorcycle ? 'motorcycles' : '')).toLowerCase();
                const label = motorcycle
                    ? `${product.type ? product.type + ' — ' : ''}${product.brand} (${product.year || '—'}) - ${product.cc || '—'}`
                    : (category === 'mobiles'
                        ? `${product.manufacturer || ''} ${product.modelName || product.brand}${product.storage ? ' — ' + product.storage : ''}`
                        : (product.productName || product.brand || product.code));
                const option = new Option(label, String(product.id));
                option.dataset.businessCategory = category;
                prodSelect.add(option);
            });
            window.BakryBusinessProfile?.ensureMobileUnitFields?.();
            document.getElementById('unit-modal-title').textContent = motorcycle
                ? 'إضافة مركبة إلى المخزون (شاسيه وموتور)'
                : (profile?.hasActivity?.('mobiles') ? 'إضافة جهاز فعلي إلى المخزون' : 'إضافة وحدة إلى المخزون');

            const supplierSelect = document.getElementById('unit-supplier-id');
            if (supplierSelect) {
                supplierSelect.replaceChildren(new Option('-- اختر المورد (اختياري) --', ''));
                allSuppliers.forEach(supplier => supplierSelect.add(new Option(
                    `${supplier.name}${supplier.type ? ' (' + supplier.type + ')' : ''}`,
                    String(supplier.id)
                )));
            }
            document.getElementById('unit-modal').classList.remove('hidden');
        },

        onUnitProductChange: function(productId) {
            const product = allProducts.find(row => Number(row.id) === Number(productId));
            const typeSelect = document.getElementById('unit-type');
            if (typeSelect) typeSelect.value = product?.type || '';
        },

        closeUnitModal: function() {
            document.getElementById('unit-modal').classList.add('hidden');
        },

        saveUnit: async function(e) {
            e.preventDefault();

            const id = document.getElementById('unit-id').value;
            const productId = Number(document.getElementById('unit-prod-id').value);
            const branch = document.getElementById('unit-branch').value;
            const profile = window.BakryBusinessProfile;
            const motorcycle = profile?.isMotorcycle === true;
            const chassis = motorcycle ? (document.getElementById('unit-chassis')?.value.trim() || '') : '';
            const motor = motorcycle ? (document.getElementById('unit-motor')?.value.trim() || '') : '';
            const color = document.getElementById('unit-color').value.trim();
            const cost = Number(document.getElementById('unit-cost').value);
            const serialNumber = document.getElementById('unit-serial-number')?.value.trim() || '';
            const imei1 = document.getElementById('unit-imei1')?.value.replace(/\s+/g, '') || '';
            const imei2 = document.getElementById('unit-imei2')?.value.replace(/\s+/g, '') || '';
            const supplierSelect = document.getElementById('unit-supplier-id');
            const supplierId = supplierSelect ? (Number(supplierSelect.value) || null) : null;
            if (motorcycle && (!chassis || !motor)) { alert('رقم الشاسيه ورقم الموتور مطلوبان لهذا النشاط.'); return; }
            const identityValues = [serialNumber, imei1, imei2].filter(Boolean).map(value => value.toLowerCase());
            if (new Set(identityValues).size !== identityValues.length) { alert('يوجد تكرار في الأرقام التعريفية لهذا الجهاز.'); return; }
            const duplicates = (allUnits || []).filter(unit => Number(unit.id) !== Number(id || 0) && (
                (serialNumber && String(unit.serialNumber || '').trim().toLowerCase() === serialNumber.toLowerCase()) ||
                (imei1 && [unit.imei1, unit.imei2].some(value => String(value || '').trim() === imei1)) ||
                (imei2 && [unit.imei1, unit.imei2].some(value => String(value || '').trim() === imei2))
            ));
            if (duplicates.length) { alert('الرقم التسلسلي أو أحد أرقام IMEI مسجل بالفعل لجهاز آخر في المخزون.'); return; }

            const savedLocalBranch = (window.BakryTenantStorage?.get('motomax_local_branch') || null) || '';
            if (savedLocalBranch && !BRANCHES.includes(savedLocalBranch)) window.BakryTenantStorage?.remove('motomax_local_branch');
            const product = allProducts.find(p => Number(p.id) === productId);
            if (!product) { alert('الصنف المحدد غير موجود في كتالوج المنتجات.'); return; }
            const businessCategory = String(product.businessCategory || product.category || profile?.current?.activities?.[0] || '').toLowerCase();
            const mobileActivity = businessCategory === 'mobiles' && !motorcycle;
            if (mobileActivity) {
                if (!serialNumber) { alert('الرقم التسلسلي Serial Number مطلوب لكل جهاز هاتف.'); return; }
                const validImei = value => {
                    if (!/^\d{15}$/.test(value)) return false;
                    let sum = 0;
                    for (let index = value.length - 1, parity = 0; index >= 0; index--, parity++) {
                        let digit = Number(value[index]);
                        if (parity % 2 === 1) {
                            digit *= 2;
                            if (digit > 9) digit -= 9;
                        }
                        sum += digit;
                    }
                    return sum % 10 === 0;
                };
                if (!validImei(imei1)) { alert('يرجى إدخال IMEI 1 صحيحًا من 15 رقمًا مع اجتياز فحص التحقق.'); return; }
                if (imei2 && !validImei(imei2)) { alert('IMEI 2 غير صحيح؛ أدخل 15 رقمًا صالحًا أو اتركه فارغًا.'); return; }
                if (imei2 && imei1 === imei2) { alert('لا يمكن تكرار IMEI 1 وIMEI 2.'); return; }
            }
            const productType = motorcycle ? (product.type || '') : '';
            const type = motorcycle ? (document.getElementById('unit-type')?.value || productType) : '';
            const unitObj = {
                productId, businessCategory,
                branch, branchUuid: window.BakryBranchIdentity?.uuidForName(branch) || null,
                serialNumber, imei1, imei2, color, cost, supplierId, status: 'متاح'
            };
            if (motorcycle) {
                unitObj.type = type;
                unitObj.chassis = chassis;
                unitObj.motor = motor;
            }
            if (id) unitObj.id = Number(id);

            try {
                if (id) {
                    const existingUnit = await MotoDB.getById('units', id);
                    if (existingUnit) {
                        unitObj.status = existingUnit.status;
                        if (existingUnit.status !== 'مباع' && branch !== existingUnit.branch) {
                            unitObj.status = 'متاح';
                        }
                        if (existingUnit.soldPrice) unitObj.soldPrice = existingUnit.soldPrice;
                        if (existingUnit.soldDate) unitObj.soldDate = existingUnit.soldDate;
                    }
                    if (window.BakryGlobalDataConsistency) { const editResult = await BakryGlobalDataConsistency.saveMaster('units', unitObj); if (editResult?.cancelled) return; }
                    else await MotoDB.update('units', unitObj);
                    App.logActivity(motorcycle ? 'تعديل بيانات مركبة' : 'تعديل جهاز بالمخزون', motorcycle ? `تعديل شاسيه (${chassis}) للموديل (${productId})` : `تعديل الجهاز التسلسلي (${serialNumber || imei1 || unitObj.id})`);
                } else {
                    const unitId = await MotoDB.add('units', unitObj);
                    
                    const prod = allProducts.find(p => p.id === productId);
                    let supName = '';
                    if (supplierId) {
                        const sup = allSuppliers.find(s => s.id === supplierId);
                        if (sup) supName = sup.name;
                    }
                    const desc = motorcycle
                        ? `شراء مركبة موديل (${prod ? prod.brand : ''}) برقم شاسيه: ${chassis}${supName ? ' من المورد (' + supName + ')' : ''} لـ (${branch})`
                        : `إضافة مخزون للصنف (${prod ? (prod.modelName || prod.brand) : 'منتج'})${serialNumber ? ' — Serial: ' + serialNumber : ''}${imei1 ? ' — IMEI: ' + imei1 : ''}${supName ? ' من المورد (' + supName + ')' : ''} لـ (${branch})`;
                    
                    const txCode = await MotoDB.generateNextTxCode();
                    const now = new Date();
                    const nowStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
                    
                    const txObj = {
                        code: txCode,
                        date: nowStr,
                        type: 'صرف',
                        category: 'شراء بضاعة',
                        amount: cost,
                        description: desc,
                        refId: unitId,
                        user: currentRole === 'admin' ? 'Admin' : 'موظف حسابات'
                    };
                    await MotoDB.add('transactions', txObj);
                    App.logActivity(motorcycle ? 'إضافة مركبة للمخزون' : 'إضافة جهاز للمخزون', motorcycle ? `شراء شاسيه (${chassis}) للموديل (${prod ? prod.brand : 'مركبة'}) لـ (${branch})` : `إضافة (${prod ? (prod.modelName || prod.brand) : 'صنف'}) بالرقم التسلسلي (${serialNumber || imei1 || unitId}) لـ (${branch})`);
                }
                await App.saveAutoBackup();

                this.closeUnitModal();
                App.switchTab('products');
                this.switchSubTab('units');
            } catch (err) {
                alert(err);
            }
        },

        deleteUnit: async function(id) {
            if (await BakryDialogs.confirm("هل أنت متأكد من حذف هذه القطعة؟")) {
                const unit = allUnits.find(u => u.id == id);
                if (unit && unit.status === 'مباع') {
                    // Check if there is an actual sale referencing this unit
                    try {
                        const sales = await MotoDB.getAll('sales');
                        const hasSale = sales.some(s => s.unitId == id);
                        if (hasSale) {
                            alert("لا يمكن حذف القطعة لأنها مباعة ومربوطة بفواتير مبيعات سابقة.");
                            return;
                        }
                    } catch (salesErr) {
                        console.error("Error checking sales for unit deletion:", salesErr);
                    }
                }
                try {
                    await MotoDB.delete('units', id);
                    App.logActivity("حذف شاسيه", `حذف الشاسيه (${unit ? unit.chassis : id}) من المخزن`);
                    await App.saveAutoBackup();
                    App.switchTab('products');
                    this.switchSubTab('units');
                } catch (err) {
                    alert(err);
                }
            }
        },

        // OPEN BATCH UNIT INGESTION (Uncapped quantity!)
        openBatchAddModal: function() {
            document.getElementById('batch-unit-form').reset();
            
            const prodSelect = document.getElementById('batch-prod-id');
            prodSelect.innerHTML = '<option value="">-- اختر موديل المنتج المشترك للشحنة --</option>';
            allProducts.forEach(p => {
                prodSelect.innerHTML += `<option value="${p.id}">${p.brand} (${p.year}) - ${p.cc}</option>`;
            });

            // Set default rows
            document.getElementById('batch-count').value = 5;
            this.generateBatchRows();

            document.getElementById('batch-unit-modal').classList.remove('hidden');
        },

        closeBatchAddModal: function() {
            document.getElementById('batch-unit-modal').classList.add('hidden');
        },

        generateBatchRows: function() {
            const count = Number(document.getElementById('batch-count').value) || 1;
            const defaultColor = document.getElementById('batch-default-color').value.trim() || 'أسود مطفي';
            const container = document.getElementById('batch-units-rows-container');
            container.innerHTML = '';

            // Generate N rows dynamically
            for (let i = 1; i <= count; i++) {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="text-center font-bold">${i}</td>
                    <td><input type="text" class="batch-row-chassis" required placeholder="رقم الشاسيه ${i}..." style="padding: 6px 12px; font-size:12px;"></td>
                    <td><input type="text" class="batch-row-motor" required placeholder="رقم الماتور ${i}..." style="padding: 6px 12px; font-size:12px;"></td>
                    <td><input type="text" class="batch-row-color" value="${defaultColor}" required placeholder="اللون..." style="padding: 6px 12px; font-size:12px;"></td>
                `;
                container.appendChild(tr);
            }
        },

        saveBatchUnits: async function(e) {
            e.preventDefault();

            const productId = Number(document.getElementById('batch-prod-id').value);
            const productType = allProducts.find(p => Number(p.id) === productId)?.type || '';
            const branch = document.getElementById('batch-branch').value;
            const cost = Number(document.getElementById('batch-cost').value);
            const count = Number(document.getElementById('batch-count').value) || 0;

            if (!productId) {
                alert("يرجى اختيار موديل المنتج المشترك.");
                return;
            }

            const chassisInputs = document.querySelectorAll('.batch-row-chassis');
            const motorInputs = document.querySelectorAll('.batch-row-motor');
            const colorInputs = document.querySelectorAll('.batch-row-color');

            const unitsToAdd = [];
            const localChassisSet = new Set();
            const localMotorSet = new Set();

            // Validate and collect rows
            for (let i = 0; i < count; i++) {
                const chassis = chassisInputs[i].value.trim();
                const motor = motorInputs[i].value.trim();
                const color = colorInputs[i].value.trim();

                if (!chassis || !motor) {
                    alert(`خطأ: يرجى التأكد من ملء حقول الشاسيه والمحرك للسطر رقم ${i+1}.`);
                    return;
                }

                // Check local row duplicate in the form
                if (localChassisSet.has(chassis) || localMotorSet.has(motor)) {
                    alert(`خطأ: هناك تكرار لرقم شاسيه أو موتور في أسطر الجدول المدخلة (السطر رقم ${i+1}). يرجى التحقق.`);
                    return;
                }

                localChassisSet.add(chassis);
                localMotorSet.add(motor);

                unitsToAdd.push({
                    productId,
                    type: productType,
                    branch,
                    branchUuid: window.BakryBranchIdentity?.uuidForName(branch) || null,
                    chassis,
                    motor,
                    color,
                    cost,
                    status: 'متاح'
                });
            }

            try {
                // Add all to DB
                for (let unit of unitsToAdd) {
                    await MotoDB.add('units', unit);
                }

                // record single collective cashbox expenditure
                const prod = allProducts.find(p => p.id === productId);
                const totalCost = cost * count;
                const desc = `شراء شحنة بضائع بالكمية عدد (${count}) دراجة موديل (${prod ? prod.brand : 'موتوسيكل'}) لـ (${branch})`;
                
                const txCode = await MotoDB.generateNextTxCode();
                const now = new Date();
                const nowStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');

                const txObj = {
                    code: txCode,
                    date: nowStr,
                    type: 'صرف',
                    category: 'شراء بضاعة',
                    amount: totalCost,
                    description: desc,
                    user: currentRole === 'admin' ? 'Admin' : 'موظف حسابات'
                };
                await MotoDB.add('transactions', txObj);

                App.logActivity("إضافة دفعة شاسيهات", `شراء شحنة جماعية بعدد (${count}) قطعة للموديل (${prod ? prod.brand : 'موتوسيكل'}) لـ (${branch})`);
                await App.saveAutoBackup();

                alert(`ممتاز! تم تسجيل وحفظ كامل شحنة البضائع بعدد (${count}) قطعة دفعة واحدة بنجاح وتنزيل تكلفتها الكلية بالخزينة.`);
                this.closeBatchAddModal();
                App.switchTab('products');
                this.switchSubTab('units');

            } catch (err) {
                alert(err);
            }
        },

        // Unified Add Modal methods
        openUnifiedAddModal: function() {
            document.getElementById('unified-inventory-form').reset();
            
            // Populate products
            const prodSelect = document.getElementById('unified-prod-id');
            prodSelect.innerHTML = '<option value="">-- اختر موديل المنتج القائم --</option>';
            allProducts.forEach(p => {
                prodSelect.innerHTML += `<option value="${p.id}">${p.type ? p.type+' — ' : ''}${p.brand} (${p.year}) - ${p.cc}</option>`;
            });

            // Populate branches
            const branchSelect = document.getElementById('unified-branch');
            branchSelect.innerHTML = '';
            BRANCHES.forEach(b => {
                branchSelect.innerHTML += `<option value="${b}">${b}</option>`;
            });

            // Populate suppliers for new model
            const supSelect = document.getElementById('unified-new-supplier-id');
            supSelect.innerHTML = '<option value="">-- اختر المورد المرتبط --</option>';
            allSuppliers.forEach(s => {
                supSelect.innerHTML += `<option value="${s.id}">${s.name} (${s.type})</option>`;
            });

            // Populate suppliers for existing model
            const existingSupSelect = document.getElementById('unified-existing-supplier-id');
            if (existingSupSelect) {
                existingSupSelect.innerHTML = '<option value="">-- اختر المورد المرتبط --</option>';
                allSuppliers.forEach(s => {
                    existingSupSelect.innerHTML += `<option value="${s.id}">${s.name} (${s.type})</option>`;
                });
            }

            // Set defaults
            document.getElementById('unified-model-type').value = 'existing';
            this.onUnifiedModelTypeChange('existing');
            document.getElementById('unified-count').value = 5;
            this.generateUnifiedRows();

            document.getElementById('unified-inventory-modal').classList.remove('hidden');
        },

        closeUnifiedAddModal: function() {
            document.getElementById('unified-inventory-modal').classList.add('hidden');
        },

        onUnifiedModelTypeChange: function(type) {
            const existingGroup = document.getElementById('unified-existing-model-group');
            const newGroup = document.getElementById('unified-new-model-fields');
            
            if (type === 'new') {
                existingGroup.classList.add('hidden');
                newGroup.classList.remove('hidden');
                document.getElementById('unified-prod-id').removeAttribute('required');
                
                document.getElementById('unified-new-brand').setAttribute('required', 'required');
                document.getElementById('unified-new-price').setAttribute('required', 'required');
                document.getElementById('unified-new-supplier-id').setAttribute('required', 'required');
                
                MotoDB.generateNextCode('products', 'P').then(code => {
                    document.getElementById('unified-new-code').value = code;
                });
            } else {
                existingGroup.classList.remove('hidden');
                newGroup.classList.add('hidden');
                document.getElementById('unified-prod-id').setAttribute('required', 'required');
                
                document.getElementById('unified-new-brand').removeAttribute('required');
                document.getElementById('unified-new-price').removeAttribute('required');
                document.getElementById('unified-new-supplier-id').removeAttribute('required');
            }
        },

        onUnifiedExistingProductChange: function(productId) {
            const supplierSelect = document.getElementById('unified-existing-supplier-id');
            if (!supplierSelect) return;
            if (!productId) {
                supplierSelect.value = '';
                return;
            }
            const prod = allProducts.find(p => p.id === Number(productId));
            if (prod && prod.supplierId) {
                supplierSelect.value = prod.supplierId;
            } else {
                supplierSelect.value = '';
            }
        },

        generateUnifiedRows: function() {
            const count = Number(document.getElementById('unified-count').value) || 1;
            const defaultColor = document.getElementById('unified-default-color').value.trim() || 'أسود مطفي';
            const container = document.getElementById('unified-units-rows-container');
            container.innerHTML = '';

            for (let i = 1; i <= count; i++) {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="text-center font-bold">${i}</td>
                    <td><input type="text" class="unified-row-chassis" required placeholder="رقم الشاسيه ${i}..." style="padding: 6px 12px; font-size:12px; width: 100%;"></td>
                    <td><input type="text" class="unified-row-motor" required placeholder="رقم الماتور ${i}..." style="padding: 6px 12px; font-size:12px; width: 100%;"></td>
                    <td><input type="text" class="unified-row-color" value="${defaultColor}" required placeholder="اللون..." style="padding: 6px 12px; font-size:12px; width: 100%;"></td>
                `;
                container.appendChild(tr);
            }
        },

        saveUnifiedAdd: async function(e) {
            e.preventDefault();

            const modelType = document.getElementById('unified-model-type').value;
            const count = Number(document.getElementById('unified-count').value) || 0;
            if (App.isDemoMode) {
                if (modelType === 'new' && allProducts.length >= 3) {
                    alert("عذراً، هذه نسخة تجريبية محدودة بـ 3 موديلات منتجات فقط. لتفعيل النسخة الكاملة يرجى التواصل مع Hossam Hamaki.");
                    return;
                }
                if (allUnits.length + count > 3) {
                    alert("عذراً، هذه نسخة تجريبية محدودة بـ 3 قطع دراجات نارية فقط. لتفعيل النسخة الكاملة يرجى التواصل مع Hossam Hamaki.");
                    return;
                }
            }
            const branch = document.getElementById('unified-branch').value;
            const cost = Number(document.getElementById('unified-cost').value);

            let productId = null;
            let supplierId = null;

            if (modelType === 'new') {
                const brand = document.getElementById('unified-new-brand').value.trim();
                const type = document.getElementById('unified-new-type').value;
                const year = Number(document.getElementById('unified-new-year').value);
                const cc = document.getElementById('unified-new-cc').value.trim();
                const price = Number(document.getElementById('unified-new-price').value);
                supplierId = Number(document.getElementById('unified-new-supplier-id').value);
                const notes = document.getElementById('unified-new-notes').value.trim();
                const code = document.getElementById('unified-new-code').value;

                if (!brand || !supplierId) {
                    alert("يرجى تعبئة حقول الموديل الجديد الإلزامية.");
                    return;
                }

                try {
                    const prodObj = { code, brand, type, year, cc, price, supplierId, notes };
                    productId = await MotoDB.add('products', prodObj);
                    App.logActivity("إضافة موديل", `إضافة موديل منتج جديد: ${brand} (كود: ${code})`);
                } catch (err) {
                    alert("خطأ في حفظ الموديل الجديد: " + err);
                    return;
                }
            } else {
                productId = Number(document.getElementById('unified-prod-id').value);
                if (!productId) {
                    alert("يرجى اختيار موديل الدراجة القائم.");
                    return;
                }
                const existingSupSelect = document.getElementById('unified-existing-supplier-id');
                if (existingSupSelect) {
                    supplierId = Number(existingSupSelect.value);
                    if (supplierId) {
                        try {
                            const prod = allProducts.find(p => p.id === productId) || await MotoDB.getById('products', productId);
                            if (prod && prod.supplierId !== supplierId) {
                                prod.supplierId = supplierId;
                                await MotoDB.update('products', prod);
                            }
                        } catch (err) {
                            console.error("Failed to update product supplier:", err);
                        }
                    }
                }
            }

            const chassisInputs = document.querySelectorAll('.unified-row-chassis');
            const motorInputs = document.querySelectorAll('.unified-row-motor');
            const colorInputs = document.querySelectorAll('.unified-row-color');

            const unitsToAdd = [];
            const localChassisSet = new Set();
            const localMotorSet = new Set();

            for (let i = 0; i < count; i++) {
                const chassis = chassisInputs[i].value.trim();
                const motor = motorInputs[i].value.trim();
                const color = colorInputs[i].value.trim();

                if (!chassis || !motor) {
                    alert(`خطأ: يرجى إدخال الشاسيه والمحرك للسطر رقم ${i+1}.`);
                    return;
                }

                if (localChassisSet.has(chassis) || localMotorSet.has(motor)) {
                    alert(`خطأ: رقم الشاسيه أو الموتور مكرر بالجدول (السطر رقم ${i+1}).`);
                    return;
                }

                localChassisSet.add(chassis);
                localMotorSet.add(motor);

                unitsToAdd.push({
                    productId,
                    type: modelType === 'new' ? document.getElementById('unified-new-type').value : (allProducts.find(p => Number(p.id) === Number(productId))?.type || ''),
                    branch,
                    branchUuid: window.BakryBranchIdentity?.uuidForName(branch) || null,
                    chassis,
                    motor,
                    color,
                    cost,
                    supplierId: supplierId || null,
                    status: 'متاح'
                });
            }

            try {
                for (let unit of unitsToAdd) {
                    await MotoDB.add('units', unit);
                }

                const totalCost = cost * count;
                const prod = allProducts.find(p => p.id === productId) || await MotoDB.getById('products', productId);
                
                // Get supplier name if we have supplierId
                let supName = '';
                if (!supplierId && prod && prod.supplierId) {
                    supplierId = prod.supplierId;
                }
                if (supplierId) {
                    const sup = allSuppliers.find(s => s.id === supplierId);
                    if (sup) supName = sup.name;
                }

                const desc = `شراء شحنة مخزون بعدد (${count}) قطعة للموديل (${prod ? prod.brand : 'موتوسيكل'})${supName ? ' من المورد (' + supName + ')' : ''} لـ (${branch})`;
                
                const txCode = await MotoDB.generateNextTxCode();
                const now = new Date();
                const nowStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');

                const txObj = {
                    code: txCode,
                    date: nowStr,
                    type: 'صرف',
                    category: 'شراء بضاعة',
                    amount: totalCost,
                    description: desc,
                    user: currentRole === 'admin' ? 'Admin' : 'موظف حسابات'
                };
                await MotoDB.add('transactions', txObj);

                App.logActivity("شحن مخزون موحد", `شراء شحنة (${count}) قطع للموديل (${prod ? prod.brand : 'موتوسيكل'})${supName ? ' من المورد (' + supName + ')' : ''} لـ (${branch}) بتكلفة (${totalCost.toLocaleString('ar-EG')} ج.م)`);
                await App.saveAutoBackup();

                alert(`تم تسجيل وحفظ شحنة المخزون بالكامل بعدد (${count}) قطعة بنجاح!`);
                this.closeUnifiedAddModal();
                App.switchTab('products');
                this.switchSubTab('units');
            } catch (err) {
                alert(err);
            }
        },

        // Edit stock physical unit
        openEditUnitModal: async function(id) {
            const unit = await MotoDB.getById('units', id);
            if (!unit) return;
            const profile = window.BakryBusinessProfile;
            const selectedCategory = String(profile?.productCategory || profile?.current?.activities?.[0] || '').toLowerCase();
            const motorcycle = selectedCategory === 'motorcycles';
            document.getElementById('unit-form').reset();
            document.getElementById('unit-id').value = unit.id;
            const productSelect = document.getElementById('unit-prod-id');
            productSelect.replaceChildren();
            (allProducts || []).filter(product => {
                const category = String(product.businessCategory || product.category || '').toLowerCase();
                return category ? category === selectedCategory : motorcycle;
            }).forEach(product => {
                const category = String(product.businessCategory || product.category || (motorcycle ? 'motorcycles' : '')).toLowerCase();
                const label = motorcycle
                    ? `${product.type ? product.type + ' — ' : ''}${product.brand} (${product.year || '—'}) - ${product.cc || '—'}`
                    : (category === 'mobiles'
                        ? `${product.manufacturer || ''} ${product.modelName || product.brand}${product.storage ? ' — ' + product.storage : ''}`
                        : (product.productName || product.brand || product.code));
                const option = new Option(label, String(product.id));
                option.dataset.businessCategory = category;
                option.selected = Number(product.id) === Number(unit.productId);
                productSelect.add(option);
            });
            const branchSelect = document.getElementById('unit-branch');
            branchSelect.replaceChildren();
            BRANCHES.forEach(branch => branchSelect.add(new Option(branch, branch, false, branch === unit.branch)));
            const supplierSelect = document.getElementById('unit-supplier-id');
            if (supplierSelect) {
                supplierSelect.replaceChildren(new Option('-- اختر المورد (اختياري) --', ''));
                allSuppliers.forEach(supplier => supplierSelect.add(new Option(
                    `${supplier.name}${supplier.type ? ' (' + supplier.type + ')' : ''}`,
                    String(supplier.id),
                    false,
                    Number(supplier.id) === Number(unit.supplierId)
                )));
            }
            window.BakryBusinessProfile?.ensureMobileUnitFields?.();
            const unitType = document.getElementById('unit-type');
            const chassis = document.getElementById('unit-chassis');
            const motor = document.getElementById('unit-motor');
            if (unitType) unitType.value = unit.type || (allProducts.find(product => Number(product.id) === Number(unit.productId))?.type) || '';
            if (chassis) chassis.value = unit.chassis || '';
            if (motor) motor.value = unit.motor || '';
            document.getElementById('unit-color').value = unit.color || '';
            const serial = document.getElementById('unit-serial-number');
            const imeiOne = document.getElementById('unit-imei1');
            const imeiTwo = document.getElementById('unit-imei2');
            if (serial) serial.value = unit.serialNumber || '';
            if (imeiOne) imeiOne.value = unit.imei1 || '';
            if (imeiTwo) imeiTwo.value = unit.imei2 || '';
            document.getElementById('unit-cost').value = unit.cost || '';
            document.getElementById('unit-modal-title').textContent = motorcycle
                ? 'تعديل بيانات مركبة بالمخزون'
                : (String(unit.businessCategory || '') === 'mobiles' ? 'تعديل بيانات جهاز فعلي' : 'تعديل وحدة بالمخزون');
            document.getElementById('unit-modal').classList.remove('hidden');
        },

        openTransferUnitModal: async function(id) {
            const unit = await MotoDB.getById('units', id);
            if (!unit) return;
            const profile = window.BakryBusinessProfile;
            const product = allProducts.find(row => Number(row.id) === Number(unit.productId));
            const motorcycle = profile?.isMotorcycle === true;
            const label = motorcycle
                ? unit.chassis || unit.motor || unit.id
                : (unit.serialNumber || unit.imei1 || product?.modelName || product?.brand || unit.id);
            document.getElementById('transfer-unit-id').value = unit.id;
            document.getElementById('transfer-chassis-lbl').textContent = label;
            const labelNode = document.querySelector('label[for="transfer-chassis-lbl"]');
            if (labelNode) labelNode.textContent = motorcycle ? 'معرّف المركبة' : 'معرّف الوحدة / المنتج';
            document.getElementById('transfer-current-branch-lbl').textContent = unit.branch || 'الفرع الرئيسي';
            const branchSelect = document.getElementById('transfer-target-branch');
            branchSelect.replaceChildren();
            BRANCHES.forEach(branch => branchSelect.add(new Option(branch, branch, false, branch === unit.branch)));
            document.getElementById('transfer-unit-modal').classList.remove('hidden');
        },

        saveTransferUnit: async function(e) {
            e.preventDefault();

            const unitId = Number(document.getElementById('transfer-unit-id').value);
            const targetBranch = document.getElementById('transfer-target-branch').value;

            try {
                const unit = await MotoDB.getById('units', unitId);
                if (!unit) return;

                const oldBranch = unit.branch || 'الفرع الرئيسي';
                unit.branch = targetBranch;
                unit.branchUuid = window.BakryBranchIdentity?.uuidForName(targetBranch) || null;
                if (unit.status !== 'مباع') {
                    unit.status = 'متاح';
                }
                
                await MotoDB.update('units', unit);

                App.logActivity("تحويل مخزون", `تحويل الشاسيه (${unit.chassis}) من فرع (${oldBranch}) إلى فرع (${targetBranch}) وتحديث الحالة إلى (${unit.status})`);
                await App.saveAutoBackup();

                alert(`تم تحويل القطعة بنجاح إلى فرع: ${targetBranch}`);
                document.getElementById('transfer-unit-modal').classList.add('hidden');
                App.switchTab('products');
                this.switchSubTab('units');
            } catch (err) {
                alert("فشل عملية النقل والتحويل: " + err);
            }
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
    if(category){category.value=window.BakryBusinessProfile?.productCategory||'mobiles';category.dispatchEvent(new Event('change',{bubbles:true}));}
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
  },

  async openEditProductModal(id) {
    const product=await MotoDB.getById('products',id);if(!product)return;
    const form=document.getElementById('product-form');if(form)form.reset();
    window.BakryBusinessProfile?.ensureProductFields?.();
    const set=(field,value)=>{const node=document.getElementById(field);if(node)node.value=value??'';};
    set('prod-id',product.id);set('prod-code',product.code);set('prod-brand',product.brand||product.productName);
    set('prod-price',product.price);set('prod-notes',product.notes);set('prod-manufacturer',product.manufacturer);
    set('prod-model-name',product.modelName);set('prod-storage',product.storage);set('prod-ram',product.ram);
    set('prod-screen-size',product.screenSize);set('prod-os',product.os);set('prod-stock-quantity',product.stockQuantity??0);
    const category=document.getElementById('prod-business-category');
    if(category){category.value=product.businessCategory||product.category||'mobiles';category.dispatchEvent(new Event('change',{bubbles:true}));}
    Object.entries(product.specifications||{}).forEach(([key,value])=>set('prod-spec-'+key,value));
    const match=window.BakryRetailProductCatalog?.match?.(product.businessCategory||product.category,product.manufacturer,product.modelName||product.brand);
    const maker=document.getElementById('retail-catalog-manufacturer'),model=document.getElementById('retail-product-model-catalog-select');
    if(maker&&match){maker.value=match.manufacturer;maker.dispatchEvent(new Event('change',{bubbles:true}));if(model)model.value=match.id;}
    const supplier=document.getElementById('prod-supplier-id');
    if(supplier){supplier.replaceChildren(new Option('-- اختر المورد (اختياري) --',''));(allSuppliers||[]).forEach(item=>supplier.add(new Option(item.name,String(item.id),false,Number(item.id)===Number(product.supplierId))));}
    document.getElementById('product-modal-title').textContent='تعديل بيانات المنتج ومواصفاته';
    document.getElementById('product-modal')?.classList.remove('hidden');
  },

  async saveProduct(event) {
    event.preventDefault();
    const read=id=>String(document.getElementById(id)?.value??'').trim();
    const id=read('prod-id'),category=read('prod-business-category')||'mobiles';
    const manufacturer=read('prod-manufacturer'),modelName=read('prod-model-name'),typedName=read('prod-brand');
    const brand=typedName||(manufacturer&&modelName?manufacturer+' '+modelName:modelName);
    if(!brand){alert('يرجى إدخال اسم المنتج أو الموديل.');return;}
    if(category==='mobiles'&&!modelName&&!typedName){alert('يرجى إدخال موديل الهاتف أو اختياره من المكتبة.');return;}
    const existing=id?(allProducts||[]).find(item=>Number(item.id)===Number(id)):null;
    const specifications={...(existing?.specifications||{})};
    Object.keys(window.BakryRetailProductCatalog?.specLabels||{}).forEach(key=>{
      const field=document.getElementById('prod-spec-'+key);
      if(field){const value=String(field.value||'').trim();if(value)specifications[key]=value;else delete specifications[key];}
    });
    const product={
      code:read('prod-code'),brand,productName:brand,manufacturer,modelName:modelName||brand,
      businessCategory:category,category,storage:read('prod-storage'),ram:read('prod-ram'),
      screenSize:read('prod-screen-size'),os:read('prod-os'),price:Math.max(0,Number(read('prod-price'))||0),
      supplierId:Number(read('prod-supplier-id'))||null,notes:read('prod-notes'),
      stockQuantity:category==='mobiles'?null:Math.max(0,Math.floor(Number(read('prod-stock-quantity'))||0)),
      specifications
    };
    if(id)product.id=Number(id);
    try{
      if(id){
        if(window.BakryGlobalDataConsistency){const result=await BakryGlobalDataConsistency.saveMaster('products',product);if(result?.cancelled)return;}
        else await MotoDB.update('products',product);
        App.logActivity('تعديل منتج','تعديل المنتج '+brand+' (كود: '+product.code+')');
      }else{
        await MotoDB.add('products',product);
        App.logActivity('إضافة منتج','إضافة المنتج '+brand+' (كود: '+product.code+')');
      }
      await App.saveAutoBackup();this.closeProductModal();await App.switchTab('products');
    }catch(error){console.error('Retail product save failed',error);alert('تعذر حفظ المنتج: '+(error?.message||error));}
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

  openAddUnitModal() {
    const form=document.getElementById('unit-form');if(form)form.reset();
    const category=String(window.BakryBusinessProfile?.productCategory||'mobiles').toLowerCase();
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
    const imei1=String(document.getElementById('unit-imei1')?.value||'').replace(/\s+/g,'');
    const imei2=String(document.getElementById('unit-imei2')?.value||'').replace(/\s+/g,'');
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
      cost:Math.max(0,Number(document.getElementById('unit-cost')?.value||0)),supplierId,status:'متاح'
    };
    try{
      if(id){
        const previous=await MotoDB.getById('units',id);if(!previous)throw new Error('الوحدة غير موجودة.');
        unit.id=id;unit.status=previous.status;unit.soldPrice=previous.soldPrice;unit.soldDate=previous.soldDate;
        if(window.BakryGlobalDataConsistency){const result=await BakryGlobalDataConsistency.saveMaster('units',unit);if(result?.cancelled)return;}
        else await MotoDB.update('units',unit);
        App.logActivity('تعديل وحدة مخزنية','تعديل الوحدة '+(serial||imei1||id));
      }else{
        const unitId=await MotoDB.add('units',unit);
        const txCode=await MotoDB.generateNextTxCode(),now=new Date();
        const stamp=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
        await MotoDB.add('transactions',{code:txCode,date:stamp,type:'صرف',category:'شراء بضاعة',amount:unit.cost,description:'إضافة '+(product.brand||product.modelName||'منتج')+' إلى المخزون'+(serial?' — Serial: '+serial:'')+(imei1?' — IMEI: '+imei1:'')+' للفرع ('+branch+')',refId:unitId,user:currentRole==='admin'?'Admin':'موظف حسابات'});
        App.logActivity('إضافة وحدة مخزنية','إضافة '+(product.brand||product.modelName||'منتج')+' ('+(serial||imei1||unitId)+')');
      }
      await App.saveAutoBackup();this.closeUnitModal();await App.switchTab('products');this.switchSubTab('units');
    }catch(error){console.error('Save unit failed',error);alert('تعذر حفظ الوحدة: '+(error?.message||error));}
  },

  async openEditUnitModal(id) {
    const unit=await MotoDB.getById('units',id);if(!unit)return;
    this.openAddUnitModal();
    document.getElementById('unit-id').value=unit.id;
    document.getElementById('unit-prod-id').value=String(unit.productId);
    document.getElementById('unit-branch').value=unit.branch||'';
    document.getElementById('unit-color').value=unit.color||'';
    document.getElementById('unit-cost').value=unit.cost??'';
    document.getElementById('unit-serial-number').value=unit.serialNumber||'';
    document.getElementById('unit-imei1').value=unit.imei1||'';
    document.getElementById('unit-imei2').value=unit.imei2||'';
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

