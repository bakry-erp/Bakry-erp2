/* QistERP built-in showroom icon catalogue. Uses bundled Font Awesome only. */
(() => {
  'use strict';
  const ICONS = [
    ['store','المعرض'],['shop','المتجر'],['building','المبنى'],['warehouse','المخزن'],
    ['mobile-screen-button','الهواتف'],['headphones','السماعات'],['laptop','الأجهزة'],
    ['cart-shopping','التسوق'],['bag-shopping','حقيبة'],['box','الصناديق'],
    ['boxes-stacked','المخزون'],['tags','المنتجات'],['gem','المنتجات المميزة'],
    ['crown','التاج'],['star','النجمة'],['gift','الهدايا'],['house','المنزل'],
    ['bolt','الكهرباء'],['plug','التوصيلات'],['screwdriver-wrench','الصيانة'],
    ['cash-register','الكاشير'],['wallet','المحاسبة'],['truck-fast','التوريد'],
    ['desktop','الكمبيوتر'],['tablet-screen-button','الأجهزة اللوحية'],
    ['camera','الكاميرا'],['watch','الساعات'],['shield-halved','الحماية'],
    ['briefcase','الأعمال'],['basket-shopping','السلة'],['receipt','الفواتير']
  ];
  const allowed = new Set(ICONS.map(item => item[0]));
  const normalize = value => {
    const key = String(value || '').trim().replace(/^fa-/, '');
    return allowed.has(key) ? key : 'store';
  };
  const getSelected = () => {
    try { return normalize(BRANDING.programIcon); } catch (_) { return 'store'; }
  };
  const setIcon = (node, key) => {
    if (!node) return;
    node.className = 'fa-solid fa-' + normalize(key) + ' qisterp-brand-icon';
    node.setAttribute('aria-hidden', 'true');
  };
  const apply = () => {
    const key = getSelected();
    document.querySelectorAll('[data-showroom-icon]').forEach(node => setIcon(node, key));
    const preview = document.getElementById('set-program-icon-preview');
    setIcon(preview, key);
    const trigger = document.getElementById('set-program-icon-trigger');
    if (trigger) {
      const label = trigger.querySelector('[data-program-icon-label]');
      if (label) label.textContent = ICONS.find(item => item[0] === key)?.[1] || 'أيقونة المعرض';
      trigger.setAttribute('aria-label', 'الأيقونة المختارة: ' + (label?.textContent || 'أيقونة المعرض') + '. اضغط لتغييرها');
    }
    const host = document.getElementById('set-program-icon-library');
    if (host) host.querySelectorAll('[data-brand-icon]').forEach(button => {
      const selected = button.dataset.brandIcon === key;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  };
  const renderPicker = () => {
    const host = document.getElementById('set-program-icon-library');
    if (!host || host.dataset.rendered === '1') { apply(); return; }
    host.replaceChildren();
    ICONS.forEach(([key, label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qisterp-icon-choice';
      button.dataset.brandIcon = key;
      button.setAttribute('aria-label', label);
      button.title = label;
      const icon = document.createElement('i');
      icon.className = 'fa-solid fa-' + key;
      icon.setAttribute('aria-hidden', 'true');
      const caption = document.createElement('span');
      caption.textContent = label;
      button.append(icon, caption);
      button.addEventListener('click', () => select(key));
      host.appendChild(button);
    });
    host.dataset.rendered = '1';
    apply();
  };
  const select = value => {
    const key = normalize(value);
    try { BRANDING.programIcon = key; } catch (_) {}
    apply();
    const host = document.getElementById('set-program-icon-library');
    const trigger = document.getElementById('set-program-icon-trigger');
    if (host) host.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    return key;
  };
  const togglePicker = () => {
    const host = document.getElementById('set-program-icon-library');
    const trigger = document.getElementById('set-program-icon-trigger');
    if (!host) return false;
    const open = host.hidden;
    host.hidden = !open;
    trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) renderPicker();
    return open;
  };
  window.BakryBrandIcons = Object.freeze({ options: ICONS, normalize, selectedName: getSelected, apply, renderPicker, select, togglePicker });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
  else apply();
})();