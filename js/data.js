/* ============================================================
   SAAN · Configuración, datos por defecto y utilidades
   ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'saan_config_v2';
  const SAVED_KEY = 'saan_config_saved';
  const CART_KEY = 'saan_cart';
  const FAV_KEY = 'saan_favorites';
  const CACHE_KEY = 'saan_store_cache_v1';
  const LIVE_CHANNEL = 'saan_live';

  // Claves de la versión anterior: se leen una sola vez para migrar
  // la configuración del usuario y después se eliminan.
  const LEGACY_KEYS = {
    config: 'elisir_config_v2',
    saved: 'elisir_config_saved',
    cart: 'elisir_cart',
    favorites: 'elisir_favorites'
  };

  const DEFAULT_DATA = {
    version: 2,
    branding: {
      storeName: 'SAAN',
      logo: 'assets/img/logo-wordmark.png',
      announcement: 'PERFUMERÍA 100% ORIGINAL',
      heroKicker: 'PERFUMERÍA 100% ORIGINAL',
      heroTitle: 'El lujo invisible que deja huella.',
      heroSubtitle: 'Fragancias árabes y de diseñador',
      primaryColor: '#D1BE94',
      heroImage: '',
      heroImageMobile: '',
      backgroundColor: '#F4EFE6',
      cardColor: '#FFFDF8',
      textColor: '#1E1A14',
      accentColor: '#8A5A2B',
      fontStyle: 'modern',
      cornerStyle: 'pill',
      offerTitle: '10% de descuento en tu primera compra',
      offerText: 'Usa el código SAAN10 al pedir por WhatsApp. Válido en toda la tienda.',
      footerText: 'Perfumes 100% originales con envío gratis a toda Venezuela.'
    },
    sections: {
      announcement: true,
      search: true,
      categories: true,
      scentAI: true,
      offerBanner: false,
      bestsellers: true,
      selections: true,
      notes: true,
      testimonials: true,
      whatsappFloat: true,
      buyButtons: true,
      favorites: true
    },
    inventoryMovements: [],
    reviews: [],
    categoryImages: {},
    whatsappPromptVersion: 2,
    factoryCleanVersion: 4,
    blackFridayEnabled: false,
    blackFridayBannerText: 'BLACK FRIDAY — Descuentos especiales por tiempo limitado',
    whatsapp: {
      phone: '584243080639',
      message: 'Hola {tienda} 👋 Quiero pedir:\n\n• {producto}\nCantidad: {cantidad}\nPrecio: {precio}\n\n¿Está disponible?',
      buttonLabel: 'Pedir por WhatsApp'
    },
    contact: {
      email: 'contacto@saanperfumeria.com',
      instagram: '@saan.perfumeria'
    },
    products: [],
    catalogResetVersion: 4
  };

  const CATEGORIES = [
    { id: 'Diseñador Caballero', kicker: 'DISEÑADOR', label: 'Caballero', image: '', pos: '70% center' },
    { id: 'Diseñador Dama', kicker: 'DISEÑADOR', label: 'Dama', image: '', pos: '80% center' },
    { id: 'Árabes Dama', kicker: 'ÁRABES', label: 'Mujer', image: '', pos: '60% center' },
    { id: 'Árabes Caballero', kicker: 'ÁRABES', label: 'Hombre', image: '', pos: '60% center' },
    { id: 'Unisex', kicker: 'PARA TODOS', label: 'Unisex', image: '', pos: '60% center' },
    { id: 'Sets', kicker: 'SETS DE REGALO', label: 'Bundles', image: '', pos: '60% center' }
  ];

  const ICONS = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v10a2 2 0 0 0 2 2h1"/><path d="M14 9h4l4 4v3a2 2 0 0 1-2 2h-1"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M10 18h5"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect width="18" height="18" x="3" y="3" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="3"/><circle cx="9" cy="9" r="1.7"/><path d="m21 15-4.35-4.35a1.5 1.5 0 0 0-2.12 0L5 20"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m21 8-9-5-9 5 9 5 9-5Z"/><path d="m3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".6" fill="currentColor"/></svg>'
  };

  /* ---------- Utilidades ---------- */
  function clone(obj) {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(obj); } catch (e) { /* fallback */ }
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function deepMerge(base, extra) {
    if (!isPlainObject(extra)) return clone(base);
    const out = clone(base);
    Object.keys(extra).forEach(function (key) {
      const val = extra[key];
      if (Array.isArray(val)) out[key] = clone(val);
      else if (isPlainObject(val) && isPlainObject(out[key])) out[key] = deepMerge(out[key], val);
      else if (val !== undefined) out[key] = val;
    });
    return out;
  }

  function rebrandString(value) {
    return String(value)
      .replace(/ELISIR10/g, 'SAAN10')
      .replace(/elisiroficial/gi, 'saanperfumeria')
      .replace(/elisir\.oficial/gi, 'saan.perfumeria')
      .replace(/ELISIR/g, 'SAAN')
      .replace(/Elisir/g, 'Saan')
      .replace(/elisir/g, 'saan');
  }

  function rebrandConfig(value, key) {
    if (typeof value === 'string') return rebrandString(value);
    if (Array.isArray(value)) return value.map(function (item) { return rebrandConfig(item); });
    if (isPlainObject(value)) {
      const out = {};
      Object.keys(value).forEach(function (k) {
        out[k] = rebrandConfig(value[k], k);
      });
      return out;
    }
    return value;
  }

  function migrateStorage() {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        const legacy = localStorage.getItem(LEGACY_KEYS.config);
        if (legacy) {
          const parsed = JSON.parse(legacy);
          const rebranded = deepMerge(DEFAULT_DATA, rebrandConfig(parsed));
          rebranded.products = [];
          rebranded.inventoryMovements = [];
          rebranded.sections.offerBanner = false;
          rebranded.catalogResetVersion = 4;
          rebranded.factoryCleanVersion = 4;
          rebranded.whatsappPromptVersion = 2;
          if (String(rebranded.whatsapp.phone || '') === '584145062590') rebranded.whatsapp.phone = '58';
          localStorage.setItem(STORAGE_KEY, JSON.stringify(rebranded));
        }
      }
      if (!localStorage.getItem(SAVED_KEY) && localStorage.getItem(LEGACY_KEYS.saved)) {
        localStorage.setItem(SAVED_KEY, localStorage.getItem(LEGACY_KEYS.saved));
      }
      if (!localStorage.getItem(CART_KEY) && localStorage.getItem(LEGACY_KEYS.cart)) {
        localStorage.setItem(CART_KEY, localStorage.getItem(LEGACY_KEYS.cart));
      }
      if (!localStorage.getItem(FAV_KEY) && localStorage.getItem(LEGACY_KEYS.favorites)) {
        localStorage.setItem(FAV_KEY, localStorage.getItem(LEGACY_KEYS.favorites));
      }
      // Limpieza de claves antiguas una vez migradas.
      localStorage.removeItem(LEGACY_KEYS.config);
      localStorage.removeItem(LEGACY_KEYS.saved);
      localStorage.removeItem(LEGACY_KEYS.cart);
      localStorage.removeItem(LEGACY_KEYS.favorites);
    } catch (err) {
      /* Si el almacenamiento no está disponible, seguimos con los valores por defecto. */
    }
  }

  migrateStorage();

  function inferTaxonomy(product) {
    let fragranceType = product.fragranceType;
    let gender = product.gender;
    let offerType = product.offerType;
    const category = String(product.category || '');

    if (!offerType) offerType = category === 'Sets' ? 'set' : 'individual';
    if (!fragranceType) fragranceType = category.indexOf('Diseñador') === 0 ? 'Diseñador' : 'Árabes';
    if (!gender) {
      if (category === 'Unisex' || category === 'Sets') gender = 'Unisex';
      else if (category.indexOf('Caballero') !== -1) gender = 'Caballero';
      else gender = 'Dama';
    }
    if (offerType === 'set') gender = 'Unisex';
    return {
      fragranceType: fragranceType === 'Diseñador' ? 'Diseñador' : 'Árabes',
      gender: gender === 'Caballero' ? 'Caballero' : (gender === 'Unisex' ? 'Unisex' : 'Dama'),
      offerType: offerType === 'set' ? 'set' : 'individual'
    };
  }

  function categoryFromTaxonomy(product) {
    const tax = inferTaxonomy(product);
    if (tax.offerType === 'set') return 'Sets';
    if (tax.gender === 'Unisex') return 'Unisex';
    return tax.fragranceType + ' ' + tax.gender;
  }

  function normalizeProducts(products) {
    (products || []).forEach(function (p) {
      let qty = Number(p.stockQty);
      if (p.stockQty === null || p.stockQty === undefined || p.stockQty === '' || !isFinite(qty) || qty < 0) {
        qty = p.stock === false ? 0 : 10;
      }
      qty = Math.max(0, Math.round(qty));
      p.stockQty = qty;
      p.stock = qty > 0;
      p.enabled = p.enabled !== false;
      const tax = inferTaxonomy(p);
      p.fragranceType = tax.fragranceType;
      p.gender = tax.gender;
      p.offerType = tax.offerType;
      p.category = categoryFromTaxonomy(p);

      // Precio actual y precio de referencia "Antes" (compareAtPrice). Regla estricta:
      // vacío, no numérico o <= price → null (nunca inventar valores por defecto).
      const priceNum = Number(p.price);
      p.price = (isFinite(priceNum) && priceNum >= 0) ? roundToTwoDecimals(priceNum) : 0;
      let compare = p.compareAtPrice;
      if (compare === undefined || compare === null || compare === '') compare = p.oldPrice;
      const compareNum = Number(compare);
      p.compareAtPrice = (isFinite(compareNum) && compareNum > p.price)
        ? roundToTwoDecimals(compareNum)
        : null;
      // Campo heredado retirado para no dejar valores fantasma.
      if (Object.prototype.hasOwnProperty.call(p, 'oldPrice')) delete p.oldPrice;
      // Etiqueta promocional opcional: vacío → null.
      const promo = p.promoLabel;
      p.promoLabel = (promo !== undefined && promo !== null && String(promo).trim() !== '')
        ? String(promo).trim().slice(0, 40)
        : null;
    });
    return products;
  }

  function availableQty(product) {
    if (!product) return 0;
    const n = Number(product.stockQty);
    return isFinite(n) && n > 0 ? Math.round(n) : 0;
  }

  function isAvailable(product) {
    return availableQty(product) > 0;
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      const needsCatalogReset = !Object.prototype.hasOwnProperty.call(parsed, 'catalogResetVersion') ||
        Number(parsed.catalogResetVersion) < 4;
      const needsPhoneReset = !Object.prototype.hasOwnProperty.call(parsed, 'whatsappPromptVersion');
      const needsFactoryClean = !Object.prototype.hasOwnProperty.call(parsed, 'factoryCleanVersion');
      const merged = deepMerge(DEFAULT_DATA, parsed);
      let changed = false;
      if (!Array.isArray(merged.inventoryMovements)) merged.inventoryMovements = [];
      if (!Array.isArray(merged.reviews)) merged.reviews = [];
      merged.reviews = merged.reviews.filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
        if (r.status !== 'approved') r.status = 'pending';
        return r;
      });
      // Perfumes y reseñas se cargan siempre desde Firestore (que ya cuenta con
      // caché nativa); no se leen del localStorage para evitar datos
      // desactualizados. El historial de inventario sí se conserva local.
      merged.products = [];
      merged.reviews = [];
      if (!merged.categoryImages || typeof merged.categoryImages !== 'object') merged.categoryImages = {};
      if (needsCatalogReset) {
        merged.products = [];
        merged.inventoryMovements = [];
        merged.sections.offerBanner = false;
        merged.catalogResetVersion = 4;
        changed = true;
      }
      if (needsPhoneReset) {
        if (String(merged.whatsapp.phone || '') === '584145062590') merged.whatsapp.phone = '58';
        merged.whatsappPromptVersion = 2;
        changed = true;
      }
      if (needsFactoryClean) {
        merged.sections.offerBanner = false;
        merged.factoryCleanVersion = 4;
        changed = true;
      }
      if (merged.branding.heroImage === 'assets/img/hero.webp' || merged.branding.heroImage === 'assets/img/hero-mobile.webp') {
        merged.branding.heroImage = '';
        changed = true;
      }
      if (merged.branding.heroImageMobile === 'assets/img/hero-mobile.webp' || merged.branding.heroImageMobile === 'assets/img/hero.webp') {
        merged.branding.heroImageMobile = '';
        changed = true;
      }
      if (changed) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch (e) { /* noop */ }
      }
      return merged;
    } catch (err) {
      console.warn('No se pudo leer la configuración guardada:', err);
      return clone(DEFAULT_DATA);
    }
  }

  function saveConfig(cfg) {
    // Los catálogos dinámicos (perfumes y reseñas) se persisten únicamente en
    // Firestore (que ya cuenta con caché nativa). No se guardan en localStorage
    // para evitar desincronizaciones. El historial de inventario sí es local.
    const data = Object.assign({}, cfg);
    delete data.products;
    delete data.reviews;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(SAVED_KEY, new Date().toISOString());
  }

  function savedAt() {
    const raw = localStorage.getItem(SAVED_KEY);
    return raw ? new Date(raw) : null;
  }

  /* ---------- Caché local de la tienda pública ---------- */
  const THEME_VARS = [
    '--brand', '--on-brand', '--brand-light', '--paper', '--card-bg', '--ink',
    '--ink-soft', '--muted', '--muted-2', '--line', '--line-strong', '--surface',
    '--surface-2', '--product-media', '--accent', '--on-accent', '--scent-bg',
    '--scent-ink', '--scent-accent', '--font-display', '--font-body', '--radius',
    '--radius-sm', '--radius-lg', '--btn-radius'
  ];

  function captureTheme() {
    const root = document.documentElement;
    const theme = {};
    THEME_VARS.forEach(function (key) {
      const value = root.style.getPropertyValue(key);
      if (value) theme[key] = value;
    });
    theme.__colorScheme = root.style.colorScheme || '';
    return theme;
  }

  function readStoreCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function writeStoreCache(remote) {
    try {
      const data = {
        v: 1,
        config: remote.config || {},
        theme: captureTheme(),
        savedAt: new Date().toISOString()
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) {
      /* Sin espacio o almacenamiento no disponible: la tienda sigue funcionando en vivo. */
    }
  }

  function applyCachedTheme(theme) {
    if (!theme || typeof theme !== 'object') return;
    const root = document.documentElement;
    Object.keys(theme).forEach(function (key) {
      if (key === '__colorScheme') {
        if (theme[key]) root.style.colorScheme = theme[key];
        return;
      }
      if (key.indexOf('--') === 0) root.style.setProperty(key, theme[key]);
    });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function roundToTwoDecimals(value) {
    const num = Number(value);
    if (!isFinite(num)) return NaN;
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  function formatPrice(value) {
    const num = Number(value) || 0;
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* Información de descuento: precio "Antes" y porcentaje real calculado.
     Devuelve nulls cuando no hay descuento válido (compareAtPrice <= price). */
  function promoInfo(product) {
    if (!product) return { compareAt: null, percent: null };
    const priceNum = Number(product.price);
    const compareNum = Number(product.compareAtPrice);
    if (!isFinite(priceNum) || !isFinite(compareNum) || compareNum <= 0 || compareNum <= priceNum) {
      return { compareAt: null, percent: null };
    }
    const percent = Math.round(((compareNum - priceNum) / compareNum) * 100);
    return { compareAt: compareNum, percent: percent };
  }

  function hexToRgb(hex) {
    let h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) h = '0A0A0A';
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function luminance(hex) {
    const rgb = hexToRgb(hex);
    const arr = [rgb.r, rgb.g, rgb.b].map(function (v) {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * arr[0] + 0.7152 * arr[1] + 0.0722 * arr[2];
  }

  function contrastRatio(l1, l2) {
    const light = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (light + 0.05) / (dark + 0.05);
  }

  function contrastColor(hex) {
    const l = luminance(hex);
    return contrastRatio(l, 0.003) > contrastRatio(l, 1) ? '#0A0A0A' : '#FFFFFF';
  }

  function isLight(hex) {
    return contrastColor(hex) === '#0A0A0A';
  }

  function normalizePhone(phone) {
    return String(phone || '').replace(/\D/g, '');
  }

  function prettyPhone(phone) {
    const digits = normalizePhone(phone);
    if (digits.indexOf('58') === 0 && digits.length >= 12) {
      return '+58 ' + digits.slice(2, 5) + ' ' + digits.slice(5, 8) + ' ' + digits.slice(8);
    }
    return digits ? '+' + digits : '';
  }

  function applyTheme(cfg) {
    const b = cfg.branding || {};
    const color = b.primaryColor || '#0A0A0A';
    const background = b.backgroundColor || '#FFFFFF';
    const card = b.cardColor || '#FFFFFF';
    const text = b.textColor || '#0A0A0A';
    const accent = b.accentColor || '#0A0A0A';
    const root = document.documentElement;

    root.style.setProperty('--brand', color);
    root.style.setProperty('--on-brand', contrastColor(color));
    root.style.setProperty('--brand-light', isLight(color) ? '1' : '0');
    root.style.setProperty('--paper', background);
    root.style.setProperty('--card-bg', card);
    root.style.setProperty('--ink', text);
    root.style.setProperty('--ink-soft', 'color-mix(in srgb, ' + text + ' 82%, ' + background + ')');
    root.style.setProperty('--muted', 'color-mix(in srgb, ' + text + ' 62%, ' + background + ')');
    root.style.setProperty('--muted-2', 'color-mix(in srgb, ' + text + ' 45%, ' + background + ')');
    root.style.setProperty('--line', 'color-mix(in srgb, ' + text + ' 13%, ' + background + ')');
    root.style.setProperty('--line-strong', 'color-mix(in srgb, ' + text + ' 24%, ' + background + ')');
    root.style.setProperty('--surface', 'color-mix(in srgb, ' + text + ' 4%, ' + background + ')');
    root.style.setProperty('--surface-2', 'color-mix(in srgb, ' + text + ' 8%, ' + background + ')');
    root.style.setProperty('--product-media', isLight(card)
      ? 'color-mix(in srgb, ' + card + ' 92%, ' + text + ')'
      : 'color-mix(in srgb, ' + card + ' 14%, #FFFFFF)');
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--on-accent', contrastColor(accent));

    const onBrand = contrastColor(color);
    const scentAccent = contrastRatio(luminance(color), luminance(accent)) >= 2.2
      ? accent
      : 'color-mix(in srgb, ' + accent + ' 32%, ' + onBrand + ')';
    root.style.setProperty('--scent-bg', color);
    root.style.setProperty('--scent-ink', onBrand);
    root.style.setProperty('--scent-accent', scentAccent);

    const font = b.fontStyle || 'modern';
    const fonts = {
      elegant: {
        display: "Georgia, 'Times New Roman', 'Times', serif",
        body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      },
      modern: {
        display: "'Montserrat', 'Segoe UI', sans-serif",
        body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      },
      minimal: {
        display: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      }
    };
    const chosenFont = fonts[font] || fonts.modern;
    root.style.setProperty('--font-display', chosenFont.display);
    root.style.setProperty('--font-body', chosenFont.body);

    const corner = b.cornerStyle || 'soft';
    const corners = {
      square: { card: '0px', small: '0px', large: '0px', button: '0px' },
      soft: { card: '16px', small: '12px', large: '28px', button: '8px' },
      pill: { card: '22px', small: '16px', large: '32px', button: '999px' }
    };
    const chosenCorner = corners[corner] || corners.soft;
    root.style.setProperty('--radius', chosenCorner.card);
    root.style.setProperty('--radius-sm', chosenCorner.small);
    root.style.setProperty('--radius-lg', chosenCorner.large);
    root.style.setProperty('--btn-radius', chosenCorner.button);

    root.style.colorScheme = isLight(background) ? 'light' : 'dark';

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', color);
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* Redimensiona y comprime una imagen para que quepa en localStorage */
  function optimizeImage(file, maxSize, quality) {
    maxSize = maxSize || 900;
    quality = quality || 0.86;
    return readFileAsDataURL(file).then(function (dataUrl) {
      return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () {
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          const scale = Math.min(1, maxSize / Math.max(w, h));
          w = Math.round(w * scale);
          h = Math.round(h * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          let out;
          try {
            out = canvas.toDataURL('image/webp', quality);
            if (!out || out.indexOf('data:image/webp') !== 0) throw new Error('webp no soportado');
          } catch (e) {
            out = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(out);
        };
        img.onerror = function () { resolve(dataUrl); };
        img.src = dataUrl;
      });
    });
  }

  function buildWhatsAppUrl(cfg, text) {
    const phone = normalizePhone(cfg.whatsapp.phone);
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
  }

  function fillMessage(template, cfg, product, qty) {
    const q = qty || 1;
    const price = product ? formatPrice(Number(product.price) * q) : '';
    return String(template || '')
      .replace(/\{tienda\}/g, cfg.branding.storeName)
      .replace(/\{producto\}/g, product ? product.name : '')
      .replace(/\{precio\}/g, price)
      .replace(/\{cantidad\}/g, String(q))
      .replace(/\{marca\}/g, product ? product.brand : '');
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  /* Cambios de marca en vivo entre pestañas (panel abierto junto a la tienda). */
  function broadcastBrandName(name) {
    try {
      const channel = new BroadcastChannel(LIVE_CHANNEL);
      channel.postMessage({ type: 'brandName', name: name });
      channel.close();
    } catch (e) { /* BroadcastChannel no disponible: el autoguardado sigue funcionando. */ }
  }

  /* Puente opcional para Firebase u otra nube. Si defines
     window.SAANFirebase = { saveProduct(product, config) { ... } },
     cada perfume nuevo se guarda primero aquí y luego en la nube. */
  function firestore() {
    return (window.SAANFirestore && window.SAANFirestore.ready()) ? window.SAANFirestore : null;
  }

  function cloudSaveStore(cfg) {
    const store = firestore();
    return store ? store.saveStore(cfg) : Promise.reject(new Error('unavailable'));
  }

  function cloudWriteProduct(product) {
    const store = firestore();
    return store ? store.saveProduct(product) : Promise.reject(new Error('unavailable'));
  }

  function cloudWriteProducts(products) {
    const store = firestore();
    return store ? store.saveProducts(products) : Promise.reject(new Error('unavailable'));
  }

  function cloudDeleteProduct(id) {
    const store = firestore();
    return store ? store.deleteProduct(id) : Promise.reject(new Error('unavailable'));
  }

  function cloudWriteReview(review) {
    const store = firestore();
    return store ? store.saveReview(review) : Promise.reject(new Error('unavailable'));
  }

  function cloudUpdateReview(id, patch) {
    const store = firestore();
    return store ? store.updateReview(id, patch) : Promise.reject(new Error('unavailable'));
  }

  function cloudDeleteReview(id) {
    const store = firestore();
    return store ? store.deleteReview(id) : Promise.reject(new Error('unavailable'));
  }

  function mergeCloudConfig(current, remote) {
    const merged = deepMerge(DEFAULT_DATA, Object.assign({}, remote.config || {}));
    merged.products = Array.isArray(remote.products) ? remote.products : [];
    merged.reviews = Array.isArray(remote.reviews) ? remote.reviews : [];
    merged.inventoryMovements = (current && Array.isArray(current.inventoryMovements)) ? current.inventoryMovements : [];
    normalizeProducts(merged.products);
    merged.reviews = merged.reviews.filter(function (r) { return r && typeof r === 'object'; }).map(function (r) {
      if (r.status !== 'approved') r.status = 'pending';
      return r;
    });
    return merged;
  }

  function publishProduct(product, cfg) {
    return cloudWriteProduct(product).then(function (result) {
      return { mode: 'cloud', result: result };
    });
  }

  function publishReview(action, review, cfg) {
    if (action === 'create') return cloudWriteReview(review).then(function (r) { return { mode: 'cloud', result: r }; });
    if (action === 'approve') return cloudUpdateReview(review.id, { status: 'approved', approvedAt: review.approvedAt || new Date().toISOString() }).then(function (r) { return { mode: 'cloud', result: r }; });
    if (action === 'delete') return cloudDeleteReview(review.id).then(function (r) { return { mode: 'cloud', result: r }; });
    return Promise.resolve({ mode: 'local' });
  }

  function broadcastTheme(branding) {
    try {
      const channel = new BroadcastChannel(LIVE_CHANNEL);
      channel.postMessage({ type: 'theme', branding: branding });
      channel.close();
    } catch (e) { /* BroadcastChannel no disponible: el autoguardado sigue funcionando. */ }
  }

  function storageSize() {
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        total += (key.length + (localStorage.getItem(key) || '').length) * 2;
      }
    } catch (e) { /* noop */ }
    return total;
  }

  window.SAAN = {
    STORAGE_KEY: STORAGE_KEY,
    SAVED_KEY: SAVED_KEY,
    CART_KEY: CART_KEY,
    FAV_KEY: FAV_KEY,
    LIVE_CHANNEL: LIVE_CHANNEL,
    DEFAULT_DATA: DEFAULT_DATA,
    CATEGORIES: CATEGORIES,
    ICONS: ICONS,
    clone: clone,
    deepMerge: deepMerge,
    defaultConfig: function () { return clone(DEFAULT_DATA); },
    rebrandConfig: rebrandConfig,
    normalizeProducts: normalizeProducts,
    inferTaxonomy: inferTaxonomy,
    categoryFromTaxonomy: categoryFromTaxonomy,
    availableQty: availableQty,
    isAvailable: isAvailable,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    savedAt: savedAt,
    readStoreCache: readStoreCache,
    writeStoreCache: writeStoreCache,
    captureTheme: captureTheme,
    applyCachedTheme: applyCachedTheme,
    CACHE_KEY: CACHE_KEY,
    escapeHtml: escapeHtml,
    roundToTwoDecimals: roundToTwoDecimals,
    formatPrice: formatPrice,
    promoInfo: promoInfo,
    hexToRgb: hexToRgb,
    luminance: luminance,
    contrastColor: contrastColor,
    isLight: isLight,
    normalizePhone: normalizePhone,
    prettyPhone: prettyPhone,
    applyTheme: applyTheme,
    optimizeImage: optimizeImage,
    buildWhatsAppUrl: buildWhatsAppUrl,
    fillMessage: fillMessage,
    loadJSON: loadJSON,
    storageSize: storageSize,
    broadcastBrandName: broadcastBrandName,
    broadcastTheme: broadcastTheme,
    publishProduct: publishProduct,
    publishReview: publishReview,
    mergeCloudConfig: mergeCloudConfig,
    cloudSaveStore: cloudSaveStore,
    cloudWriteProduct: cloudWriteProduct,
    cloudWriteProducts: cloudWriteProducts,
    cloudDeleteProduct: cloudDeleteProduct,
    cloudWriteReview: cloudWriteReview,
    cloudUpdateReview: cloudUpdateReview,
    cloudDeleteReview: cloudDeleteReview
  };
})();
