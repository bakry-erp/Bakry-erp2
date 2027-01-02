/* Central QistERP release identity — V9.6.4 R7.4 / HF75. */
(() => {
  'use strict';
  const RELEASE_VERSION = 'V9.6.4';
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
    build: 'R7.4',
    hotfixRevision: 75,
    invoiceVersion: RELEASE_VERSION,
    notes: [
      'HF75: إزالة الجملة التوضيحية غير الضرورية من إعدادات أيقونة المعرض مع الإبقاء على وظائف الهوية.',
      'HF75: توحيد محاذاة خانات إضافة وتعديل المنتجات عبر جميع فئات المخزون وتوسيع النافذة لاستغلال المساحة.',
      'HF75: ربط قوائم الشركة والماركة والموديل بمكتبة المنتجات المحلية والسجلات الموجودة بالمخزون.',
      'HF75: إضافة المنتجات الجديدة من صفحة المشتريات وربطها بالمخزون والوحدات وبنود الفاتورة داخل معاملة SQLite واحدة.',
      'HF75: إعادة تنظيم نافذة طباعة الملصقات بخلفية معتمة ومساحة أوضح للمعاينة وقائمة المنتجات.'
    ]
  });
})();
