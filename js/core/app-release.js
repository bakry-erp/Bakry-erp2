/* Central QistERP release identity — V9.6.2 R7.2 / HF73. */
(() => {
  'use strict';
  const RELEASE_VERSION = 'V9.6.2';
  const meta = document.querySelector('meta[name="bakry-app-version"]');
  if (meta) meta.content = RELEASE_VERSION.slice(1);
  const root = document.documentElement;
  if (root) root.dataset.releaseVersion = RELEASE_VERSION;
  document.querySelectorAll('.sidebar-build-version [data-app-release]').forEach(node => {
    node.textContent = RELEASE_VERSION;
    node.setAttribute('aria-label', `إصدار البرنامج ${RELEASE_VERSION}`);
  });
  window.BakryAppRelease = Object.freeze({
    version: RELEASE_VERSION,
    build: 'R7.2',
    hotfixRevision: 73,
    invoiceVersion: RELEASE_VERSION,
    notes: [
      'HF73: إضافة موديل الهاتف وأول جهاز من شاشة واحدة، مع حفظ موحد داخل معاملة SQLite.',
      'HF73: دعم حالة الهاتف جديد/مستعمل في الإضافة والتحرير والشراء والمخزون.',
      'HF73: البحث في المبيعات بكود المنتج والاسم وSerial وIMEI 1 وIMEI 2 وربط النتيجة بالجهاز المسجل.',
      'HF73: تحسين تنبيهات وأرصدة المخزون لكل فئات المعرض وإعادة استخدام الكاش الدافئ.',
      'HF73: إظهار أيقونة البرنامج وإتاحة تغييرها محليًا وتبسيط اسم القائمة الجانبية.'
    ]
  });
})();
