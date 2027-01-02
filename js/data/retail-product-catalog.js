/* Offline retail product presets. Specifications are optional, editable, and may be extended locally. */
(() => {
  'use strict';
  const phones = (window.BakryMobileModelCatalog?.list?.() || []).map(item => ({
    ...item, category:'mobiles', id:'mobile:' + item.id, specifications:{}
  }));
  const curatedPhones = [
    {id:'mobile:oppo-reno16-5g',category:'mobiles',manufacturer:'OPPO',modelName:'Reno16 5G',storage:'256GB',ram:'12GB',screenSize:'6.32 بوصة',os:'Android / ColorOS 16',specifications:{processor:'Qualcomm Snapdragon 7 Gen 4',gpu:'Adreno 722',displayType:'Crystal Guard+ AMOLED',resolution:'2640 × 1216 FHD+',refreshRate:'120Hz',battery:'6700mAh (typical)',charging:'80W SUPERVOOC',rearCamera:'50MP رئيسية + 50MP تقريب + 50MP واسعة',frontCamera:'50MP',waterResistance:'IP66 / IP68 / IP69 / IP69K'}},
    {id:'mobile:realme-16-pro-5g',category:'mobiles',manufacturer:'realme',modelName:'16 Pro 5G',storage:'256GB / 512GB',ram:'8GB / 12GB',screenSize:'6.78 بوصة',os:'Android',specifications:{processor:'MediaTek Dimensity 7300-Max',gpu:'Arm Mali-G615',displayType:'AMOLED',resolution:'1272 × 2772 FHD+',refreshRate:'144Hz',battery:'7000mAh',charging:'80W',rearCamera:'200MP رئيسية + 8MP واسعة',frontCamera:'50MP'}},
    {id:'mobile:redmi-note-15-pro-5g',category:'mobiles',manufacturer:'Xiaomi',modelName:'Redmi Note 15 Pro 5G',storage:'256GB / 512GB',ram:'8GB / 12GB',screenSize:'6.83 بوصة',os:'Android / HyperOS',specifications:{processor:'MediaTek Dimensity 7400-Ultra',gpu:'Mali-G615',displayType:'AMOLED',resolution:'2772 × 1280 (1.5K)',refreshRate:'120Hz',rearCamera:'200MP رئيسية + 8MP واسعة'}},
    {id:'mobile:redmi-note-15-pro-4g',category:'mobiles',manufacturer:'Xiaomi',modelName:'Redmi Note 15 Pro 4G',storage:'256GB / 512GB',ram:'8GB / 12GB',screenSize:'6.77 بوصة',os:'Android / HyperOS',specifications:{processor:'MediaTek Helio G200-Ultra',gpu:'Mali-G57 MC2',displayType:'AMOLED',resolution:'2392 × 1080',refreshRate:'120Hz',rearCamera:'200MP رئيسية + 8MP واسعة',frontCamera:'32MP'}},
    {id:'mobile:infinix-note-60',category:'mobiles',manufacturer:'Infinix',modelName:'NOTE 60',storage:'128GB / 256GB',ram:'8GB',screenSize:'6.78 بوصة',os:'Android 16 / XOS 16',specifications:{processor:'MediaTek Dimensity 7400 5G',gpu:'Mali-G615',displayType:'AMOLED',resolution:'1208 × 2644 (1.5K)',refreshRate:'144Hz',battery:'6500mAh',charging:'45W سلكي + 30W لاسلكي',rearCamera:'50MP OIS + 8MP واسعة',frontCamera:'13MP',bluetooth:'5.4',waterResistance:'IP64'}},
    {id:'mobile:honor-600',category:'mobiles',manufacturer:'HONOR',modelName:'HONOR 600',storage:'256GB',ram:'8GB / 12GB',screenSize:'—',os:'Android 16 / MagicOS 10',specifications:{processor:'Qualcomm Snapdragon 7 Gen 4',gpu:'Adreno 722',displayType:'AMOLED',resolution:'2728 × 1264'}}
  ];
  const accessory = [
    ['Apple','USB-C 20W Power Adapter','شاحن','power','20W'],
    ['Samsung','25W USB-C Power Adapter','شاحن','power','25W'],
    ['Samsung','45W USB-C Power Adapter','شاحن','power','45W'],
    ['Apple','USB-C to USB-C Cable 1m','كابل','length','1 متر'],
    ['Apple','USB-C to Lightning Cable 1m','كابل','length','1 متر'],
    ['Universal','USB-C Cable','كابل','compatibility','USB-C'],
    ['Universal','Tempered Glass Screen Protector','حماية شاشة','compatibility','حسب موديل الهاتف'],
    ['Universal','Phone Case','جراب','compatibility','حسب موديل الهاتف'],
    ['Universal','Power Bank 10000mAh','باور بانك','capacity','10000mAh'],
    ['Universal','Power Bank 20000mAh','باور بانك','capacity','20000mAh'],
    ['Universal','Wireless Charger 15W','شاحن لاسلكي','power','15W']
  ].map((row,i)=>({id:'accessory:'+i,category:'accessories',manufacturer:row[0],modelName:row[1],specifications:{accessoryType:row[2],[row[3]]:row[4]}}));
  const airpods = [
    {id:'airpods:apple-airpods-4',category:'airpods',manufacturer:'Apple',modelName:'AirPods 4',specifications:{connection:'Bluetooth 5.3',compatibility:'أجهزة Apple وBluetooth',microphone:'ميكروفونات مزدوجة بتكوين beamforming',chargingCase:'علبة USB-C'}},
    {id:'airpods:apple-airpods-4-anc',category:'airpods',manufacturer:'Apple',modelName:'AirPods 4 with ANC',specifications:{connection:'Bluetooth 5.3',noiseCancellation:'Active Noise Cancellation',compatibility:'أجهزة Apple وBluetooth',chargingCase:'علبة USB-C لاسلكية'}},
    {id:'airpods:apple-airpods-pro-3',category:'airpods',manufacturer:'Apple',modelName:'AirPods Pro 3',specifications:{connection:'Bluetooth',noiseCancellation:'Active Noise Cancellation',compatibility:'أجهزة Apple وBluetooth'}},
    {id:'airpods:samsung-galaxy-buds3-pro',category:'airpods',manufacturer:'Samsung',modelName:'Galaxy Buds3 Pro',specifications:{connection:'Bluetooth',noiseCancellation:'ANC',compatibility:'Android / Samsung Galaxy'}},
    {id:'airpods:samsung-galaxy-buds-core',category:'airpods',manufacturer:'Samsung',modelName:'Galaxy Buds Core',specifications:{connection:'Bluetooth 5.4',noiseCancellation:'Active Noise Cancellation',waterResistance:'IP54',batteryLife:'حتى 20 ساعة مع ANC / 35 ساعة بدون ANC'}},
    {id:'airpods:xiaomi-redmi-buds-6-pro',category:'airpods',manufacturer:'Xiaomi',modelName:'Redmi Buds 6 Pro',specifications:{connection:'Bluetooth',noiseCancellation:'ANC',compatibility:'Android / iOS'}}
  ];
  const appliances = [
    ['Samsung','ثلاجة بابين','ثلاجات'],['Samsung','غسالة تحميل أمامي','غسالات'],['Samsung','شاشة Smart TV','شاشات'],
    ['LG','ثلاجة No Frost','ثلاجات'],['LG','غسالة تحميل أمامي','غسالات'],['LG','شاشة Smart TV','شاشات'],
    ['Toshiba','ثلاجة No Frost','ثلاجات'],['Toshiba','غسالة فوق أوتوماتيك','غسالات'],
    ['Sharp','ثلاجة No Frost','ثلاجات'],['Sharp','شاشة Smart TV','شاشات'],
    ['Fresh','ثلاجة','ثلاجات'],['Fresh','غسالة','غسالات'],['Fresh','مروحة','مراوح'],['Fresh','تكييف','تكييفات'],
    ['Unionaire','تكييف','تكييفات'],['Beko','غسالة','غسالات'],['Mienta','خلاط كهربائي','أجهزة مطبخ'],['Mienta','كبة كهربائية','أجهزة مطبخ'],
    ['Kenwood','عجان كهربائي','أجهزة مطبخ'],['Braun','خلاط يدوي','أجهزة مطبخ']
  ].map((row,i)=>({id:'homeware:'+i,category:'homeware',manufacturer:row[0],modelName:row[1],specifications:{applianceType:row[2]}}));
  const all = Object.freeze([...phones,...curatedPhones,...accessory,...airpods,...appliances].map(item=>Object.freeze({...item,specifications:Object.freeze({...item.specifications})})));
  const labels = Object.freeze({
    processor:'المعالج',gpu:'معالج الرسوميات',displayType:'نوع الشاشة',resolution:'دقة الشاشة',refreshRate:'معدل التحديث',battery:'سعة البطارية',
    charging:'قدرة الشحن',rearCamera:'الكاميرا الخلفية',frontCamera:'الكاميرا الأمامية',network:'الشبكات',bluetooth:'Bluetooth',wifi:'Wi-Fi',
    dimensions:'الأبعاد',weight:'الوزن',waterResistance:'مقاومة الماء والغبار',sim:'شرائح الاتصال',nfc:'NFC',applianceType:'نوع الجهاز',
    capacity:'السعة',power:'القدرة الكهربائية',voltage:'الجهد الكهربائي',energyRating:'كفاءة الطاقة',features:'المميزات',warranty:'الضمان',
    accessoryType:'نوع الإكسسوار',compatibility:'التوافق',output:'مخرج الشحن',material:'الخامة',length:'الطول',connection:'الاتصال',
    batteryLife:'عمر البطارية',chargingCase:'علبة الشحن',noiseCancellation:'عزل الضوضاء',microphone:'الميكروفون',audioCodecs:'ترميزات الصوت'
  });
  const api = Object.freeze({
    version:'1.0.0',
    specLabels:labels,
    list(category){return all.filter(item=>!category||item.category===String(category));},
    manufacturers(category){return [...new Set(all.filter(item=>!category||item.category===String(category)).map(item=>item.manufacturer))].sort((a,b)=>a.localeCompare(b));},
    listByManufacturer(category,manufacturer){return all.filter(item=>item.category===String(category)&&item.manufacturer===String(manufacturer));},
    find(id){return all.find(item=>item.id===String(id||''))||null;},
    match(category,manufacturer,modelName){return all.find(item=>item.category===String(category)&&item.manufacturer===String(manufacturer||'')&&item.modelName.toLowerCase()===String(modelName||'').trim().toLowerCase())||null;},
    applyToForm(id,root=document){
      const item=this.find(id);if(!item)return false;
      const values={'prod-manufacturer':item.manufacturer,'prod-model-name':item.modelName,'prod-brand':item.modelName};
      if(item.storage)values['prod-storage']=item.storage;
      if(item.ram)values['prod-ram']=item.ram;
      if(item.screenSize)values['prod-screen-size']=item.screenSize;
      if(item.os)values['prod-os']=item.os;
      for(const [key,value] of Object.entries(item.specifications||{}))values['prod-spec-'+key]=value;
      for(const [fieldId,value] of Object.entries(values)){
        const input=root.getElementById?.(fieldId)||root.querySelector?.('#'+fieldId);
        if(input)input.value=String(value??'');
      }
      return true;
    }
  });
  window.BakryRetailProductCatalog=api;
})();
