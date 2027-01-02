/* Central release identity — V9.6.0 R7.0 / HF71 (offline retail ERP). */
(() => {
  'use strict';
  const RELEASE_VERSION = 'V9.6.0';
  const meta = document.querySelector('meta[name="bakry-app-version"]');
  if (meta) meta.content = RELEASE_VERSION.slice(1);
  const root = document.documentElement;
  if (root) root.dataset.releaseVersion = RELEASE_VERSION;
  document.querySelectorAll('.sidebar-build-version [data-app-release]').forEach(node => {
    node.textContent = RELEASE_VERSION;
    node.setAttribute('aria-label', `إصدار البرنامج ${RELEASE_VERSION}`);
  });
  window.BakryAppRelease = Object.freeze({ version: RELEASE_VERSION, build: 'R7.0', hotfixRevision: 71, invoiceVersion: RELEASE_VERSION, notes: ['HF71: تحويل Bakry ERP 2 إلى نظام تجارة محلي متخصص في الهواتف والإكسسوارات والأجهزة المنزلية والكهربائية والسماعات، مع مكتبة منتجات ومواصفات اختيارية تعمل دون إنترنت، وربط المخزون بالبيع النقدي والتقسيط. إزالة واجهات الكاشير والمرور والصادر ونماذج المركبات، وتنظيف الفواتير والتقارير والتصدير والطباعة. الحفاظ على هوية قاعدة SQLite الحالية والسجلات المالية التاريخية.']
  });
})();
