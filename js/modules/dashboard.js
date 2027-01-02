/* Bakry ERP V9.4.21 R6.5 HF65 — Dashboard business module. Load after js/app.js. */
App.Dashboard = {
        _renderSequence: 0,
        render: async function() {
            const renderSequence = ++this._renderSequence;
            const snapshot = await (App.PageData?.getSnapshot ? App.PageData.getSnapshot(['sales', 'transactions', 'installments', 'supplier_dues', 'customers']) : MotoDB.getSnapshot(['sales', 'transactions', 'installments', 'supplier_dues', 'customers']));
            if (renderSequence !== this._renderSequence || !document.getElementById('dashboard-page')?.classList.contains('active')) return;
            const { sales, transactions: txs, installments, supplier_dues: supplierDues, customers } = snapshot;
            
            const customerStats = window.BakryCustomerInstallmentStatus?.summarizeCustomers(customers, sales, installments);
            if (customerStats) {
                const formatCount = value => Number(value || 0).toLocaleString('ar-EG');
                const total = document.getElementById('dashboard-customer-total');
                const remaining = document.getElementById('dashboard-customer-remaining');
                const paid = document.getElementById('dashboard-customer-paid');
                const cashOnly = document.getElementById('dashboard-customer-cash-only');
                if (total) total.textContent = formatCount(customerStats.totalCustomers);
                if (remaining) remaining.textContent = formatCount(customerStats.customersWithRemaining);
                if (paid) paid.textContent = formatCount(customerStats.customersWithCompletedContracts ?? customerStats.customersFullyPaid);
                if (cashOnly) cashOnly.textContent = formatCount(customerStats.customersCashOnly);
                const stamp = document.getElementById('dashboard-customer-stats-status');
                if (stamp) {
                    const gap = customerStats.customersUnclassified;
                    const gapText = gap
                        ? ` — غير مصنف: <button type="button" class="hf9-dashboard-status-link" onclick="App.HF9Features.openUnclassified('all')">${formatCount(gap)}</button> (بدون مبيعات: <button type="button" class="hf9-dashboard-status-link" onclick="App.HF9Features.openUnclassified('no-sales')">${formatCount(customerStats.customersWithoutSales)}</button>، عقود تحتاج مراجعة: <button type="button" class="hf9-dashboard-status-link" onclick="App.HF9Features.openUnclassified('unresolved-installment-contract')">${formatCount(customerStats.customersWithUnresolvedInstallments)}</button>، اختلاف تطابق الرصيد: <button type="button" class="hf9-dashboard-status-link" onclick="App.HF9Features.openUnclassified('balance-mismatch')">${formatCount(customerStats.customersWithBalanceMismatch)}</button>، نوع بيع غير معروف: <button type="button" class="hf9-dashboard-status-link" onclick="App.HF9Features.openUnclassified('unknown-sale-type')">${formatCount(customerStats.customersWithUnknownSaleType)}</button>)`
                        : ' — كل العملاء مصنفون دون تداخل';
                    const integrityText = customerStats.classificationIsDisjoint && customerStats.classificationDifference === 0
                        ? ' — إجمالي التصنيفات مطابق للإجمالي'
                        : ` — يلزم مراجعة المطابقة (فرق ${formatCount(customerStats.classificationDifference)})`;
                    stamp.innerHTML = `إحصائيات مباشرة من SQLite${gapText}${integrityText}`;
                    stamp.title = `مبيعات يتيمة غير مرتبطة بعميل: ${customerStats.orphanSalesCount}`;
                }
            }

            const now = new Date();
            const currentYear = now.getFullYear();
            const currentMonth = now.getMonth() + 1; // 1-indexed
            const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
            const todayStr = getLocalDateISO(now);

            // 1-4. Live dashboard KPIs (computed from the same SQLite snapshot).
            // Keep these calculations local to this render to avoid a second database read.
            const liveMetrics = window.BakryLiveMetrics;
            const salesMetrics = liveMetrics?.calculateSales?.(sales, now);
            if (salesMetrics) {
                document.getElementById('metric-sales-month-count').textContent = salesMetrics.monthCount.toLocaleString('ar-EG') + " قطعة";
                document.getElementById('metric-sales-year-count').textContent = salesMetrics.yearCount.toLocaleString('ar-EG') + " قطعة";
                document.getElementById('metric-sales-total-value').textContent = liveMetrics.formatMoney(salesMetrics.totalValue);
                document.getElementById('metric-sales-monthly-avg').textContent = liveMetrics.formatMoney(salesMetrics.monthlyAverage);
                const branchCount = document.getElementById('metric-sales-branches');
                const branchDetails = document.getElementById('metric-sales-branches-detail');
                if (branchCount) branchCount.textContent = `${salesMetrics.branchCount.toLocaleString('ar-EG')} فرع`;
                if (branchDetails) {
                    branchDetails.textContent = salesMetrics.branches.slice(0, 4).map(item => `${item.name}: ${liveMetrics.formatMoney(item.value)} (${item.count.toLocaleString('ar-EG')} عملية)`).join(' • ') || 'لا توجد مبيعات مسجلة حسب الفرع';
                    branchDetails.title = salesMetrics.branches.map(item => `${item.name}: ${liveMetrics.formatMoney(item.value)} — ${item.count.toLocaleString('ar-EG')} عملية`).join('\n');
                }
            } else {
                const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                const monthSales = sales.filter(s => String(s.saleDate || '').startsWith(monthPrefix));
                const yearSales = sales.filter(s => String(s.saleDate || '').startsWith(String(now.getFullYear())));
                const totalSalesSum = sales.reduce((sum, sale) => sum + (Number(sale.salePrice) || 0), 0);
                const distinctMonths = [...new Set(sales.map(s => String(s.saleDate || '').substring(0, 7)).filter(Boolean))].length || 1;
                document.getElementById('metric-sales-month-count').textContent = monthSales.length.toLocaleString('ar-EG') + " قطعة";
                document.getElementById('metric-sales-year-count').textContent = yearSales.length.toLocaleString('ar-EG') + " قطعة";
                document.getElementById('metric-sales-total-value').textContent = totalSalesSum.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-sales-monthly-avg').textContent = (totalSalesSum / distinctMonths).toLocaleString('ar-EG') + " ج.م";
            }

            const installmentMetrics = liveMetrics?.calculateInstallments?.(installments);
            if (installmentMetrics) {
                document.getElementById('metric-inst-total-due').textContent = liveMetrics.formatMoney(installmentMetrics.totalDue);
                document.getElementById('metric-inst-collected').textContent = liveMetrics.formatMoney(installmentMetrics.collected);
                document.getElementById('metric-inst-remaining').textContent = liveMetrics.formatMoney(installmentMetrics.remaining);
            } else {
                const instTotalDue = installments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                const instCollected = installments.reduce((sum, item) => {
                    const amount = Math.max(0, Number(item.amount) || 0);
                    const paid = item.paidAmount == null
                        ? (String(item.status || '').toLowerCase() === 'paid' ? amount : 0)
                        : Math.min(amount, Math.max(0, Number(item.paidAmount) || 0));
                    return sum + paid;
                }, 0);
                document.getElementById('metric-inst-total-due').textContent = instTotalDue.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-inst-collected').textContent = instCollected.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-inst-remaining').textContent = Math.max(0, instTotalDue - instCollected).toLocaleString('ar-EG') + " ج.م";
            }

            const treasuryMetrics = liveMetrics?.calculateTreasury?.(txs);
            if (treasuryMetrics) {
                document.getElementById('metric-treasury-balance').textContent = liveMetrics.formatMoney(treasuryMetrics.safeBalance);
                document.getElementById('metric-treasury-cash').textContent = liveMetrics.formatMoney(treasuryMetrics.cashBalance);
                document.getElementById('metric-treasury-bank').textContent = liveMetrics.formatMoney(treasuryMetrics.bankBalance);
            } else {
                let treasuryBalance = 0, treasuryCash = 0, treasuryBank = 0;
                txs.forEach(t => {
                    const amount = Number(t.amount) || 0;
                    const isBank = /بنك|بنكي|فيزا|visa|bank|card/i.test(String(t.paymentMethod || ''));
                    const direction = String(t.type || '') === 'قبض' ? 1 : -1;
                    treasuryBalance += direction * amount;
                    if (isBank) treasuryBank += direction * amount; else treasuryCash += direction * amount;
                });
                document.getElementById('metric-treasury-balance').textContent = treasuryBalance.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-treasury-cash').textContent = treasuryCash.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-treasury-bank').textContent = treasuryBank.toLocaleString('ar-EG') + " ج.م";
            }

            const supplierMetrics = liveMetrics?.calculateSupplierDues?.(supplierDues, now);
            if (supplierMetrics) {
                document.getElementById('metric-suppliers-total-due').textContent = liveMetrics.formatMoney(supplierMetrics.totalDue);
                document.getElementById('metric-suppliers-due-month').textContent = liveMetrics.formatMoney(supplierMetrics.dueThisMonth);
            } else {
                const suppliersTotalDue = supplierDues.reduce((sum, due) => sum + Math.max(0, (Number(due.totalAmount) || 0) - (Number(due.paidAmount) || 0)), 0);
                const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                const suppliersDueMonth = supplierDues.reduce((sum, due) => String(due.dueDate || '').startsWith(monthPrefix)
                    ? sum + Math.max(0, (Number(due.totalAmount) || 0) - (Number(due.paidAmount) || 0)) : sum, 0);
                document.getElementById('metric-suppliers-total-due').textContent = suppliersTotalDue.toLocaleString('ar-EG') + " ج.م";
                document.getElementById('metric-suppliers-due-month').textContent = suppliersDueMonth.toLocaleString('ar-EG') + " ج.م";
            }

            // 5. Showroom Health Indicator
            const overdueData = installments.reduce((acc, inst) => {
                if (inst.status === 'overdue' || (inst.status === 'pending' && inst.dueDate < todayStr)) {
                    acc.overdueCount++; acc.overdueSum += Number(inst.amount) || 0;
                }
                return acc;
            }, { overdueCount: 0, overdueSum: 0 });
            
            // 6. Smart Alerts Calculations & Rendering
            const alertContainer = document.getElementById('smart-alerts-container');
            const alertBadge = document.getElementById('dashboard-alerts-count-badge');
            if (alertContainer) {
                alertContainer.innerHTML = '';
            }
            
            const alertsHtml = [];
            let activeAlertCount = 0;

            // Overdue Installments (Urgent)
            if (overdueData.overdueCount > 0) {
                activeAlertCount++;
                alertsHtml.push(`
                    <div class="smart-alert-card danger">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-circle-exclamation text-crimson"></i>
                                <span>أقساط متأخرة واجبة التحصيل فوراً</span>
                            </div>
                            <span class="smart-alert-badge badge-danger-soft">${overdueData.overdueCount} قسط متأخر</span>
                        </div>
                        <div style="font-size: 11.5px; opacity: 0.9;">
                            إجمالي المبالغ المتأخرة: <strong style="color: #f87171;">${overdueData.overdueSum.toLocaleString('ar-EG')} ج.م</strong>
                        </div>
                    </div>
                `);
            }

            // Installments Due Today
            const dueTodayCount = installments.filter(i => i.status === 'pending' && i.dueDate === todayStr).length;
            if (dueTodayCount > 0) {
                activeAlertCount++;
                alertsHtml.push(`
                    <div class="smart-alert-card danger">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-file-invoice-dollar text-crimson"></i>
                                <span>أقساط وإيصالات مستحقة السداد اليوم</span>
                            </div>
                            <span class="smart-alert-badge badge-danger-soft">${dueTodayCount} مستحق اليوم</span>
                        </div>
                    </div>
                `);
            }

            // Installments Due Soon (within 3 days)
            const threeDaysLaterDate = new Date(now);
            threeDaysLaterDate.setDate(threeDaysLaterDate.getDate() + 3);
            const threeDaysLater = getLocalDateISO(threeDaysLaterDate);
            const dueSoonInsts = installments.filter(i => i.status === 'pending' && i.dueDate > todayStr && i.dueDate <= threeDaysLater);
            if (dueSoonInsts.length > 0) {
                activeAlertCount++;
                alertsHtml.push(`
                    <div class="smart-alert-card warning">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-triangle-exclamation text-orange"></i>
                                <span>أقساط تقترب من موعد الاستحقاق (خلال 3 أيام)</span>
                            </div>
                            <span class="smart-alert-badge badge-warning-soft">${dueSoonInsts.length} عميل</span>
                        </div>
                    </div>
                `);
            }

            // Supplier dues in 7 days
            const sevenDaysLaterDate = new Date(now);
            sevenDaysLaterDate.setDate(sevenDaysLaterDate.getDate() + 7);
            const sevenDaysLater = getLocalDateISO(sevenDaysLaterDate);
            const dueSoonSuppliers = supplierDues.filter(d => d.status !== 'paid' && d.dueDate >= todayStr && d.dueDate <= sevenDaysLater);
            if (dueSoonSuppliers.length > 0) {
                activeAlertCount++;
                const totalDueSoonSupAmount = dueSoonSuppliers.reduce((sum, d) => sum + (d.totalAmount - d.paidAmount), 0);
                alertsHtml.push(`
                    <div class="smart-alert-card warning">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-truck-field text-orange"></i>
                                <span>مستحقات للموردين تقترب من الاستحقاق (خلال أسبوع)</span>
                            </div>
                            <span class="smart-alert-badge badge-warning-soft">${totalDueSoonSupAmount.toLocaleString('ar-EG')} ج.م</span>
                        </div>
                        <div style="font-size: 11.5px; opacity: 0.9;">
                            عدد الفواتير المستحقة قريباً: <strong>${dueSoonSuppliers.length} فاتورة</strong>
                        </div>
                    </div>
                `);
            }

            // Stock Alerts: Out of Stock (0) vs Critical Low Stock (1)
            const outOfStockProducts = [];
            const criticalLowStockProducts = [];
            
            const availableByProduct = new Map();
            (allUnits || []).forEach(unit => {
                if (String(unit.status || '') !== 'متاح') return;
                const key=Number(unit.productId);
                availableByProduct.set(key,(availableByProduct.get(key)||0)+1);
            });
            allProducts.forEach(product => {
                const category=String(product.businessCategory||product.category||'').toLowerCase();
                const count=category==='mobiles'
                    ? (availableByProduct.get(Number(product.id))||0)
                    : Math.max(0,Math.floor(Number(product.stockQuantity)||0));
                const modelLabel=String(product.modelName||product.productName||product.brand||product.code||'منتج');
                if(count===0)outOfStockProducts.push({name:modelLabel,count:0});
                else if(count===1)criticalLowStockProducts.push({name:modelLabel,count:1});
            });

            // Out of stock alert
            if (outOfStockProducts.length > 0) {
                activeAlertCount++;
                const chips = outOfStockProducts.map(p => `
                    <div class="smart-alert-chip">
                        <span class="model-name">${p.name}</span>
                        <span class="stock-pill out">نفد (0)</span>
                    </div>
                `).join('');

                alertsHtml.push(`
                    <div class="smart-alert-card danger">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-boxes-stacked text-crimson"></i>
                                <span>أصناف نفدت بالكامل من المعرض</span>
                            </div>
                            <span class="smart-alert-badge badge-danger-soft">${outOfStockProducts.length} صنف نفد</span>
                        </div>
                        <div class="smart-alert-chips">
                            ${chips}
                        </div>
                    </div>
                `);
            }

            // Critical low stock alert (1 item left)
            if (criticalLowStockProducts.length > 0) {
                activeAlertCount++;
                const chips = criticalLowStockProducts.map(p => `
                    <div class="smart-alert-chip">
                        <span class="model-name">${p.name}</span>
                        <span class="stock-pill low">متبقي 1 فقط</span>
                    </div>
                `).join('');

                alertsHtml.push(`
                    <div class="smart-alert-card warning">
                        <div class="smart-alert-header">
                            <div class="smart-alert-title">
                                <i class="fa-solid fa-triangle-exclamation text-orange"></i>
                                <span>أصناف في المخزون الحرج (متبقي قطعة واحدة)</span>
                            </div>
                            <span class="smart-alert-badge badge-warning-soft">${criticalLowStockProducts.length} صنف</span>
                        </div>
                        <div class="smart-alert-chips">
                            ${chips}
                        </div>
                    </div>
                `);
            }

            if (renderSequence !== this._renderSequence || !document.getElementById('dashboard-page')?.classList.contains('active')) return;
            if (alertContainer) {
                if (alertsHtml.length === 0) {
                    alertContainer.innerHTML = '<div class="smart-alert-card success" style="text-align: center; padding: 25px 15px;"><div class="smart-alert-header" style="justify-content: center; font-size: 14px;"><i class="fa-solid fa-circle-check text-emerald" style="font-size: 20px;"></i> <span>لا توجد أي تنبيهات أو متأخرات حالياً، المعرض بحالة ممتازة!</span></div></div>';
                } else {
                    alertContainer.innerHTML = alertsHtml.join('');
                }
            }

            if (alertBadge) {
                if (activeAlertCount > 0) {
                    alertBadge.className = 'badge-status danger';
                    alertBadge.textContent = `${activeAlertCount} تنبيه نشط`;
                } else {
                    alertBadge.className = 'badge-status success';
                    alertBadge.textContent = 'المعرض بحالة ممتازة';
                }
            }

            this.renderStockChart();
            this.updateCloudStatusBadge();
        },

        renderStockChart: function() {
            const stockGroups=new Map(),availableByProduct=new Map();
            const productById=new Map((allProducts||[]).map(product=>[Number(product.id),product]));
            (allUnits||[]).forEach(unit=>{
                if(String(unit.status||'')!=='متاح')return;
                const id=Number(unit.productId),product=productById.get(id);
                availableByProduct.set(id,(availableByProduct.get(id)||0)+1);
                if(!product)return;
                const model=String(product.modelName||product.productName||product.brand||product.code||'منتج');
                const color=String(unit.color||'عام'),key=id+':'+color;
                const group=stockGroups.get(key)||{model,color,count:0};group.count++;stockGroups.set(key,group);
            });
            let totalAvailable=0,outOfStockCount=0;
            (allProducts||[]).forEach(product=>{
                const category=String(product.businessCategory||product.category||'').toLowerCase();
                const isMobile=category==='mobiles';
                const count=isMobile?(availableByProduct.get(Number(product.id))||0):Math.max(0,Math.floor(Number(product.stockQuantity)||0));
                totalAvailable+=count;
                if(count===0)outOfStockCount++;
                if(!isMobile&&count>0){
                    const model=String(product.modelName||product.productName||product.brand||product.code||'منتج');
                    stockGroups.set('quantity:'+Number(product.id),{model,color:'—',count});
                }
            });
            const groups=[...stockGroups.values()].sort((a,b)=>b.count-a.count);
            const totalEl=document.getElementById('stock-kpi-total-units'),modelsEl=document.getElementById('stock-kpi-models-count');
            const outEl=document.getElementById('stock-kpi-out-count'),badgeEl=document.getElementById('dashboard-stock-total-badge');
            if(totalEl)totalEl.textContent=totalAvailable.toLocaleString('ar-EG');
            if(modelsEl)modelsEl.textContent=groups.length.toLocaleString('ar-EG');
            if(outEl)outEl.textContent=outOfStockCount.toLocaleString('ar-EG');
            if(badgeEl)badgeEl.textContent=totalAvailable.toLocaleString('ar-EG')+' متاح بالمخزن';
            const legend=document.getElementById('dashboard-stock-legend');if(!legend)return;
            legend.replaceChildren();
            if(!groups.length){
                legend.innerHTML='<div class="stock-empty-state"><i class="fa-solid fa-box-open" aria-hidden="true"></i><p>لا توجد بضاعة متاحة في المخزن حاليًا.</p></div>';
                return;
            }
            groups.forEach(group=>{
                const row=document.createElement('div');row.className='stock-list-item';
                const name=document.createElement('strong');name.textContent=group.model;
                const detail=document.createElement('span');detail.className='text-muted';detail.textContent=group.color==='—'?'':'اللون: '+group.color;
                const qty=document.createElement('span');qty.className='badge-status success';qty.textContent='متاح: '+group.count+' قطعة';
                row.append(name,detail,qty);legend.appendChild(row);
            });
        },

        updateCloudStatusBadge: function() {
            const badge=document.getElementById('dashboard-cloud-status');
            if(window.CloudSync) window.CloudSync.updateBadge();
            else if(badge) badge.innerHTML='<span class="badge-status"><i class="fa-solid fa-hard-drive"></i> وضع محلي على هذا الجهاز</span>';
        }
    };
