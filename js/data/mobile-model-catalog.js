/* Built-in local phone model starter catalog. All values remain editable on the product form. */
(() => {
  'use strict';
  const models = [
    { id:'apple-iphone-11', manufacturer:'Apple', modelName:'iPhone 11', storage:'64GB / 128GB', ram:'4GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'apple-iphone-12', manufacturer:'Apple', modelName:'iPhone 12', storage:'64GB / 128GB / 256GB', ram:'4GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'apple-iphone-13', manufacturer:'Apple', modelName:'iPhone 13', storage:'128GB / 256GB / 512GB', ram:'4GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'apple-iphone-14', manufacturer:'Apple', modelName:'iPhone 14', storage:'128GB / 256GB / 512GB', ram:'6GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'apple-iphone-15', manufacturer:'Apple', modelName:'iPhone 15', storage:'128GB / 256GB / 512GB', ram:'6GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'apple-iphone-16', manufacturer:'Apple', modelName:'iPhone 16', storage:'128GB / 256GB / 512GB', ram:'8GB', screenSize:'6.1 بوصة', os:'iOS' },
    { id:'samsung-galaxy-a15-4g', manufacturer:'Samsung', modelName:'Galaxy A15 4G', storage:'128GB / 256GB', ram:'4GB / 6GB / 8GB', screenSize:'6.5 بوصة', os:'Android' },
    { id:'samsung-galaxy-a15-5g', manufacturer:'Samsung', modelName:'Galaxy A15 5G', storage:'128GB / 256GB', ram:'4GB / 6GB / 8GB', screenSize:'6.5 بوصة', os:'Android' },
    { id:'samsung-galaxy-a25-5g', manufacturer:'Samsung', modelName:'Galaxy A25 5G', storage:'128GB / 256GB', ram:'6GB / 8GB', screenSize:'6.5 بوصة', os:'Android' },
    { id:'samsung-galaxy-a35-5g', manufacturer:'Samsung', modelName:'Galaxy A35 5G', storage:'128GB / 256GB', ram:'6GB / 8GB', screenSize:'6.6 بوصة', os:'Android' },
    { id:'samsung-galaxy-a55-5g', manufacturer:'Samsung', modelName:'Galaxy A55 5G', storage:'128GB / 256GB', ram:'8GB / 12GB', screenSize:'6.6 بوصة', os:'Android' },
    { id:'samsung-galaxy-s23-fe', manufacturer:'Samsung', modelName:'Galaxy S23 FE', storage:'128GB / 256GB', ram:'8GB', screenSize:'6.4 بوصة', os:'Android' },
    { id:'samsung-galaxy-s24', manufacturer:'Samsung', modelName:'Galaxy S24', storage:'128GB / 256GB', ram:'8GB', screenSize:'6.2 بوصة', os:'Android' },
    { id:'samsung-galaxy-s24-ultra', manufacturer:'Samsung', modelName:'Galaxy S24 Ultra', storage:'256GB / 512GB / 1TB', ram:'12GB', screenSize:'6.8 بوصة', os:'Android' },
    { id:'samsung-galaxy-s25', manufacturer:'Samsung', modelName:'Galaxy S25', storage:'128GB / 256GB / 512GB', ram:'12GB', screenSize:'6.2 بوصة', os:'Android' },
    { id:'xiaomi-redmi-note-13', manufacturer:'Xiaomi', modelName:'Redmi Note 13', storage:'128GB / 256GB', ram:'6GB / 8GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'xiaomi-redmi-note-13-pro', manufacturer:'Xiaomi', modelName:'Redmi Note 13 Pro', storage:'256GB / 512GB', ram:'8GB / 12GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'xiaomi-redmi-note-14', manufacturer:'Xiaomi', modelName:'Redmi Note 14', storage:'128GB / 256GB', ram:'6GB / 8GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'xiaomi-redmi-note-14-pro', manufacturer:'Xiaomi', modelName:'Redmi Note 14 Pro', storage:'256GB / 512GB', ram:'8GB / 12GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'xiaomi-poco-x6-pro', manufacturer:'POCO', modelName:'POCO X6 Pro', storage:'256GB / 512GB', ram:'8GB / 12GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'oppo-reno-11f', manufacturer:'OPPO', modelName:'Reno 11F 5G', storage:'256GB', ram:'8GB', screenSize:'6.7 بوصة', os:'Android' },
    { id:'oppo-reno-12f', manufacturer:'OPPO', modelName:'Reno 12F 5G', storage:'256GB', ram:'8GB / 12GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'oppo-reno-13f', manufacturer:'OPPO', modelName:'Reno 13F 5G', storage:'256GB / 512GB', ram:'8GB / 12GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'realme-c55', manufacturer:'realme', modelName:'C55', storage:'128GB / 256GB', ram:'6GB / 8GB', screenSize:'6.72 بوصة', os:'Android' },
    { id:'realme-12-plus', manufacturer:'realme', modelName:'12+ 5G', storage:'256GB', ram:'8GB', screenSize:'6.67 بوصة', os:'Android' },
    { id:'vivo-y28', manufacturer:'vivo', modelName:'Y28', storage:'128GB / 256GB', ram:'8GB', screenSize:'6.68 بوصة', os:'Android' }
  ].map(item => Object.freeze({ ...item }));

  const api = Object.freeze({
    version: '1.0.0',
    list: () => models.slice(),
    find: id => models.find(item => item.id === String(id || '')) || null,
    match: (manufacturer, modelName) => models.find(item =>
      item.manufacturer.toLowerCase() === String(manufacturer || '').trim().toLowerCase() &&
      item.modelName.toLowerCase() === String(modelName || '').trim().toLowerCase()
    ) || null,
    applyToForm(id, root = document) {
      const item = models.find(row => row.id === String(id || ''));
      if (!item) return false;
      const fields = {
        'prod-manufacturer': item.manufacturer,
        'prod-model-name': item.modelName,
        'prod-storage': item.storage,
        'prod-ram': item.ram,
        'prod-screen-size': item.screenSize,
        'prod-os': item.os,
        'prod-brand': item.modelName
      };
      for (const [fieldId, value] of Object.entries(fields)) {
        const input = root.getElementById(fieldId) || root.querySelector('#' + fieldId);
        if (input) input.value = value;
      }
      return true;
    }
  });
  window.BakryMobileModelCatalog = api;
})();
