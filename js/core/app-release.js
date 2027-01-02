/* Central QistERP release identity — V9.6.3 R7.3 / HF74. */
(() => {
  'use strict';
  const RELEASE_VERSION = 'V9.6.3';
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
    build: 'R7.3',
    hotfixRevision: 74,
    invoiceVersion: RELEASE_VERSION,
    notes: [
      'HF74: تحسين رسالة تفعيل الاشتراك في شاشة الدخول وداخل البرنامج للثيمات الثلاثة.',
      'HF74: إعادة توزيع نماذج المنتجات والأجهزة بثلاثة أعمدة للحقول العادية وعمودين واسعَين للحقول الطويلة.',
      'HF74: أيقونات معرض مدمجة قابلة للاختيار من الإعدادات مع ألوان هوية متوافقة مع الثيمات.',
      'HF74: طباعة ملصقات باركود فردية وجماعية بأحجام حرارية دقيقة اعتمادًا على كود المنتج الحالي.'
    ]
  });
})();
