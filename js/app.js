/* ============================================================
   SAAN · Lógica de la tienda
   ============================================================ */
(function () {
  'use strict';

  const E = window.SAAN;
  const $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  const $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  // La tienda pública lee todo desde Firestore. No se usa localStorage
  // para productos, reseñas ni configuración de la marca.
  let config = E.defaultConfig();
  let cart = E.loadJSON(E.CART_KEY, {});
  let favorites = E.loadJSON(E.FAV_KEY, []);
  let activeCategory = 'Todos';
  let selectionCategory = 'Todos';
  let modalProductId = null;
  let modalQty = 1;
  let logoClicks = 0;
  let logoTimer = null;
  let searchOverlayOpen = false;
  let scentPrefs = { gender: '', aroma: [], occasion: '', projection: '' };
  let reviewRating = 0;

  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) cart = {};
  if (!Array.isArray(favorites)) favorites = [];

  /* ---------- Helpers ---------- */
  function icon(name) {
    return '<span data-icon>' + (E.ICONS[name] || '') + '</span>';
  }

  function esc(value) { return E.escapeHtml(value); }

  function price(value) { return E.formatPrice(value); }

  function productById(id) {
    return config.products.find(function (p) { return p.id === id; });
  }

  function isVisible(product) {
    return product && product.enabled !== false;
  }

  function visibleProducts() {
    return config.products.filter(isVisible);
  }

  function inStock() {
    return visibleProducts().filter(function (p) { return E.isAvailable(p); });
  }

  function availableById(id) {
    const p = productById(id);
    return isVisible(p) && E.isAvailable(p) ? p : null;
  }

  function cartEntries() {
    return Object.keys(cart).map(function (id) {
      const p = availableById(id);
      if (!p) return null;
      const qty = Math.min(E.availableQty(p), Math.max(1, Number(cart[id]) || 1));
      if (cart[id] !== qty) cart[id] = qty;
      return { product: p, qty: qty };
    }).filter(Boolean);
  }

  function cartCount() {
    return cartEntries().reduce(function (sum, it) { return sum + it.qty; }, 0);
  }

  function cartTotal() {
    return cartEntries().reduce(function (sum, it) { return sum + Number(it.product.price) * it.qty; }, 0);
  }

  function normalizeText(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  function saveCart() {
    localStorage.setItem(E.CART_KEY, JSON.stringify(cart));
    updateCounts();
  }

  function saveFavorites() {
    localStorage.setItem(E.FAV_KEY, JSON.stringify(favorites));
    updateCounts();
  }

  function logoMarkup(where) {
    const b = config.branding;
    const hasLogo = b.logo && String(b.logo).trim();
    if (!hasLogo) {
      return '<span class="brand-text">' + esc(b.storeName || 'SAAN') + '</span>';
    }
    const isDefault = b.logo === 'assets/img/logo-wordmark.png' || b.logo === 'assets/img/logo.webp';
    const showsBrandName = isDefault && String(b.storeName || '').trim().toUpperCase() !== 'SAAN';
    if (showsBrandName) return '<span class="brand-text">' + esc(b.storeName) + '</span>';
    const needsInvert = isDefault && E.isLight(b.primaryColor);
    const filter = needsInvert ? ' style="filter:brightness(0)"' : '';
    return '<img src="' + esc(b.logo) + '" alt="' + esc(b.storeName || 'SAAN') + '"' + filter + ' loading="eager">';
  }

  function toast(message, isError) {
    const wrap = $('#toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' is-error' : '');
    el.innerHTML = icon(isError ? 'close' : 'check') + '<span>' + esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 260);
    }, 2900);
  }

  function lockBody() { document.body.classList.add('is-locked'); }
  function unlockBody() {
    if (!$('#modalRoot').children.length && !$('#drawerRoot').children.length && !searchOverlayOpen && !$('#mobileMenu').hidden) return;
    if (!$('#modalRoot').children.length && !$('#drawerRoot').children.length && !searchOverlayOpen && $('#mobileMenu').hidden) {
      document.body.classList.remove('is-locked');
    }
  }

  function whatsappFor(text) {
    const phone = E.normalizePhone(config.whatsapp.phone);
    if (!phone || phone.length < 10) {
      toast('Configura el número completo de WhatsApp en el panel de administración.', true);
      return;
    }
    window.open(E.buildWhatsAppUrl(config, text), '_blank', 'noopener');
  }

  function scrollToEl(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Header / navegación ---------- */
  function renderHeader() {
    const s = config.sections;
    $('#brandLogoWrap').innerHTML = logoMarkup('header');

    const navItems = E.CATEGORIES.map(function (c) {
      return '<a href="#perfumes" data-nav-cat="' + esc(c.id) + '">' + esc(c.id) + '</a>';
    }).join('');
    $('#mainNav').innerHTML = navItems + '<a href="#mayor" data-wholesale>Al Mayor</a>';

    $('#searchBtn').hidden = !s.search;
    $('#favoritesBtn').hidden = !s.favorites;
    $('#heroSearchBtn').innerHTML = s.search
      ? 'Encuentra el tuyo ' + icon('arrow')
      : 'Ver perfumes ' + icon('arrow');

    const navMobile = E.CATEGORIES.map(function (c) {
      return '<button type="button" data-nav-cat="' + esc(c.id) + '">' + esc(c.id) + '</button>';
    }).join('');
    $('#mobileNav').innerHTML = navMobile + '<button type="button" data-nav-all>Ver todos los perfumes</button><button type="button" data-wholesale>Al Mayor</button>';
    document.title = (config.branding.storeName || 'SAAN') + ' · Perfumería 100% original';
  }

  function renderAnnouncement() {
    const el = $('#announcement');
    el.hidden = !config.sections.announcement;
    el.textContent = config.branding.announcement || '';
  }

  function renderBlackFridayBanner() {
    const el = $('#bfBanner');
    if (!el) return;
    const enabled = config.blackFridayEnabled === true;
    el.hidden = !enabled;
    if (enabled) el.textContent = config.blackFridayBannerText || 'BLACK FRIDAY';
  }

  /* ---------- Hero ---------- */
  function renderHero() {
    const b = config.branding;
    $('#heroKicker').textContent = b.heroKicker || '';
    $('#heroTitle').innerHTML = esc(b.heroTitle || '').replace(/\n/g, '<br>');
    $('#heroSubtitle').textContent = b.heroSubtitle || '';

    const hasHero = !!(b.heroImage || b.heroImageMobile);
    const hero = $('#inicio');
    if (hero) hero.classList.toggle('is-plain', !hasHero);
    const media = $('.hero-media');
    if (media) media.hidden = !hasHero;
    const shade = $('.hero-shade');
    if (shade) shade.hidden = !hasHero;

    const img = $('#heroImage');
    const source = $('#inicio source');
    if (source) {
      if (hasHero) source.srcset = b.heroImage || b.heroImageMobile;
      else source.removeAttribute('srcset');
    }
    if (img) {
      if (hasHero) {
        img.hidden = false;
        img.src = b.heroImageMobile || b.heroImage;
        img.alt = 'Perfumes originales en ' + (b.storeName || 'SAAN');
      } else {
        img.hidden = true;
        img.removeAttribute('src');
        img.alt = '';
      }
    }
  }

  /* ---------- Categorías ---------- */
  function categoryCount(catId) {
    return inStock().filter(function (p) { return p.category === catId; }).length;
  }

  function categoryImage(category) {
    return (config.categoryImages && config.categoryImages[category.id]) || category.image || '';
  }

  function renderCategories() {
    const el = $('#categoryGrid');
    el.innerHTML = E.CATEGORIES.map(function (c) {
      const count = categoryCount(c.id);
      const image = categoryImage(c);
      return '' +
        '<a class="category-card reveal' + (image ? '' : ' is-empty') + '" href="#perfumes" data-cat-scroll="' + esc(c.id) + '" aria-label="' + esc(c.id) + ': ver colección">' +
          (image ? '<img src="' + esc(image) + '" alt="" loading="lazy" style="--pos:' + esc(c.pos) + '">' : '') +
          '<div class="category-copy">' +
            '<span class="category-kicker">' + esc(c.kicker) + '</span>' +
            '<span class="category-name">' + esc(c.label) + '</span>' +
            '<span class="category-count">' + count + ' disponible' + (count === 1 ? '' : 's') + '</span>' +
            '<span class="category-cta">Ver colección ' + icon('arrow') + '</span>' +
          '</div>' +
        '</a>';
    }).join('');
  }

  /* ---------- Oferta ---------- */
  function renderOffer() {
    const b = config.branding;
    $('#offerTitle').textContent = b.offerTitle || '';
    $('#offerText').textContent = b.offerText || '';
  }

  /* ---------- Productos ---------- */
  function promoLabelText(p) {
    if (p.promoLabel) return p.promoLabel;
    if (config.blackFridayEnabled === true) return 'BLACK FRIDAY';
    return '';
  }

  function promoBadges(p) {
    const promo = E.promoInfo(p);
    if (!promo.compareAt) return '';
    let html = '<span class="badge badge-promo">-' + promo.percent + '%</span>';
    const label = promoLabelText(p);
    if (label) html += '<span class="badge badge-promo">' + esc(label) + '</span>';
    return html;
  }

  function productCard(p, index) {
    const isFav = favorites.indexOf(p.id) !== -1;
    const out = !E.isAvailable(p);
    const promo = E.promoInfo(p);
    const old = promo.compareAt ? '<span class="old">Antes ' + price(promo.compareAt) + '</span>' : '';
    const badge = p.badge ? '<span class="badge badge-brand">' + esc(p.badge) + '</span>' : '';
    const soldOut = out ? '<span class="badge badge-out">Agotado</span>' : '';
    const promoBadgesHtml = promoBadges(p);
    const buy = out
      ? '<button class="card-buy is-soldout" type="button" disabled>Agotado</button>'
      : (config.sections.buyButtons
        ? '<button class="card-buy is-wa" type="button" data-buy="' + esc(p.id) + '" aria-label="Pedir ' + esc(p.name) + ' por WhatsApp">' + icon('whatsapp') + '<span class="card-buy-label">Pedir</span></button>'
        : '<button class="card-buy" type="button" data-open="' + esc(p.id) + '">Ver <span class="card-buy-label">más</span></button>');
    return '' +
      '<article class="product-card' + (out ? ' is-sold-out' : '') + '" style="animation-delay:' + Math.min(index * 45, 300) + 'ms">' +
        '<div class="card-media" data-open="' + esc(p.id) + '" role="button" tabindex="0" aria-label="Ver ' + esc(p.name) + '">' +
          '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + ' · ' + esc(p.brand) + '" loading="lazy">' +
          '<div class="card-badges">' + soldOut + badge + promoBadgesHtml + '</div>' +
          (config.sections.favorites
            ? '<button class="fav-btn' + (isFav ? ' is-active' : '') + '" type="button" data-fav="' + esc(p.id) + '" aria-label="Añadir a favoritos" aria-pressed="' + isFav + '">' + icon('heart') + '</button>'
            : '') +
        '</div>' +
        '<div class="card-body">' +
          '<span class="card-brand">' + esc(p.brand) + '</span>' +
          '<h3 class="card-name" data-open="' + esc(p.id) + '">' + esc(p.name) + '</h3>' +
          '<p class="card-meta">' + esc(p.description || '') + '</p>' +
          '<div class="card-bottom">' +
            '<div class="card-price">' + (promo.compareAt ? '<span class="card-price-now">Ahora ' + price(p.price) + '</span>' : price(p.price)) + old + '<span class="card-price-note">' + (out ? 'Agotado · Sin stock' : esc(p.size)) + '</span></div>' +
            buy +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function renderProducts() {
    const all = visibleProducts();
    const onSale = all.filter(function (p) { return E.promoInfo(p).compareAt; });
    const showOffers = onSale.length > 0 || config.blackFridayEnabled === true;
    if (activeCategory === 'Ofertas' && !showOffers) activeCategory = 'Todos';

    let list;
    if (activeCategory === 'Ofertas') list = onSale;
    else if (activeCategory === 'Todos') list = all;
    else list = all.filter(function (p) { return p.category === activeCategory; });

    const chips = [{ id: 'Todos', label: 'Todos' }].concat(E.CATEGORIES.map(function (c) { return { id: c.id, label: c.id }; }));
    if (showOffers) chips.push({ id: 'Ofertas', label: 'Ofertas' });
    $('#filterChips').innerHTML = chips.map(function (c) {
      let count;
      if (c.id === 'Todos') count = all.length;
      else if (c.id === 'Ofertas') count = onSale.length;
      else count = all.filter(function (p) { return p.category === c.id; }).length;
      return '<button class="chip' + (activeCategory === c.id ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (activeCategory === c.id) + '" data-filter="' + esc(c.id) + '">' + esc(c.label) + ' <span style="opacity:.55">' + count + '</span></button>';
    }).join('');

    $('#productGrid').innerHTML = list.map(productCard).join('');
    $('#productsEmpty').hidden = list.length > 0;
    $('#productGrid').hidden = list.length === 0;
    const emptyText = $('#productsEmptyText');
    if (emptyText) {
      emptyText.textContent = all.length
        ? 'No encontramos perfumes con ese filtro.'
        : 'Todavía no hay perfumes publicados. Vuelve pronto para descubrir la colección.';
    }
    const clearFilter = $('#clearFilterBtn');
    if (clearFilter) clearFilter.hidden = all.length === 0;
    if (activeCategory === 'Ofertas') {
      $('#productsTitle').textContent = 'Ofertas';
      $('#productsSub').textContent = 'Perfumes con descuento por tiempo limitado.';
    } else {
      $('#productsTitle').textContent = activeCategory === 'Todos' ? 'Más vendidos' : activeCategory;
      $('#productsSub').textContent = activeCategory === 'Todos'
        ? 'Los que más se llevan nuestros clientes.'
        : 'Nuestra selección de ' + activeCategory.toLowerCase() + ' disponibles ahora.';
    }
  }

  /* ---------- Selecciones ---------- */
  function renderSelections() {
    const inStockList = inStock();
    const cats = E.CATEGORIES.filter(function (c) {
      return inStockList.some(function (p) { return p.category === c.id; });
    });
    const valid = ['Todos'].concat(cats.map(function (c) { return c.id; }));
    if (valid.indexOf(selectionCategory) === -1) selectionCategory = 'Todos';

    const chips = [{ id: 'Todos', label: 'Todos' }].concat(cats.map(function (c) { return { id: c.id, label: c.id }; }));
    $('#selectionTabs').innerHTML = chips.map(function (c) {
      return '<button class="chip' + (selectionCategory === c.id ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (selectionCategory === c.id) + '" data-selection="' + esc(c.id) + '">' + esc(c.label) + '</button>';
    }).join('');

    const list = (selectionCategory === 'Todos'
      ? inStockList
      : inStockList.filter(function (p) { return p.category === selectionCategory; })).slice(0, 4);
    $('#selectionGrid').innerHTML = list.map(productCard).join('');
  }

  /* ---------- Scent AI ---------- */
  const SCENT_OPTIONS = {
    gender: [
      { value: 'mujer', label: 'Mujer', desc: 'Femeninas y unisex' },
      { value: 'hombre', label: 'Hombre', desc: 'Masculinas y unisex' },
      { value: 'unisex', label: 'Me da igual', desc: 'Todas las fragancias' }
    ],
    aroma: [
      { value: 'dulce', label: 'Dulce', desc: 'Vainilla · caramelo' },
      { value: 'fresco', label: 'Fresco', desc: 'Cítrico · limpio' },
      { value: 'floral', label: 'Floral', desc: 'Rosa · jazmín' },
      { value: 'amaderado', label: 'Amaderado', desc: 'Maderas · cuero' },
      { value: 'oriental', label: 'Oriental', desc: 'Ámbar · especias' },
      { value: 'frutal', label: 'Frutal', desc: 'Durazno · bayas' }
    ],
    occasion: [
      { value: 'dia', label: 'Día a día', desc: 'Ligero y luminoso' },
      { value: 'noche', label: 'Noche', desc: 'Cálido y envolvente' },
      { value: 'oficina', label: 'Oficina', desc: 'Limpio y elegante' },
      { value: 'cita', label: 'Cita', desc: 'Romántico y cercano' },
      { value: 'evento', label: 'Evento', desc: 'Con presencia' },
      { value: 'diario', label: 'Todo terreno', desc: 'Versátil' }
    ],
    projection: [
      { value: 'intima', label: 'Íntima', desc: 'Cerca de la piel' },
      { value: 'moderada', label: 'Moderada', desc: 'Equilibrada' },
      { value: 'alta', label: 'Alta', desc: 'Deja estela' }
    ]
  };

  const SCENT_RULES = {
    aroma: {
      dulce: { categories: ['Árabes Dama', 'Unisex', 'Sets'], terms: ['vainilla', 'dulce', 'caramelo', 'tonka', 'gourmand', 'ámbar'] },
      fresco: { categories: ['Diseñador Caballero', 'Unisex'], terms: ['fresco', 'cítrico', 'limpio', 'acuático', 'aromático', 'verde'] },
      floral: { categories: ['Diseñador Dama', 'Árabes Dama'], terms: ['floral', 'rosa', 'jazmín', 'flores', 'luminoso'] },
      amaderado: { categories: ['Árabes Caballero', 'Diseñador Caballero'], terms: ['madera', 'amaderado', 'cuero', 'oud', 'seco', 'oscuro'] },
      oriental: { categories: ['Árabes Dama', 'Árabes Caballero', 'Unisex'], terms: ['ámbar', 'especias', 'oriental', 'oud', 'incienso', 'cálido'] },
      frutal: { categories: ['Diseñador Dama', 'Árabes Dama'], terms: ['frutal', 'durazno', 'fruta', 'jugoso', 'bayas'] }
    },
    occasion: {
      dia: { categories: ['Diseñador Caballero', 'Unisex', 'Diseñador Dama'], terms: ['fresco', 'cítrico', 'limpio', 'luminoso', 'día a día'] },
      noche: { categories: ['Árabes Dama', 'Árabes Caballero', 'Sets'], terms: ['noche', 'intenso', 'cálido', 'dulce', 'ámbar', 'cuero', 'oud'] },
      oficina: { categories: ['Diseñador Caballero', 'Unisex'], terms: ['limpio', 'fresco', 'elegante', 'suave', 'versátil'] },
      cita: { categories: ['Diseñador Dama', 'Árabes Dama', 'Unisex'], terms: ['dulce', 'floral', 'romántico', 'vainilla', 'frutal'] },
      evento: { categories: ['Árabes Dama', 'Árabes Caballero'], terms: ['intenso', 'elegante', 'oud', 'ámbar', 'personalidad', 'estela'] },
      diario: { categories: ['Unisex', 'Diseñador Caballero', 'Diseñador Dama'], terms: ['versátil', 'cualquier ocasión', 'diario', 'limpio', 'suave'] }
    },
    projection: {
      intima: { categories: ['Diseñador Caballero', 'Unisex'], terms: ['suave', 'limpio', 'fresco', 'discreto'] },
      moderada: { categories: ['Diseñador Dama', 'Unisex'], terms: ['elegante', 'versátil', 'equilibrado', 'suave'] },
      alta: { categories: ['Árabes Dama', 'Árabes Caballero', 'Sets'], terms: ['intenso', 'fijación', 'estela', 'potente', 'duradero', 'carácter'] }
    }
  };

  function scentOptionLabel(group, value) {
    const item = (SCENT_OPTIONS[group] || []).find(function (o) { return o.value === value; });
    return item ? item.label : '';
  }

  function aromaLabelsOf(prefs) {
    const selected = Array.isArray(prefs.aroma) ? prefs.aroma : (prefs.aroma ? [prefs.aroma] : []);
    return selected.map(function (v) { return scentOptionLabel('aroma', v); }).filter(Boolean);
  }

  function aromaContribution(product, text, prefs) {
    const selected = Array.isArray(prefs.aroma) ? prefs.aroma : (prefs.aroma ? [prefs.aroma] : []);
    let best = 0;
    selected.forEach(function (value) {
      const rule = (SCENT_RULES.aroma || {})[value];
      if (!rule) return;
      let s = 0;
      if (rule.categories.indexOf(product.category) !== -1) s += 22;
      let hits = 0;
      rule.terms.forEach(function (term) {
        if (text.indexOf(normalizeText(term)) !== -1) hits += 1;
      });
      s += Math.min(hits, 3) * 7;
      if (s > best) best = s;
    });
    return best;
  }

  function scentScore(product, prefs) {
    const text = normalizeText([product.name, product.brand, product.category, product.description].join(' '));
    let score = 46 + aromaContribution(product, text, prefs);
    ['occasion', 'projection'].forEach(function (group) {
      const rule = (SCENT_RULES[group] || {})[prefs[group]];
      if (!rule) return;
      if (rule.categories.indexOf(product.category) !== -1) score += 14;
      let hits = 0;
      rule.terms.forEach(function (term) {
        if (text.indexOf(normalizeText(term)) !== -1) hits += 1;
      });
      score += Math.min(hits, 3) * 5;
    });
    if (product.featured) score += 3;
    if (product.badge) score += 1;
    return score;
  }

  function scentReason(product, prefs) {
    const first = String(product.description || '').split('.')[0].trim();
    const aromaText = aromaLabelsOf(prefs).join(' + ') || 'Aroma';
    const genderLabel = scentOptionLabel('gender', prefs.gender);
    const profile = (genderLabel ? genderLabel + ' · ' : '') + aromaText + ' · ' +
      scentOptionLabel('occasion', prefs.occasion) + ' · ' +
      scentOptionLabel('projection', prefs.projection);
    return (first ? first + '. ' : '') + 'Perfil: ' + profile + '.';
  }

  function renderScentAI() {
    Object.keys(SCENT_OPTIONS).forEach(function (group) {
      const el = $('#scent-' + group);
      if (!el) return;
      const multi = group === 'aroma';
      el.innerHTML = SCENT_OPTIONS[group].map(function (o) {
        const active = multi
          ? scentPrefs.aroma.indexOf(o.value) !== -1
          : scentPrefs[group] === o.value;
        return '<button class="scent-option' + (active ? ' is-active' : '') + (multi ? ' scent-option--multi' : '') + '" type="button" data-scent-group="' + group + '" data-scent-value="' + o.value + '" aria-pressed="' + active + '">' +
          '<span class="scent-option-dot"></span>' +
          '<strong>' + esc(o.label) + '</strong>' +
          '<small>' + esc(o.desc) + '</small>' +
          '</button>';
      }).join('');
    });
    updateScentStatus();
  }

  function updateScentStatus() {
    const count = ['gender', 'aroma', 'occasion', 'projection'].filter(function (k) {
      return k === 'aroma' ? scentPrefs.aroma.length > 0 : !!scentPrefs[k];
    }).length;
    const status = $('#scentStatus');
    const run = $('#scentRun');
    if (status) {
      status.textContent = count === 4
        ? 'Perfil completo · pulsa “Ver mi match ideal”.'
        : 'Paso ' + count + ' de 4 · elige para quién, aroma, ocasión y proyección.';
    }
    if (run) {
      run.disabled = count !== 4;
      run.textContent = count === 4 ? 'Ver mi match ideal' : 'Completa tu perfil';
    }
  }

  function matchesGender(product, gender) {
    if (!gender || gender === 'unisex') return true;
    if (gender === 'mujer') return product.gender === 'Dama' || product.gender === 'Unisex';
    if (gender === 'hombre') return product.gender === 'Caballero' || product.gender === 'Unisex';
    return true;
  }

  function runScentMatch() {
    if (!scentPrefs.gender || !scentPrefs.aroma.length || !scentPrefs.occasion || !scentPrefs.projection) {
      updateScentStatus();
      toast('Elige para quién, aroma, ocasión y proyección para activar Scent AI.', true);
      return;
    }
    const pool = inStock().filter(function (p) { return matchesGender(p, scentPrefs.gender); });
    const scored = pool.map(function (p) {
      return { product: p, raw: scentScore(p, scentPrefs) };
    }).sort(function (a, b) {
      return b.raw - a.raw || Number(b.product.price) - Number(a.product.price);
    });
    const best = scored.length ? scored[0].raw : 0;
    const worst = scored.length ? scored[scored.length - 1].raw : 0;
    const span = Math.max(1, best - worst);
    const ranked = scored.slice(0, 3).map(function (item, index) {
      const affinity = 97 - ((best - item.raw) / span) * 14 - index;
      return { product: item.product, score: Math.max(70, Math.min(97, Math.round(affinity))) };
    });
    if (!ranked.length) {
      toast('No hay perfumes disponibles para recomendar ahora mismo.', true);
      return;
    }
    const grid = $('#scentResultsGrid');
    const results = $('#scentResults');
    if (!grid || !results) return;
    grid.innerHTML = ranked.map(function (item, index) {
      const p = item.product;
      const cta = config.sections.buyButtons
        ? '<button class="btn btn-wa btn-sm" type="button" data-buy="' + esc(p.id) + '">' + icon('whatsapp') + ' Pedir</button>'
        : '<button class="btn btn-outline btn-sm" type="button" data-open="' + esc(p.id) + '">Ver más</button>';
      return '<article class="scent-match">' +
        '<span class="scent-rank">0' + (index + 1) + '</span>' +
        '<div class="scent-match-media"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' +
          '<span class="scent-score">' + item.score + '% match</span></div>' +
        '<div class="scent-match-body">' +
          '<span class="scent-match-brand">' + esc(p.brand) + '</span>' +
          '<h4>' + esc(p.name) + '</h4>' +
          '<p>' + esc(scentReason(p, scentPrefs)) + '</p>' +
          '<div class="scent-match-foot"><strong>' + price(p.price) + '</strong>' + cta + '</div>' +
        '</div>' +
      '</article>';
    }).join('');
    results.hidden = false;
    results.classList.add('is-visible');
    $('#scentAdvisorBtn').setAttribute('data-scent-advisor', '1');
    setTimeout(function () { results.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
  }

  function resetScentMatch() {
    scentPrefs = { gender: '', aroma: [], occasion: '', projection: '' };
    const results = $('#scentResults');
    if (results) { results.hidden = true; results.classList.remove('is-visible'); }
    renderScentAI();
    const section = $('#scentAI');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Reseñas ---------- */
  function approvedReviews() {
    return (config.reviews || []).filter(function (r) { return r.status === 'approved'; });
  }

  function reviewDate(review) {
    const raw = review.createdAt || review.date;
    if (!raw) return '';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function renderTestimonials() {
    const list = approvedReviews();
    const grid = $('#testimonialGrid');
    const empty = $('#reviewEmpty');
    if (empty) empty.hidden = list.length > 0;
    grid.innerHTML = list.map(function (t) {
      const rating = Math.max(1, Math.min(5, Number(t.rating) || 5));
      return '' +
        '<article class="testimonial-card reveal">' +
          '<div class="stars" aria-label="' + rating + ' de 5 estrellas">' + new Array(rating).fill(icon('star')).join('') + '</div>' +
          '<p class="testimonial-text">“' + esc(t.comment || '') + '”</p>' +
          '<div class="testimonial-person">' +
            '<span class="avatar">' + esc(initials(t.name)) + '</span>' +
            '<div><strong>' + esc(t.name) + '</strong><span>' + esc(t.city) + ' · Cliente verificado' + (reviewDate(t) ? ' · ' + esc(reviewDate(t)) : '') + '</span></div>' +
          '</div>' +
        '</article>';
    }).join('');
  }

  function updateReviewStars() {
    $$('[data-review-rating]').forEach(function (btn) {
      const value = Number(btn.getAttribute('data-review-rating'));
      btn.classList.toggle('is-active', value <= reviewRating);
      btn.setAttribute('aria-pressed', String(value <= reviewRating));
    });
  }

  function openReviewModal() {
    reviewRating = 0;
    closeDrawers();
    closeSearch();
    $('#modalRoot').innerHTML = '' +
      '<div class="overlay" data-close-modal></div>' +
      '<div class="modal">' +
      '<div class="review-modal-panel" role="dialog" aria-modal="true" aria-labelledby="reviewTitle">' +
        '<button class="modal-close" type="button" data-close-modal aria-label="Cerrar">' + icon('close') + '</button>' +
        '<div class="review-modal-head">' +
          '<span class="review-eyebrow">Tu experiencia</span>' +
          '<h2 id="reviewTitle">Deja tu reseña</h2>' +
          '<p>Cuéntanos cómo fue tu compra. Publicaremos tu opinión después de revisarla.</p>' +
        '</div>' +
        '<div class="review-form">' +
          '<div class="review-form-grid">' +
            '<label class="review-field"><span>Nombre *</span><input type="text" id="rvName" maxlength="60" placeholder="Tu nombre"></label>' +
            '<label class="review-field"><span>Ciudad *</span><input type="text" id="rvCity" maxlength="60" placeholder="Ej: Caracas"></label>' +
          '</div>' +
          '<div class="review-rating-row"><span>Calificación *</span><div class="review-stars" id="rvStars">' +
            [1, 2, 3, 4, 5].map(function (n) {
              return '<button class="review-star" type="button" data-review-rating="' + n + '" aria-label="' + n + ' estrella' + (n === 1 ? '' : 's') + '" aria-pressed="false">' + icon('star') + '</button>';
            }).join('') +
          '</div></div>' +
          '<label class="review-field"><span>Tu comentario *</span><textarea id="rvComment" rows="4" maxlength="500" placeholder="¿Qué te pareció el perfume y la atención?"></textarea></label>' +
          '<p class="review-form-error" id="rvError" hidden></p>' +
          '<div class="review-form-foot">' +
            '<button class="btn btn-outline" type="button" data-close-modal>Cancelar</button>' +
            '<button class="btn btn-dark" type="button" id="rvSubmit">Enviar reseña ' + icon('arrow') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '</div>';
    lockBody();
    updateReviewStars();
    setTimeout(function () { const f = $('#rvName'); if (f) f.focus(); }, 80);
  }

  function submitReview() {
    const name = $('#rvName').value.trim();
    const city = $('#rvCity').value.trim();
    const comment = $('#rvComment').value.trim();
    const err = $('#rvError');
    if (!name || !city) {
      err.textContent = 'Completa tu nombre y tu ciudad.';
      err.hidden = false;
      return;
    }
    if (reviewRating < 1) {
      err.textContent = 'Selecciona una calificación de 1 a 5 estrellas.';
      err.hidden = false;
      return;
    }
    if (!comment) {
      err.textContent = 'Escribe tu comentario.';
      err.hidden = false;
      return;
    }
    const review = {
      id: 'rev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: name,
      city: city,
      rating: reviewRating,
      comment: comment,
      status: 'pending',
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    };
    const cloudReady = window.SAANFirestore && window.SAANFirestore.configured();
    E.publishReview('create', review, config).then(function (result) {
      if (result && result.mode === 'cloud') toast('Reseña enviada correctamente');
    }).catch(function () {
      if (cloudReady) toast('No se pudo enviar la reseña. Inténtalo de nuevo.', true);
    });
    closeModals();
    toast('¡Gracias! Tu reseña está pendiente de revisión.');
  }

  /* ---------- Footer ---------- */
  function renderFooter() {
    const b = config.branding;
    const c = config.contact;
    $('#footerLogo').innerHTML = logoMarkup('footer');
    $('#footerText').textContent = b.footerText || '';
    const phoneDigits = E.normalizePhone(config.whatsapp.phone);
    const waHref = phoneDigits.length >= 10 ? 'https://wa.me/' + phoneDigits : '#';
    $('#footerSocials').innerHTML =
      '<a href="' + esc(waHref) + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + icon('whatsapp') + '</a>' +
      '<a href="https://instagram.com/' + esc(String(c.instagram || '').replace('@', '')) + '" target="_blank" rel="noopener" aria-label="Instagram">' + icon('instagram') + '</a>' +
      '<a href="mailto:' + esc(c.email || '') + '" aria-label="Correo electrónico">' + icon('mail') + '</a>';

    const catLinks = E.CATEGORIES.slice(0, 5).map(function (cat) {
      return '<li><button type="button" data-cat-scroll="' + esc(cat.id) + '">' + esc(cat.id) + '</button></li>';
    }).join('');

    const phonePretty = E.prettyPhone(config.whatsapp.phone);
    $('#footerCols').innerHTML = '' +
      '<div class="footer-col">' +
        '<h3>Comprar</h3>' +
        '<ul>' +
          '<li><button type="button" data-filter-link="Todos">Perfumes</button></li>' +
          catLinks +
          '<li><button type="button" data-wholesale>Al Mayor</button></li>' +
        '</ul>' +
      '</div>' +
      '<div class="footer-col">' +
        '<h3>Ayuda</h3>' +
        '<ul>' +
          '<li><button type="button" data-wholesale>Contacto</button></li>' +
          '<li><button type="button" data-info="envios">Envíos y entregas</button></li>' +
          '<li><button type="button" data-info="pagos">Métodos de pago</button></li>' +
          '<li><button type="button" data-info="nosotros">Sobre nosotros</button></li>' +
          '<li><button type="button" data-info="privacidad">Privacidad</button></li>' +
        '</ul>' +
      '</div>' +
      '<div class="footer-col footer-col-contact">' +
        '<h3>Contacto</h3>' +
        '<ul class="footer-contact">' +
          '<li>' + icon('phone') + '<a href="' + esc(waHref) + '" target="_blank" rel="noopener">' + esc(phonePretty || 'WhatsApp') + '</a></li>' +
          '<li>' + icon('instagram') + '<a href="https://instagram.com/' + esc(String(c.instagram || '').replace('@', '')) + '" target="_blank" rel="noopener">' + esc(c.instagram || '') + '</a></li>' +
          '<li>' + icon('mail') + '<a href="mailto:' + esc(c.email || '') + '">' + esc(c.email || '') + '</a></li>' +
        '</ul>' +
      '</div>';

    $('#copyright').textContent = '© ' + new Date().getFullYear() + ' ' + (b.storeName || 'SAAN') + '. Todos los derechos reservados.';
    $('#footerAnnounce').textContent = b.announcement || '';
  }

  function updateCounts() {
    const fc = $('#favCount');
    const cc = $('#cartCount');
    const fcount = favorites.length;
    const ccount = cartCount();
    fc.textContent = fcount;
    fc.hidden = fcount === 0;
    cc.textContent = ccount;
    cc.hidden = ccount === 0;
  }

  /* ---------- Secciones visibles ---------- */
  function applySectionVisibility() {
    const s = config.sections;
    const hasProducts = visibleProducts().length > 0;
    $('#announcement').hidden = !s.announcement;
    $('#searchStrip').hidden = !s.search;
    $('#categorias').hidden = !s.categories;
    $('#scentAI').hidden = !s.scentAI || !hasProducts;
    $('#offerBanner').hidden = !s.offerBanner;
    $('#perfumes').hidden = !s.bestsellers;
    $('#selecciones').hidden = !s.selections || !hasProducts;
    $('#notas').hidden = !s.notes;
    $('#testimonios').hidden = !s.testimonials;
    $('#waFloat').hidden = !s.whatsappFloat;
    $('#favoritesBtn').hidden = !s.favorites;
    $('#searchBtn').hidden = !s.search;
    $('#heroSearchBtn').innerHTML = s.search
      ? 'Encuentra el tuyo ' + icon('arrow')
      : 'Ver perfumes ' + icon('arrow');
  }

  /* ---------- Modal de producto ---------- */
  function closeModals() {
    $('#modalRoot').innerHTML = '';
    modalProductId = null;
    unlockBody();
  }

  function openProductModal(id) {
    const p = productById(id);
    if (!p) return;
    closeDrawers();
    closeSearch();
    modalProductId = id;
    modalQty = 1;

    const promo = E.promoInfo(p);
    const old = promo.compareAt ? '<span class="old">Antes ' + price(promo.compareAt) + '</span>' : '';
    const out = !E.isAvailable(p);
    const qty = E.availableQty(p);
    const buyBlock = out
      ? '<button class="btn btn-outline btn-block" type="button" disabled>Agotado</button>'
      : (config.sections.buyButtons
        ? '<button class="btn btn-wa btn-block" type="button" data-modal-buy="' + esc(p.id) + '">' + icon('whatsapp') + ' Pedir por WhatsApp · ' + price(p.price) + '</button>'
        : '');
    const cartBlock = out
      ? '<button class="btn btn-outline btn-block" type="button" disabled>Sin stock</button>'
      : '<button class="btn btn-outline btn-block" type="button" data-add-cart="' + esc(p.id) + '">' + icon('bag') + ' Añadir al carrito</button>';
    const specs = [p.size, p.category, '100% original'].filter(Boolean).map(function (s) {
      return '<span class="modal-spec">' + esc(s) + '</span>';
    }).join('');

    $('#modalRoot').innerHTML = '' +
      '<div class="overlay" data-close-modal></div>' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">' +
        '<div class="modal-panel">' +
          '<button class="modal-close" type="button" data-close-modal aria-label="Cerrar">' + icon('close') + '</button>' +
          '<div class="modal-media"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></div>' +
          '<div class="modal-body">' +
            '<span class="modal-brand">' + esc(p.brand) + '</span>' +
            '<h2 class="modal-title" id="modalTitle">' + esc(p.name) + '</h2>' +
            '<span class="modal-stock' + (out ? ' is-out' : '') + '">' + (out ? 'Agotado' : qty + (qty === 1 ? ' disponible' : ' disponibles')) + '</span>' +
            (promo.compareAt ? '<div class="modal-promo">' + promoBadges(p) + '</div>' : '') +
            '<div class="modal-price">' + (promo.compareAt ? '<span class="modal-price-now">Ahora ' + price(p.price) + '</span>' : price(p.price)) + old + '</div>' +
            '<p class="modal-desc">' + esc(p.description || '') + '</p>' +
            '<div class="modal-specs">' + specs + '</div>' +
            '<div class="modal-buy">' +
              '<div class="modal-qty-row"><span>Cantidad</span>' +
                '<div class="qty">' +
                  '<button type="button" data-modal-dec aria-label="Quitar uno"' + (out ? ' disabled' : '') + '>' + icon('minus') + '</button>' +
                  '<span id="modalQty">1</span>' +
                  '<button type="button" data-modal-inc aria-label="Añadir uno"' + (out ? ' disabled' : '') + '>' + icon('plus') + '</button>' +
                '</div>' +
              '</div>' +
              buyBlock +
              cartBlock +
              '<span class="modal-secure">' + icon('shield') + ' Compra segura · Te atendemos por WhatsApp</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    lockBody();
    const closeBtn = $('.modal-close');
    if (closeBtn) closeBtn.focus();
    document.addEventListener('keydown', escCloseOnce);
  }

  function escCloseOnce(e) {
    if (e.key === 'Escape') {
      closeModals();
      document.removeEventListener('keydown', escCloseOnce);
    }
  }

  function updateModalQty() {
    const el = $('#modalQty');
    if (el) el.textContent = modalQty;
    const p = productById(modalProductId);
    const btn = $('[data-modal-buy]');
    if (btn && p) {
      btn.innerHTML = icon('whatsapp') + ' Pedir por WhatsApp · ' + price(Number(p.price) * modalQty);
    }
  }

  /* ---------- Carrito ---------- */
  function addToCart(id, qty) {
    const p = availableById(id);
    if (!p) { toast('Este perfume está agotado.', true); return; }
    const max = E.availableQty(p);
    const current = Number(cart[id]) || 0;
    const next = Math.min(max, current + (qty || 1));
    cart[id] = next;
    saveCart();
    toast(next < current + (qty || 1)
      ? 'Solo quedan ' + max + ' unidades de ' + p.name
      : 'Añadido al carrito · ' + p.name);
    if ($('#drawerRoot .drawer')) closeDrawers();
  }

  function getItemQty(id) { return Math.max(1, Number(cart[id]) || 1); }

  function cartDrawerHtml() {
    const items = cartEntries();
    if (!items.length) {
      return '' +
        '<div class="drawer-empty">' + icon('bag') + '<p>Tu carrito está vacío. Encuentra tu próxima fragancia.</p><button class="btn btn-dark btn-sm" type="button" data-close-drawer>Explorar perfumes</button></div>';
    }
    const rows = items.map(function (it) {
      const p = it.product;
      return '' +
        '<div class="cart-item" data-cart-row="' + esc(p.id) + '">' +
          '<div class="cart-thumb"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></div>' +
          '<div class="cart-info">' +
            '<span class="brand">' + esc(p.brand) + '</span>' +
            '<h3>' + esc(p.name) + '</h3>' +
            '<div class="cart-meta">' +
              '<div class="qty">' +
                '<button type="button" data-cart-dec="' + esc(p.id) + '" aria-label="Quitar uno">' + icon('minus') + '</button>' +
                '<span data-cart-qty>' + it.qty + '</span>' +
                '<button type="button" data-cart-inc="' + esc(p.id) + '" aria-label="Añadir uno">' + icon('plus') + '</button>' +
              '</div>' +
              '<span class="cart-price" data-cart-line>' + price(Number(p.price) * it.qty) + '</span>' +
            '</div>' +
          '</div>' +
          '<button class="cart-remove" type="button" data-cart-remove="' + esc(p.id) + '" aria-label="Eliminar del carrito">' + icon('trash') + '</button>' +
        '</div>';
    }).join('');

    const total = cartTotal();
    return '' +
      '<div class="drawer-body"><div class="cart-items">' + rows + '</div></div>' +
      '<div class="drawer-foot">' +
        '<div class="cart-summary">' +
          '<div class="cart-summary-row"><span>Subtotal</span><span>' + price(total) + '</span></div>' +
          '<div class="cart-summary-row"><span>Envío</span><span>Gratis</span></div>' +
          '<div class="cart-summary-row total"><span>Total</span><span data-cart-total>' + price(total) + '</span></div>' +
        '</div>' +
        '<button class="btn btn-wa btn-block" type="button" data-checkout>' + icon('whatsapp') + ' Finalizar por WhatsApp</button>' +
        '<p class="cart-note">Coordinamos pago y envío por WhatsApp. Pago Móvil, Binance o Zelle.</p>' +
      '</div>';
  }

  function refreshCartDrawer() {
    const drawer = $('#cartDrawer');
    if (!drawer) return;
    drawer.innerHTML =
      '<div class="drawer-head"><h2>Tu carrito <span style="color:var(--muted);font-weight:500">(' + cartCount() + ')</span></h2>' +
      '<button class="icon-btn" type="button" data-close-drawer aria-label="Cerrar">' + icon('close') + '</button></div>' +
      cartDrawerHtml();
  }

  function openCart() {
    closeDrawers();
    closeModals();
    closeSearch();
    $('#drawerRoot').innerHTML =
      '<div class="overlay" data-close-drawer></div>' +
      '<aside class="drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-label="Carrito de compras">' +
        '<div class="drawer-head"><h2>Tu carrito <span style="color:var(--muted);font-weight:500">(' + cartCount() + ')</span></h2>' +
        '<button class="icon-btn" type="button" data-close-drawer aria-label="Cerrar">' + icon('close') + '</button></div>' +
        cartDrawerHtml() +
      '</aside>';
    lockBody();
    const c = $('#cartDrawer [data-close-drawer]');
    if (c) c.focus();
  }

  function changeCartQty(id, delta) {
    if (!cart[id]) return;
    const p = availableById(id);
    const max = p ? E.availableQty(p) : 0;
    cart[id] = Math.min(max, Number(cart[id]) + delta);
    if (cart[id] <= 0) delete cart[id];
    if (p && delta > 0 && Number(cart[id]) === max) toast('Alcanzaste el stock disponible de ' + p.name);
    saveCart();
    refreshCartDrawer();
  }

  function removeFromCart(id) {
    delete cart[id];
    saveCart();
    refreshCartDrawer();
  }

  function checkout() {
    const items = cartEntries();
    if (!items.length) { toast('Tu carrito está vacío.', true); return; }
    const lines = items.map(function (it) {
      return '• ' + it.product.name + ' · ' + it.product.brand + ' × ' + it.qty + ' — ' + price(Number(it.product.price) * it.qty);
    }).join('\n');
    const text = 'Hola ' + config.branding.storeName + ' 👋 Quiero pedir:\n\n' + lines +
      '\n\nTotal: ' + price(cartTotal()) + '\n\n¿Está disponible?';
    whatsappFor(text);
  }

  /* ---------- Favoritos ---------- */
  function toggleFavorite(id) {
    const idx = favorites.indexOf(id);
    if (idx === -1) {
      favorites.push(id);
      toast('Guardado en favoritos');
    } else {
      favorites.splice(idx, 1);
      toast('Eliminado de favoritos');
    }
    saveFavorites();
    $$('[data-fav]').forEach(function (btn) {
      if (btn.getAttribute('data-fav') === id) {
        const active = favorites.indexOf(id) !== -1;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
    });
    if ($('#favoritesDrawer')) openFavorites(true);
  }

  function openFavorites(refreshOnly) {
    const items = favorites.map(availableById).filter(Boolean);
    if (!refreshOnly) {
      closeDrawers();
      closeModals();
      closeSearch();
    }
    const body = !items.length
      ? '<div class="drawer-empty">' + icon('heart') + '<p>Aún no tienes favoritos. Toca el corazón en el perfume que te guste.</p><button class="btn btn-dark btn-sm" type="button" data-close-drawer>Explorar perfumes</button></div>'
      : '<div class="drawer-body">' + items.map(function (p) {
          return '' +
            '<div class="fav-item">' +
              '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '">' +
              '<div class="fav-item-info"><h3>' + esc(p.name) + '</h3><p>' + esc(p.brand) + ' · ' + price(p.price) + '</p></div>' +
              '<button class="btn btn-dark" type="button" data-buy="' + esc(p.id) + '">' + icon('whatsapp') + ' Pedir</button>' +
              '<button class="cart-remove" type="button" data-fav="' + esc(p.id) + '" aria-label="Quitar de favoritos">' + icon('close') + '</button>' +
            '</div>';
        }).join('') + '</div>';

    $('#drawerRoot').innerHTML =
      '<div class="overlay" data-close-drawer></div>' +
      '<aside class="drawer" id="favoritesDrawer" role="dialog" aria-modal="true" aria-label="Favoritos">' +
        '<div class="drawer-head"><h2>Favoritos (' + items.length + ')</h2>' +
        '<button class="icon-btn" type="button" data-close-drawer aria-label="Cerrar">' + icon('close') + '</button></div>' +
        body +
      '</aside>';
    if (!refreshOnly) lockBody();
  }

  function closeDrawers() {
    $('#drawerRoot').innerHTML = '';
    unlockBody();
  }

  /* ---------- Compra directa ---------- */
  function buyProduct(id, qty) {
    const p = availableById(id);
    if (!p) {
      toast('Este perfume está agotado.', true);
      return;
    }
    if (!config.sections.buyButtons) {
      addToCart(id, qty || 1);
      return;
    }
    const text = E.fillMessage(config.whatsapp.message, config, p, qty || 1);
    whatsappFor(text);
  }

  /* ---------- Búsqueda ---------- */
  function closeSearch() {
    const el = $('#searchOverlay');
    if (el) el.remove();
    searchOverlayOpen = false;
    unlockBody();
  }

  function searchProducts(q) {
    const query = normalizeText(q).trim();
    if (!query) return [];
    return visibleProducts().filter(function (p) {
      return normalizeText([p.name, p.brand, p.category, p.description, p.size].join(' ')).indexOf(query) !== -1;
    });
  }

  function searchResultsHtml(q) {
    const results = searchProducts(q);
    if (!q.trim()) {
      return '<div class="search-count">Búsquedas populares</div>' +
        '<div class="search-suggestions">' +
          E.CATEGORIES.map(function (c) { return '<button class="chip" type="button" data-search-chip="' + esc(c.label) + '">' + esc(c.label) + '</button>'; }).join('') +
          ['Lattafa', 'Armaf', 'Vainilla', 'Unisex'].map(function (s) { return '<button class="chip" type="button" data-search-chip="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') +
        '</div>' +
        '<div class="search-count" style="margin-top:24px">Más buscados</div>' +
        '<div class="search-results">' + visibleProducts().slice(0, 4).map(productCard).join('') + '</div>';
    }
    if (!results.length) {
      return '<div class="search-empty">No encontramos “' + esc(q) + '”. Prueba con otra marca, categoría o nota.</div>';
    }
    return '<div class="search-count">' + results.length + ' resultado' + (results.length === 1 ? '' : 's') + ' para “' + esc(q) + '”</div>' +
      '<div class="search-results">' + results.map(productCard).join('') + '</div>';
  }

  function openSearch(query) {
    if (!config.sections.search) return;
    closeModals();
    closeDrawers();
    if (!searchOverlayOpen) {
      $('#searchOverlay') && $('#searchOverlay').remove();
      const wrap = document.createElement('div');
      wrap.className = 'search-overlay';
      wrap.id = 'searchOverlay';
      wrap.innerHTML = '' +
        '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Buscar perfumes">' +
          '<div class="search-panel-head">' +
            icon('search') +
            '<input type="search" id="globalSearch" placeholder="Busca por perfume, marca o categoría..." autocomplete="off" aria-label="Buscar">' +
            '<button class="icon-btn" type="button" data-close-search aria-label="Cerrar búsqueda" style="color:var(--ink)">' + icon('close') + '</button>' +
          '</div>' +
          '<div class="search-panel-body" id="searchBody"></div>' +
        '</div>';
      document.body.appendChild(wrap);
      searchOverlayOpen = true;
      lockBody();
      const input = $('#globalSearch');
      input.value = query || '';
      const body = $('#searchBody');
      body.innerHTML = searchResultsHtml(input.value);
      input.addEventListener('input', function () { body.innerHTML = searchResultsHtml(input.value); });
      setTimeout(function () { input.focus(); }, 40);
    } else if (typeof query === 'string') {
      const input = $('#globalSearch');
      input.value = query;
      $('#searchBody').innerHTML = searchResultsHtml(query);
    }
  }

  /* ---------- Modal informativo ---------- */
  function openInfo(type) {
    const b = config.branding;
    const c = config.contact;
    const phone = E.prettyPhone(config.whatsapp.phone);
    const data = {
      envios: {
        kicker: 'Logística',
        title: 'Envíos y entregas',
        body: '<p>Hacemos envíos <strong>gratis a toda Venezuela</strong> con guía de seguimiento. Los pedidos se despachan entre 24 y 72 horas hábiles después de confirmar el pago.</p><p>En Caracas coordinamos entregas personales. Para el interior, trabajamos con las principales empresas de encomiendas del país.</p><p>Cada perfume viaja protegido y sellado. Si tu pedido llega con algún inconveniente, escríbenos y lo resolvemos.</p>',
        cta: 'Consultar mi envío'
      },
      pagos: {
        kicker: 'Pagos',
        title: 'Métodos de pago',
        body: '<p>Aceptamos <strong>Pago Móvil</strong>, transferencia bancaria, <strong>Binance (USDT)</strong> y Zelle. El precio de la tienda está expresado en dólares; al confirmar te pasamos la tasa del día.</p><p>El pedido se coordina por WhatsApp: eliges tus fragancias, confirmas disponibilidad y te enviamos los datos de pago.</p>',
        cta: 'Coordinar mi pago'
      },
      nosotros: {
        kicker: 'Nuestra historia',
        title: 'Sobre ' + b.storeName,
        body: '<p><strong>' + esc(b.storeName) + '</strong> nació para acercar la perfumería árabe y de diseñador a toda Venezuela, con productos 100% originales y asesoría real para encontrar tu firma.</p><p>Seleccionamos cada fragancia pensando en fijación, calidad y precio. No vendemos réplicas: cada perfume llega sellado y con su empaque original.</p><p>Más que una tienda, somos tu perfume de confianza.</p>',
        cta: 'Hablar con un asesor'
      },
      privacidad: {
        kicker: 'Transparencia',
        title: 'Política de privacidad',
        body: '<p>Usamos tus datos únicamente para procesar tu pedido y coordinar la entrega. No compartimos tu información con terceros ajenos a la logística.</p><p>Esta tienda guarda su configuración en tu propio navegador (localStorage). No recopilamos datos de navegación ni usamos cookies publicitarias.</p><p>Para ejercer cualquier derecho sobre tus datos, escríbenos a <strong>' + esc(c.email || '') + '</strong>.</p>',
        cta: 'Escribirnos'
      }
    }[type];
    if (!data) return;
    closeModals();
    closeDrawers();
    $('#modalRoot').innerHTML = '' +
      '<div class="overlay" data-close-modal></div>' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="infoTitle">' +
        '<div class="modal-panel" style="grid-template-columns:1fr;max-width:620px">' +
          '<button class="modal-close" type="button" data-close-modal aria-label="Cerrar">' + icon('close') + '</button>' +
          '<div class="modal-body" style="padding:42px 38px">' +
            '<p class="eyebrow">' + esc(data.kicker) + '</p>' +
            '<h2 class="modal-title" id="infoTitle" style="margin-top:10px">' + esc(data.title) + '</h2>' +
            '<div class="modal-desc" style="display:grid;gap:12px">' + data.body + '</div>' +
            '<div style="margin-top:26px;display:flex;flex-wrap:wrap;gap:10px">' +
              '<button class="btn btn-wa" type="button" data-wholesale>' + icon('whatsapp') + ' ' + esc(data.cta) + '</button>' +
              '<button class="btn btn-outline" type="button" data-close-modal>Cerrar</button>' +
            '</div>' +
            (phone ? '<p class="modal-secure" style="justify-content:flex-start;margin-top:20px">' + icon('phone') + ' ' + esc(phone) + '</p>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
    lockBody();
  }

  /* ---------- Modales de administración secreta ---------- */
  function goAdmin() {
    window.location.href = 'admin.html';
  }

  /* ---------- Render completo ---------- */
  function renderAll() {
    E.applyTheme(config);
    renderAnnouncement();
    renderBlackFridayBanner();
    renderHeader();
    renderHero();
    renderCategories();
    renderOffer();
    renderProducts();
    renderScentAI();
    renderSelections();
    renderTestimonials();
    renderFooter();
    applySectionVisibility();
    updateCounts();
    observeReveals();
  }

  /* ---------- Reveal ---------- */
  let revealObserver = null;
  function observeReveals() {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $$('.reveal').forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    }
    $$('.reveal:not(.is-visible)').forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Eventos globales ---------- */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      const t = e.target;

      const fav = t.closest('[data-fav]');
      if (fav) {
        e.preventDefault();
        toggleFavorite(fav.getAttribute('data-fav'));
        return;
      }

      const buy = t.closest('[data-buy]');
      if (buy) {
        e.preventDefault();
        buyProduct(buy.getAttribute('data-buy'), 1);
        return;
      }

      const openEl = t.closest('[data-open]');
      if (openEl) {
        e.preventDefault();
        openProductModal(openEl.getAttribute('data-open'));
        return;
      }

      const modalBuy = t.closest('[data-modal-buy]');
      if (modalBuy) {
        e.preventDefault();
        buyProduct(modalBuy.getAttribute('data-modal-buy'), modalQty);
        return;
      }

      if (t.closest('[data-modal-inc]')) {
        const current = productById(modalProductId);
        const max = current ? Math.max(1, E.availableQty(current)) : 99;
        modalQty = Math.min(max, modalQty + 1);
        updateModalQty();
        return;
      }
      if (t.closest('[data-modal-dec]')) {
        modalQty = Math.max(1, modalQty - 1);
        updateModalQty();
        return;
      }

      const add = t.closest('[data-add-cart]');
      if (add) {
        e.preventDefault();
        addToCart(add.getAttribute('data-add-cart'), modalQty);
        return;
      }

      const inc = t.closest('[data-cart-inc]');
      if (inc) { changeCartQty(inc.getAttribute('data-cart-inc'), 1); return; }
      const dec = t.closest('[data-cart-dec]');
      if (dec) { changeCartQty(dec.getAttribute('data-cart-dec'), -1); return; }
      const rem = t.closest('[data-cart-remove]');
      if (rem) { removeFromCart(rem.getAttribute('data-cart-remove')); return; }
      if (t.closest('[data-checkout]')) { checkout(); return; }

      if (t.closest('[data-close-modal]')) { closeModals(); return; }
      if (t.closest('[data-close-drawer]')) { closeDrawers(); return; }
      if (t.closest('[data-close-search]') || t.id === 'searchOverlay') { closeSearch(); return; }

      const filter = t.closest('[data-filter]');
      if (filter) {
        activeCategory = filter.getAttribute('data-filter');
        renderProducts();
        return;
      }
      const filterLink = t.closest('[data-filter-link]');
      if (filterLink) {
        activeCategory = filterLink.getAttribute('data-filter-link');
        renderProducts();
        scrollToEl($('#perfumes'));
        return;
      }
      const catScroll = t.closest('[data-cat-scroll]');
      if (catScroll) {
        e.preventDefault();
        activeCategory = catScroll.getAttribute('data-cat-scroll');
        renderProducts();
        closeMobileMenu();
        scrollToEl($('#perfumes'));
        return;
      }
      const navCat = t.closest('[data-nav-cat]');
      if (navCat) {
        e.preventDefault();
        activeCategory = navCat.getAttribute('data-nav-cat');
        renderProducts();
        closeMobileMenu();
        scrollToEl($('#perfumes'));
        return;
      }
      if (t.closest('[data-nav-all]')) {
        activeCategory = 'Todos';
        renderProducts();
        closeMobileMenu();
        scrollToEl($('#perfumes'));
        return;
      }
      if (t.closest('[data-wholesale]')) {
        e.preventDefault();
        if (!E.normalizePhone(config.whatsapp.phone)) {
          toast('Configura el WhatsApp de la tienda en el panel.', true);
          return;
        }
        whatsappFor('Hola ' + config.branding.storeName + ' 👋 Quiero información sobre precios al mayor y disponibilidad. ¿Me ayudan?');
        return;
      }
      const searchChip = t.closest('[data-search-chip]');
      if (searchChip) {
        const input = $('#globalSearch');
        if (input) {
          input.value = searchChip.getAttribute('data-search-chip');
          $('#searchBody').innerHTML = searchResultsHtml(input.value);
          input.focus();
        }
        return;
      }
      const selection = t.closest('[data-selection]');
      if (selection) {
        selectionCategory = selection.getAttribute('data-selection');
        renderSelections();
        return;
      }
      if (t.closest('#writeReviewBtn') || t.closest('[data-review-open]')) { openReviewModal(); return; }
      const reviewStar = t.closest('[data-review-rating]');
      if (reviewStar) {
        reviewRating = Number(reviewStar.getAttribute('data-review-rating')) || 0;
        updateReviewStars();
        return;
      }
      if (t.closest('#rvSubmit')) { submitReview(); return; }

      const scentOption = t.closest('[data-scent-group]');
      if (scentOption) {
        const results = $('#scentResults');
        if (results) { results.hidden = true; results.classList.remove('is-visible'); }
        const group = scentOption.getAttribute('data-scent-group');
        const value = scentOption.getAttribute('data-scent-value');
        if (group === 'aroma') {
          const idx = scentPrefs.aroma.indexOf(value);
          if (idx === -1) scentPrefs.aroma.push(value);
          else scentPrefs.aroma.splice(idx, 1);
        } else {
          scentPrefs[group] = value;
        }
        renderScentAI();
        return;
      }
      if (t.closest('#scentRun')) { runScentMatch(); return; }
      if (t.closest('#scentReset')) { resetScentMatch(); return; }
      if (t.closest('[data-scent-advisor]')) {
        whatsappFor('Hola ' + config.branding.storeName + ' 👋 Scent AI me recomendó un perfil para ' +
          scentOptionLabel('gender', scentPrefs.gender) + ', con aroma ' +
          (aromaLabelsOf(scentPrefs).join(' + ') || 'Aroma') + ', para ' + scentOptionLabel('occasion', scentPrefs.occasion) +
          ', con proyección ' + scentOptionLabel('projection', scentPrefs.projection) +
          '. ¿Me ayudan a confirmar mi perfume ideal?');
        return;
      }
      const info = t.closest('[data-info]');
      if (info) {
        openInfo(info.getAttribute('data-info'));
        return;
      }

      if (t.closest('#showAllBtn') || t.closest('#allCategoriesBtn') || t.closest('#selectionsAllBtn')) {
        activeCategory = 'Todos';
        renderProducts();
        scrollToEl($('#perfumes'));
        return;
      }
      if (t.closest('#clearFilterBtn')) {
        activeCategory = 'Todos';
        renderProducts();
        return;
      }
      if (t.closest('#heroBestBtn')) {
        activeCategory = 'Todos';
        renderProducts();
        scrollToEl($('#perfumes'));
        return;
      }
      if (t.closest('#heroSearchBtn')) {
        if (config.sections.search) openSearch('');
        else { activeCategory = 'Todos'; scrollToEl($('#perfumes')); }
        return;
      }
      if (t.closest('#offerBtn')) {
        whatsappFor('Hola ' + config.branding.storeName + ' 👋 Quiero aprovechar el código SAAN10 en mi primera compra.');
        return;
      }
      if (t.closest('[data-decants]')) {
        whatsappFor('Hola, quiero solicitar la lista de decants disponibles');
        return;
      }
      if (t.closest('#searchBtn')) { openSearch(''); return; }
      if (t.closest('#favoritesBtn')) { openFavorites(false); return; }
      if (t.closest('#cartBtn')) { openCart(); return; }
      if (t.closest('#waFloat')) {
        whatsappFor('Hola ' + config.branding.storeName + ' 👋 Necesito ayuda para elegir un perfume. ¿Me asesoran?');
        return;
      }
      if (t.closest('#menuBtn')) { openMobileMenu(); return; }
      if (t.closest('#mobileClose') || t.id === 'mobileMenu') { closeMobileMenu(); return; }
      if (t.closest('#brandHome')) {
        e.preventDefault();
        logoClicks += 1;
        clearTimeout(logoTimer);
        logoTimer = setTimeout(function () { logoClicks = 0; }, 2600);
        if (logoClicks >= 7) { logoClicks = 0; goAdmin(); return; }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    });

    const searchForm = $('#searchBar');
    if (searchForm) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        openSearch($('#searchInput').value);
      });
      $('#searchInput').addEventListener('focus', function () {
        if (config.sections.search) {
          openSearch($('#searchInput').value);
          $('#searchInput').blur();
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('#searchOverlay')) closeSearch();
        else if ($('#drawerRoot').children.length) closeDrawers();
        else if ($('#modalRoot').children.length) closeModals();
        else if (!$('#mobileMenu').hidden) closeMobileMenu();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        goAdmin();
      }
    });

    window.addEventListener('scroll', function () {
      const header = $('#siteHeader');
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
    }, { passive: true });

    /* La tienda pública ya no escucha localStorage: se sincroniza en vivo
       con Firestore mediante onSnapshot. */

    /* El nombre de la tienda se refleja al instante mientras se escribe en el panel. */
    try {
      const live = new BroadcastChannel(E.LIVE_CHANNEL);
      live.onmessage = function (event) {
        const data = event.data;
        if (data && data.type === 'brandName' && typeof data.name === 'string') {
          config.branding.storeName = data.name;
          renderHeader();
          renderFooter();
          document.title = (data.name || 'SAAN') + ' · Perfumería 100% original';
        }
        if (data && data.type === 'theme' && data.branding) {
          config.branding = Object.assign({}, config.branding, data.branding);
          E.applyTheme(config);
          renderHeader();
          renderFooter();
        }
      };
    } catch (e) { /* Sin BroadcastChannel, se usa el evento storage al autoguardar. */ }
  }

  function openMobileMenu() {
    const menu = $('#mobileMenu');
    menu.hidden = false;
    $('#menuBtn').setAttribute('aria-expanded', 'true');
    lockBody();
  }
  function closeMobileMenu() {
    const menu = $('#mobileMenu');
    if (!menu) return;
    menu.hidden = true;
    const btn = $('#menuBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    unlockBody();
  }

  /* ---------- Sincronización con Firestore ---------- */
  function applyRemote(remote) {
    config = E.mergeCloudConfig(config, remote);
    Object.keys(cart).forEach(function (id) {
      if (!availableById(id)) delete cart[id];
    });
    saveCart();
    try {
      renderAll();
    } catch (err) {
      // Un fallo de render no debe romper el listener ni pasar en silencio.
      console.error('SAAN: no se pudo renderizar la tienda.', err);
      toast('No se pudo actualizar la tienda. Recarga la página.', true);
    }
  }

  function bindCloudStore() {
    if (!window.SAANFirestore || !window.SAANFirestore.configured()) return;
    window.SAANFirestore.watchStore(function (remote) {
      applyRemote(remote);
      E.writeStoreCache(remote);
      document.body.classList.remove('boot');
    }, function (err) {
      console.warn('Firestore no disponible:', err);
      // Primera visita sin caché y sin conexión: revelamos los valores por
      // defecto para no dejar la página en blanco.
      if (document.body.classList.contains('boot')) {
        renderAll();
        document.body.classList.remove('boot');
      }
      toast('No se pudo conectar con Firestore. Revisa tu conexión.', true);
    }, { reviewsApprovedOnly: true });
  }

  /* ---------- Inicio ---------- */
  function init() {
    $$('[data-icon]').forEach(function (el) {
      const key = el.getAttribute('data-icon');
      if (E.ICONS[key]) el.innerHTML = E.ICONS[key];
    });

    // La caché local solo conserva el tema/marca (colores y textos) para evitar
    // el parpadeo. Perfumes, inventario y reseñas llegan siempre desde Firestore
    // (con su persistencia nativa) para no desincronizarse.
    var cached = E.readStoreCache();
    if (cached) {
      config = E.mergeCloudConfig(E.defaultConfig(), {
        config: cached.config || {},
        products: [],
        reviews: []
      });
      E.applyTheme(config);
    }

    bindEvents();
    bindCloudStore();

    // Seguridad: si Firestore no responde (primera visita sin conexión),
    // revelamos la tienda con los valores por defecto en lugar de dejarla
    // en blanco.
    setTimeout(function () {
      if (document.body.classList.contains('boot')) {
        renderAll();
        document.body.classList.remove('boot');
      }
    }, 5000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
