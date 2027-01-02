/* Central QistERP release identity — V9.6.5 R7.5 / HF76. */
(() => {
  'use strict';
  const RELEASE_VERSION = 'V9.6.5';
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
    build: 'R7.5',
    hotfixRevision: 76,
    invoiceVersion: RELEASE_VERSION,
    notes: [
      'HF76: توحيد جميع عناوين وتنبيهات المنتج الظاهرة للمستخدم إلى Qist ERP.',
      'HF76: ضبط حقول IMEI في المشتريات والمخزون لقبول 15 رقمًا بالضبط، مع استمرار التحقق من صحة الرقم.',
      'HF76: إصلاح تحديث قائمة الفروع في نموذج إضافة منتج جديد مع الحفاظ على الفرع المختار.'
    ]
  });
})();
