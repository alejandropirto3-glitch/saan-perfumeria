/* ============================================================
   SAAN · Panel de administración
   ============================================================ */
(function () {
  'use strict';

  const E = window.SAAN;
  const $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  const $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  const FB = (window.SAANFirebase && window.SAANFirebase.auth) || null;

  let config = E.loadConfig();
  let activeTab = 'branding';
  let stockFilter = 'all';
  let productQuery = '';
  let saveTimer = null;
  let editingId = null;
  let quickDiscountId = null;
  let draftImage = '';
  let confirmAction = null;
  let modalKeyHandler = null;
  let storeStarted = false;

  const TAB_TITLES = {
    branding: 'Identidad y marca',
    products: 'Perfumes',
    inventory: 'Inventario',
    reviews: 'Reseñas',
    categories: 'Categorías',
    sections: 'Secciones',
    blackfriday: 'Black Friday',
    whatsapp: 'WhatsApp',
    backup: 'Respaldo'
  };

  const THEME_COLOR_DEFAULTS = {
    backgroundColor: '#FFFFFF',
    cardColor: '#FFFFFF',
    textColor: '#0A0A0A',
    accentColor: '#0A0A0A'
  };

  const THEME_MODES = {
    light: { label: 'Claro', backgroundColor: '#FFFFFF', cardColor: '#FFFFFF', textColor: '#0A0A0A', accentColor: '#0A0A0A' },
    cream: { label: 'Crema', backgroundColor: '#F4EFE6', cardColor: '#FFFDF8', textColor: '#1E1A14', accentColor: '#8A5A2B' },
    dark: { label: 'Oscuro', backgroundColor: '#0D0D0C', cardColor: '#181816', textColor: '#F5F2EC', accentColor: '#D8C3A8' }
  };

  const SECTION_META = [
    { key: 'announcement', group: 'top', title: 'Barra de anuncio', desc: 'La franja superior con el mensaje de envío gratis.', tag: 'Superior' },
    { key: 'search', group: 'top', title: 'Buscador', desc: 'Barra de búsqueda bajo la portada e icono de lupa en el menú.', tag: 'Navegación' },
    { key: 'categories', group: 'top', title: 'Explorar por categoría', desc: 'Las seis tarjetas de categorías con imagen y accesos.', tag: 'Portada' },
    { key: 'scentAI', group: 'content', title: 'Scent AI · recomendador', desc: 'Widget Beta que cruza aroma, ocasión y proyección con el catálogo.', tag: 'IA' },
    { key: 'offerBanner', group: 'content', title: 'Banner de ofertas', desc: 'Franja con el código de descuento y botón de WhatsApp.', tag: 'Ofertas' },
    { key: 'bestsellers', group: 'content', title: 'Más vendidos / catálogo', desc: 'La cuadrícula principal de perfumes con filtros.', tag: 'Catálogo' },
    { key: 'selections', group: 'content', title: 'Selecciones SAAN', desc: 'Bloque con pestañas por categoría y productos destacados.', tag: 'Curaduría' },
    { key: 'notes', group: 'content', title: 'Cómo se despliega una fragancia', desc: 'Las tres etapas del perfume: salida, corazón y fondo.', tag: 'Educativo' },
    { key: 'testimonials', group: 'content', title: 'Reseñas de clientes', desc: 'Muestra únicamente las reseñas aprobadas desde el panel.', tag: 'Confianza' },
    { key: 'whatsappFloat', group: 'actions', title: 'Botón flotante de WhatsApp', desc: 'Botón verde fijo en la esquina inferior derecha.', tag: 'Conversión' },
    { key: 'buyButtons', group: 'actions', title: 'Botones de compra por WhatsApp', desc: 'Botones “Pedir” en tarjetas, ficha de producto y Scent AI.', tag: 'Conversión' },
    { key: 'favorites', group: 'actions', title: 'Favoritos', desc: 'Corazones para guardar perfumes y acceso en el menú.', tag: 'Cliente' }
  ];

  /* ---------- Helpers ---------- */
  function icon(name) { return '<span data-icon>' + (E.ICONS[name] || '') + '</span>'; }
  function esc(v) { return E.escapeHtml(v); }

  function getPath(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : '';
    }, obj);
  }

  function setPath(obj, path, value) {
    const parts = path.split('.');
    let target = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!target[parts[i]] || typeof target[parts[i]] !== 'object') target[parts[i]] = {};
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;
  }

  function toast(message, isError) {
    const wrap = $('#adToastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'ad-toast' + (isError ? ' is-error' : '');
    el.innerHTML = icon(isError ? 'close' : 'check') + '<span>' + esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }

  function logoMarkup(forceInvert) {
    const b = config.branding;
    const hasLogo = b.logo && String(b.logo).trim();
    if (!hasLogo) return '<span class="brand-text">' + esc(b.storeName || 'SAAN') + '</span>';
    const isDefault = b.logo === 'assets/img/logo-wordmark.png' || b.logo === 'assets/img/logo.webp';
    if (isDefault && String(b.storeName || '').trim().toUpperCase() !== 'SAAN') {
      return '<span class="brand-text">' + esc(b.storeName) + '</span>';
    }
    const filter = isDefault && E.isLight(b.primaryColor) ? ' style="filter:brightness(0)"' : '';
    return '<img src="' + esc(b.logo) + '" alt="' + esc(b.storeName || 'SAAN') + '"' + filter + '>';
  }

  function normalizeHex(value) {
    let v = String(value || '').trim();
    if (!v) return null;
    if (v.charAt(0) !== '#') v = '#' + v;
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return null;
    return v.toUpperCase();
  }

  function prettyDate(date) {
    if (!date) return 'Aún no guardado';
    return date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' · ' + date.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- Sesión (Firebase Auth) ---------- */
  function loginError(message) {
    const err = $('#loginError');
    if (err) { err.textContent = message; err.hidden = false; }
  }

  function clearLoginError() {
    const err = $('#loginError');
    if (err) err.hidden = true;
  }

  function setLoginBusy(busy) {
    const btn = $('#loginSubmit');
    if (!btn) return;
    btn.disabled = busy;
    btn.innerHTML = busy
      ? 'Verificando…'
      : 'Entrar al panel <span class="btn-ad-ico">' + (E.ICONS.arrow || '') + '</span>';
  }

  function authErrorMessage(error) {
    if (!error) return 'No se pudo iniciar sesión.';
    if (error.message === 'not_configured' || error.code === 'not_configured') {
      return 'Firebase aún no está configurado. Completa js/firebase-config.js con las credenciales de tu proyecto.';
    }
    if (String(error.code || '').indexOf('auth/api-key-not-valid') === 0) {
      return 'Firebase Authentication rechazó la API key. En Google Cloud habilita Identity Toolkit API y permite esta key para Authentication y Firestore.';
    }
    switch (error.code) {
      case 'auth/invalid-email': return 'El correo no es válido.';
      case 'auth/user-not-found': return 'No existe una cuenta con ese correo.';
      case 'auth/wrong-password':
      case 'auth/invalid-credential': return 'Contraseña incorrecta.';
      case 'auth/too-many-requests': return 'Demasiados intentos. Espera un momento y vuelve a intentarlo.';
      case 'auth/network-request-failed': return 'No se pudo conectar con Firebase. Revisa tu conexión.';
      default: return error.message || 'No se pudo iniciar sesión.';
    }
  }

  function showLogin() {
    $('#adminApp').hidden = true;
    $('#loginView').hidden = false;
    $('#loginPassword').value = '';
    if (FB && !FB.configured()) {
      loginError('Firebase no está configurado. Abre js/firebase-config.js y pega tus credenciales.');
      const btn = $('#loginSubmit');
      if (btn) btn.disabled = true;
    } else {
      clearLoginError();
      const btn = $('#loginSubmit');
      if (btn) btn.disabled = false;
      setTimeout(function () { const email = $('#loginEmail'); if (email) email.focus(); }, 120);
    }
  }

  function enterApp(user) {
    config = E.loadConfig();
    const email = $('#adminUserEmail');
    if (email && user) email.textContent = user.email || '—';
    showApp();
    startStoreSync();
    toast('Bienvenido al panel de ' + config.branding.storeName);
  }

  function startStoreSync() {
    // La sincronización arranca solo con sesión de administrador válida: la
    // colección de reseñas requiere el claim "admin". Si el watchStore se lanza
    // antes de autenticar, esa consulta falla y el panel queda sin productos.
    if (storeStarted || !window.SAANFirestore || !window.SAANFirestore.configured()) return;
    storeStarted = true;
    window.SAANFirestore.watchStore(function (remote) {
      config = E.mergeCloudConfig(config, remote);
      E.applyTheme(config);
      renderEverything();
      switchTab(activeTab);
    }, function (err) {
      console.warn('Firestore no disponible:', err);
    }, { reviewsApprovedOnly: false });
  }

  function showApp() {
    $('#loginView').hidden = true;
    $('#adminApp').hidden = false;
    E.applyTheme(config);
    renderEverything();
    switchTab(activeTab);
  }

  function verifyAdmin(user) {
    if (!FB) { loginError('El SDK de Firebase no se cargó. Revisa la conexión a internet.'); return; }
    FB.isAdmin(user).then(function (admin) {
      if (admin) {
        enterApp(user);
      } else {
        FB.signOut().then(function () {
          showLogin();
          loginError('Tu cuenta no tiene permisos de administrador. Asigna el custom claim "admin" en Firebase.');
        });
      }
    }).catch(function () {
      loginError('No se pudo verificar el permiso de administrador.');
    });
  }

  function handleLogin(e) {
    e.preventDefault();
    clearLoginError();
    if (!FB || !FB.configured()) {
      loginError('Firebase no está configurado. Completa js/firebase-config.js.');
      return;
    }
    if (!window.firebase) {
      loginError('No se pudo cargar el SDK de Firebase. Revisa tu conexión a internet.');
      return;
    }
    const email = $('#loginEmail').value.trim();
    const password = $('#loginPassword').value;
    if (!email || !password) {
      loginError('Escribe tu correo y contraseña.');
      return;
    }
    setLoginBusy(true);
    FB.signIn(email, password).then(function (credential) {
      setLoginBusy(false);
      verifyAdmin(credential.user);
    }).catch(function (error) {
      setLoginBusy(false);
      loginError(authErrorMessage(error));
      const view = $('#loginView');
      if (view) {
        view.classList.remove('is-error');
        void view.offsetWidth;
        view.classList.add('is-error');
      }
    });
  }

  function logout() {
    document.body.classList.remove('sidebar-open');
    const done = function () { showLogin(); toast('Sesión cerrada'); };
    if (FB) {
      FB.signOut().then(done).catch(done);
    } else {
      done();
    }
  }

  /* ---------- Navegación ---------- */
  function switchTab(tab) {
    if (!TAB_TITLES[tab]) tab = 'branding';
    activeTab = tab;
    $$('.ad-nav-item').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-tab') === tab);
    });
    $$('.ad-panel').forEach(function (panel) {
      const active = panel.getAttribute('data-panel') === tab;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    $('#breadcrumb').textContent = TAB_TITLES[tab];
    $('#pageTitle').textContent = TAB_TITLES[tab];
    document.title = TAB_TITLES[tab] + ' · Panel SAAN';
    document.body.classList.remove('sidebar-open');
    if (tab === 'products') renderProductList();
    if (tab === 'inventory') renderInventory();
    if (tab === 'reviews') renderReviews();
    if (tab === 'categories') renderCategoryImageAdmin();
    if (tab === 'sections') renderSections();
    if (tab === 'blackfriday') renderBlackFriday();
    if (tab === 'whatsapp') renderWhatsappPanel();
    if (tab === 'backup') renderStats();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Guardado ---------- */
  function setSaveStatus(state, date) {
    const wrap = $('#saveStatus');
    const text = $('#saveStatusText');
    if (!wrap || !text) return;
    wrap.classList.toggle('is-saving', state === 'saving');
    if (state === 'saving') {
      text.textContent = 'Guardando cambios…';
    } else if (state === 'saved') {
      const d = date || new Date();
      text.textContent = 'Guardado a las ' + d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
    } else if (state === 'error') {
      text.textContent = 'No se pudo guardar · revisa el espacio';
    } else {
      text.textContent = 'Guardado automático activo';
    }
  }

  function scheduleSave() {
    setSaveStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveNow(true); }, 550);
  }

  function saveNow(silent) {
    clearTimeout(saveTimer);
    try {
      E.saveConfig(config);
      E.cloudSaveStore(config).catch(function () { /* sin conexión con Firestore */ });
      setSaveStatus('saved');
      renderStats();
      if (!silent) toast('Configuración guardada correctamente');
      return true;
    } catch (err) {
      console.error(err);
      setSaveStatus('error');
      toast('No hay espacio suficiente en el navegador. Exporta un respaldo y elimina imágenes pesadas.', true);
      return false;
    }
  }

  /* ---------- Identidad ---------- */
  function renderThemeColorInputs() {
    Object.keys(THEME_COLOR_DEFAULTS).forEach(function (key) {
      const hex = normalizeHex(config.branding[key]) || THEME_COLOR_DEFAULTS[key];
      const picker = $('[data-color-input="' + key + '"]');
      const field = $('[data-color-hex="' + key + '"]');
      if (picker) picker.value = hex.toLowerCase();
      if (field) field.value = hex;
    });
  }

  function renderThemeChoices() {
    const colors = {
      backgroundColor: normalizeHex(config.branding.backgroundColor) || THEME_COLOR_DEFAULTS.backgroundColor,
      cardColor: normalizeHex(config.branding.cardColor) || THEME_COLOR_DEFAULTS.cardColor,
      textColor: normalizeHex(config.branding.textColor) || THEME_COLOR_DEFAULTS.textColor,
      accentColor: normalizeHex(config.branding.accentColor) || THEME_COLOR_DEFAULTS.accentColor
    };
    const activeMode = Object.keys(THEME_MODES).find(function (key) {
      const m = THEME_MODES[key];
      return normalizeHex(m.backgroundColor) === colors.backgroundColor &&
        normalizeHex(m.cardColor) === colors.cardColor &&
        normalizeHex(m.textColor) === colors.textColor &&
        normalizeHex(m.accentColor) === colors.accentColor;
    });
    $$('[data-color-mode]').forEach(function (btn) {
      const active = btn.getAttribute('data-color-mode') === activeMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const font = config.branding.fontStyle || 'modern';
    $$('[data-font-style]').forEach(function (btn) {
      const active = btn.getAttribute('data-font-style') === font;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const corner = config.branding.cornerStyle || 'soft';
    $$('[data-corner-style]').forEach(function (btn) {
      const active = btn.getAttribute('data-corner-style') === corner;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function renderThemeControls() {
    renderThemeColorInputs();
    renderThemeChoices();
  }

  function renderBrandingForm() {
    $$('[data-bind]').forEach(function (el) {
      const path = el.getAttribute('data-bind');
      el.value = getPath(config, path);
    });
    const color = config.branding.primaryColor || '#0A0A0A';
    $('#colorPicker').value = color.toLowerCase();
    $('#colorHex').value = color.toUpperCase();
    $$('.preset').forEach(function (p) {
      p.classList.toggle('is-active', normalizeHex(p.getAttribute('data-color')) === normalizeHex(color));
    });
    renderThemeControls();
    renderLogoSurfaces();
    renderBrandingPreview();
  }

  function setThemeColor(key, value) {
    const hex = normalizeHex(value);
    if (!hex) return;
    config.branding[key] = hex;
    E.applyTheme(config);
    E.broadcastTheme(config.branding);
    renderThemeColorInputs();
    renderThemeChoices();
    renderBrandingPreview();
    scheduleSave();
  }

  function applyThemeMode(mode) {
    const preset = THEME_MODES[mode];
    if (!preset) return;
    Object.keys(THEME_COLOR_DEFAULTS).forEach(function (key) {
      if (preset[key]) config.branding[key] = preset[key];
    });
    E.applyTheme(config);
    E.broadcastTheme(config.branding);
    renderThemeControls();
    renderBrandingPreview();
    scheduleSave();
    toast('Modo ' + preset.label.toLowerCase() + ' aplicado');
  }

  function setFontStyle(style) {
    if (['elegant', 'modern', 'minimal'].indexOf(style) === -1) return;
    config.branding.fontStyle = style;
    E.applyTheme(config);
    E.broadcastTheme(config.branding);
    renderThemeChoices();
    renderBrandingPreview();
    scheduleSave();
  }

  function setCornerStyle(style) {
    if (['square', 'soft', 'pill'].indexOf(style) === -1) return;
    config.branding.cornerStyle = style;
    E.applyTheme(config);
    E.broadcastTheme(config.branding);
    renderThemeChoices();
    renderBrandingPreview();
    scheduleSave();
  }

  function renderLogoSurfaces() {
    const b = config.branding;
    // Fondo oscuro para el logo de la barra lateral y del login
    const preview = $('#logoPreview');
    preview.innerHTML = logoMarkup(false);
    preview.style.background = b.primaryColor || '#0A0A0A';
    $('#sideLogo').innerHTML = logoMarkup(true);
    $('#loginLogo').innerHTML = logoMarkup(true);
    $('#loginStoreName').textContent = b.storeName || 'SAAN';
    $('#miniLogo').innerHTML = logoMarkup(false);

    const logoDelete = $('#logoDelete');
    if (logoDelete) logoDelete.disabled = !(b.logo && String(b.logo).trim());

    const heroPreview = $('#heroImagePreview');
    if (heroPreview) {
      heroPreview.innerHTML = b.heroImage
        ? '<img src="' + esc(b.heroImage) + '" alt="Portada">'
        : '<span class="hero-empty">Sin portada</span>';
    }
    const heroDelete = $('#heroImageDelete');
    if (heroDelete) heroDelete.disabled = !(b.heroImage || b.heroImageMobile);
  }

  function renderBrandingPreview() {
    const b = config.branding;
    $('#miniAnnounce').textContent = b.announcement || '';
    $('#miniAnnounce').style.display = config.sections.announcement ? '' : 'none';
    $('#miniKicker').textContent = b.heroKicker || '';
    $('#miniTitle').innerHTML = esc(b.heroTitle || '').replace(/\n/g, '<br>');
    $('#miniSubtitle').textContent = b.heroSubtitle || '';
    $('#miniBtn').textContent = 'Encuentra el tuyo →';
    const hero = $('.mini-hero');
    if (hero) {
      hero.style.backgroundImage = b.heroImage ? 'url("' + b.heroImage + '")' : 'none';
    }
  }

  function setBrandColor(value) {
    const hex = normalizeHex(value);
    if (!hex) return;
    config.branding.primaryColor = hex;
    E.applyTheme(config);
    E.broadcastTheme(config.branding);
    $('#colorPicker').value = hex.toLowerCase();
    $('#colorHex').value = hex;
    $$('.preset').forEach(function (p) {
      p.classList.toggle('is-active', normalizeHex(p.getAttribute('data-color')) === hex);
    });
    renderLogoSurfaces();
    renderBrandingPreview();
    renderWhatsappPanel();
    scheduleSave();
  }

  /* ---------- Perfumes ---------- */
  function renderProductList() {
    const q = productQuery.trim().toLowerCase();
    const list = config.products.filter(function (p) {
      const matchQ = !q || [p.name, p.brand, p.category].join(' ').toLowerCase().indexOf(q) !== -1;
      const qty = E.availableQty(p);
      const matchStock = stockFilter === 'all' || (stockFilter === 'in' ? qty > 0 : qty <= 0);
      return matchQ && matchStock;
    });

    $('#navProductCount').textContent = config.products.length;
    $('#statProducts').textContent = config.products.length;

    $('#adminProductList').innerHTML = list.map(function (p) {
      const qty = E.availableQty(p);
      const out = qty <= 0;
      const low = qty > 0 && qty < 3;
      const enabled = p.enabled !== false;
      const promo = E.promoInfo(p);
      return '' +
        '<div class="admin-product-row' + (out ? ' is-out' : '') + (enabled ? '' : ' is-disabled') + '">' +
          '<div class="ap-product">' +
            '<span class="ap-thumb"><img src="' + esc(p.image || 'assets/img/placeholder.svg') + '" alt="" loading="lazy"></span>' +
            '<div class="ap-info">' +
              '<strong>' + esc(p.name) + '</strong>' +
              '<span>' + esc(p.brand) + (p.size ? ' · ' + esc(p.size) : '') + '</span>' +
              (p.badge ? '<span class="ap-badge">' + esc(p.badge) + '</span>' : '') +
              (promo.compareAt ? '<span class="ap-badge is-promo">-' + promo.percent + '%' + (p.promoLabel ? ' · ' + esc(p.promoLabel) : '') + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<span class="ap-cat">' + esc(p.category) + '</span>' +
          '<span class="ap-price">' + E.formatPrice(p.price) + (promo.compareAt ? '<small>Antes ' + E.formatPrice(promo.compareAt) + '</small>' : '') + '</span>' +
          '<div class="ap-stock-cell"><span class="ap-stock' + (out ? ' is-out' : (low ? ' is-low' : '')) + '">' + (out ? 'Agotado' : qty + (qty === 1 ? ' disponible' : ' disponibles')) + '</span>' +
            '<button class="switch switch-sm" type="button" role="switch" aria-checked="' + String(enabled) + '" data-product-enabled="' + esc(p.id) + '" title="' + (enabled ? 'Visible en la tienda' : 'Oculto en la tienda') + '" aria-label="Mostrar u ocultar ' + esc(p.name) + ' en la tienda"></button>' +
          '</div>' +
          '<div class="ap-actions">' +
            '<button class="btn-ad-icon' + (promo.compareAt ? ' is-discount' : '') + '" type="button" data-quick-discount="' + esc(p.id) + '" aria-label="' + (promo.compareAt ? 'Quitar descuento de ' : 'Aplicar descuento a ') + esc(p.name) + '" title="' + (promo.compareAt ? 'Quitar descuento' : 'Aplicar descuento') + '">' + icon('tag') + '</button>' +
            '<button class="btn-ad-icon" type="button" data-edit-product="' + esc(p.id) + '" aria-label="Editar ' + esc(p.name) + '" title="Editar">' + icon('edit') + '</button>' +
            '<button class="btn-ad-icon is-danger" type="button" data-delete-product="' + esc(p.id) + '" aria-label="Eliminar ' + esc(p.name) + '" title="Eliminar">' + icon('trash') + '</button>' +
          '</div>' +
        '</div>';
    }).join('');

    $('#adminProductsEmpty').hidden = list.length > 0;
  }

  function toggleProductEnabled(id) {
    const p = config.products.find(function (x) { return x.id === id; });
    if (!p) return;
    p.enabled = p.enabled === false;
    if (!saveNow(true)) return;
    renderProductList();
    renderInventory();
    const message = p.enabled
      ? '“' + p.name + '” está visible en la tienda'
      : '“' + p.name + '” está oculto en la tienda';
    const cloudReady = window.SAANFirebase && typeof window.SAANFirebase.configured === 'function' && window.SAANFirebase.configured();
    if (!cloudReady) { toast(message); return; }
    E.cloudWriteProduct(p).then(function () {
      toast(message);
    }).catch(function () {
      toast('Cambio guardado en este dispositivo, pero no se pudo sincronizar con Firebase. Revisa tu conexión.', true);
    });
  }

  function productFormHtml(p) {
    const isEdit = !!p;
    const data = p || {
      name: '', brand: '', price: '', compareAtPrice: '', category: E.CATEGORIES[0].id,
      size: '100 ml', description: '', image: '', stock: true, stockQty: 10, enabled: true, featured: false, badge: ''
    };
    if (data.stockQty === undefined || data.stockQty === null) {
      data.stockQty = data.stock === false ? 0 : 10;
    }
    draftImage = data.image || '';
    const initialImage = String(data.image || '');
    const initialImageUrl = initialImage && initialImage.indexOf('data:') !== 0 && initialImage !== 'assets/img/placeholder.svg'
      ? initialImage
      : '';
    const tax = E.inferTaxonomy(data);
    const categoryPreview = E.categoryFromTaxonomy(tax);
    const typeOptions = ['Árabes', 'Diseñador'].map(function (v) {
      return '<option value="' + v + '"' + (tax.fragranceType === v ? ' selected' : '') + '>' + v + '</option>';
    }).join('');
    const genderOptions = ['Caballero', 'Dama', 'Unisex'].map(function (v) {
      return '<option value="' + v + '"' + (tax.gender === v ? ' selected' : '') + '>' + v + '</option>';
    }).join('');
    const offerOptions = [
      { value: 'individual', label: 'Perfume individual' },
      { value: 'set', label: 'Sets o Bundles' }
    ].map(function (o) {
      return '<option value="' + o.value + '"' + (tax.offerType === o.value ? ' selected' : '') + '>' + o.label + '</option>';
    }).join('');

    return '' +
      '<div class="ad-modal-panel">' +
        '<div class="ad-modal-head">' +
          '<div><h2>' + (isEdit ? 'Editar perfume' : 'Agregar nuevo perfume') + '</h2><p>Los campos con * son obligatorios.</p></div>' +
          '<button class="ad-modal-close" type="button" data-close-ad-modal aria-label="Cerrar">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="ad-modal-body">' +
          '<div class="form-grid-2">' +
            '<label class="field"><span class="field-label">Nombre del perfume *</span><input type="text" id="pfName" maxlength="90" value="' + esc(data.name) + '" placeholder="Ej: Club De Nuit Lionheart"></label>' +
            '<label class="field"><span class="field-label">Marca *</span><input type="text" id="pfBrand" maxlength="50" value="' + esc(data.brand) + '" placeholder="Ej: Armaf"></label>' +
            '<label class="field"><span class="field-label">Precio actual (Ahora) (USD) *</span><input type="number" id="pfPrice" min="0" step="0.01" value="' + esc(data.price) + '" placeholder="0.00"><span class="field-hint">El precio vigente que paga el cliente.</span></label>' +
            '<label class="field"><span class="field-label">Precio anterior (Antes) <span class="field-optional">opcional</span></span><input type="number" id="pfCompareAtPrice" min="0" step="0.01" value="' + esc(data.compareAtPrice || '') + '" placeholder="0.00"><span class="field-hint">Si supera el precio actual, se muestra tachado y con el ahorro.</span></label>' +
            '<div class="field field-full" id="pfDiscountRow" hidden><div class="pf-discount-calc" id="pfDiscountCalc"></div></div>' +
            '<label class="field"><span class="field-label">Tipo de fragancia *</span><select id="pfFragranceType">' + typeOptions + '</select></label>' +
            '<label class="field"><span class="field-label">Género / Destino *</span><select id="pfGender">' + genderOptions + '</select></label>' +
            '<label class="field"><span class="field-label">Tipo de oferta / Colección *</span><select id="pfOfferType">' + offerOptions + '</select></label>' +
            '<label class="field"><span class="field-label">Tamaño / presentación</span><input type="text" id="pfSize" maxlength="30" value="' + esc(data.size) + '" placeholder="100 ml"></label>' +
            '<label class="field"><span class="field-label">' + (isEdit ? 'Cantidad disponible (Stock) *' : 'Cantidad inicial en stock *') + '</span><input type="number" id="pfStockQty" min="0" step="1" value="' + esc(String(data.stockQty)) + '" placeholder="0" required><span class="field-hint">0 = Agotado. Se descuenta desde Inventario.</span></label>' +
            '<label class="field"><span class="field-label">Etiqueta <span class="field-optional">opcional</span></span><input type="text" id="pfBadge" maxlength="24" value="' + esc(data.badge || '') + '" placeholder="Más vendido, Nuevo, Tester..."></label>' +
            '<label class="field field-full"><span class="field-label">Etiqueta de promoción <span class="field-optional">opcional</span></span><input type="text" id="pfPromoLabel" maxlength="40" value="' + esc(data.promoLabel || '') + '" placeholder="BLACK FRIDAY, OFERTA, -25%..."><span class="field-hint">Etiqueta corta para perfumes en oferta.</span></label>' +
            '<div class="field field-full"><span class="field-label">Se publicará en la categoría</span><div class="category-link-preview" id="pfCategoryPreview">' + esc(categoryPreview) + '</div><span class="field-hint">La tarjeta de “Explora por categoría” y su contador se actualizan al guardar.</span></div>' +
            '<label class="field field-full"><span class="field-label">Descripción breve / notas olfativas *</span><textarea id="pfDescription" rows="3" maxlength="240" required placeholder="Ej: Vainilla, ámbar y maderas dulces. Un aroma envolvente para la noche.">' + esc(data.description || '') + '</textarea></label>' +
            '<div class="field field-full">' +
              '<span class="field-label">Foto del perfume *</span>' +
              '<div class="image-drop" id="imageDrop" role="button" tabindex="0" aria-label="Subir foto del perfume"></div>' +
              '<input type="file" id="pfImageInput" accept="image/png,image/jpeg,image/webp" hidden>' +
              '<div class="image-meta"><span class="hint" id="imageHint">Sube una foto desde tu dispositivo. Se optimiza automáticamente.</span><button type="button" id="removeImageBtn">Quitar foto</button></div>' +
              '<div class="image-or"><span>o usa un enlace web</span></div>' +
              '<div class="image-url-block">' +
                '<span class="field-label">Pegar enlace de imagen (URL)</span>' +
                '<div class="image-url-row">' +
                  '<input type="url" id="pfImageUrl" value="' + esc(initialImageUrl) + '" placeholder="https://ejemplo.com/perfume.jpg" spellcheck="false" autocomplete="off">' +
                  '<button class="btn-ad btn-ad-ghost btn-ad-sm" type="button" id="pfImageUrlApply">Usar URL</button>' +
                '</div>' +
                '<span class="field-hint">Pega un enlace directo http(s). La vista previa se actualizará al instante.</span>' +
              '</div>' +
              '<p class="image-spec">' + icon('image') + '<span><strong>Foto del producto:</strong> 1000 × 1000 px (cuadrada 1:1, fondo limpio).</span></p>' +
            '</div>' +
            '<div class="field-full form-grid-2">' +
              '<div class="check-row"><input type="checkbox" id="pfEnabled"' + (data.enabled !== false ? ' checked' : '') + '><label for="pfEnabled">Visible en la tienda<small>Mostrar u ocultar</small></label></div>' +
              '<div class="check-row"><input type="checkbox" id="pfFeatured"' + (data.featured ? ' checked' : '') + '><label for="pfFeatured">Destacado<small>En selecciones especiales</small></label></div>' +
            '</div>' +
          '</div>' +
          '<p class="form-error" id="pfError" hidden></p>' +
        '</div>' +
        '<div class="ad-modal-foot">' +
          '<button class="btn-ad btn-ad-ghost" type="button" data-close-ad-modal>Cancelar</button>' +
          '<button class="btn-ad btn-ad-primary" type="button" id="saveProductBtn">' + icon('check') + ' ' + (isEdit ? 'Guardar cambios' : 'Agregar al catálogo') + '</button>' +
        '</div>' +
      '</div>';
  }

  function isImageUrl(value) {
    const v = String(value || '').trim();
    return /^https?:\/\/[^\s]+$/i.test(v) || /^assets\/[^\s]+$/i.test(v);
  }

  function draftImageUrl() {
    return draftImage && draftImage.indexOf('data:') !== 0 && draftImage !== 'assets/img/placeholder.svg'
      ? draftImage
      : '';
  }

  function updateDropzone(keepUrlField) {
    const drop = $('#imageDrop');
    if (!drop) return;
    if (draftImage) {
      const linked = draftImage.indexOf('data:') !== 0;
      drop.innerHTML = '<img src="' + esc(draftImage) + '" alt="Vista previa"><span class="drop-replace">' + (linked ? 'Imagen vinculada' : 'Cambiar foto') + '</span>';
      const img = drop.querySelector('img');
      if (img) {
        img.addEventListener('error', function () {
          drop.classList.add('has-image-error');
          const hint = $('#imageHint');
          if (hint) hint.textContent = 'No se pudo cargar la vista previa. Verifica que el enlace sea público y directo a una imagen.';
        });
        img.addEventListener('load', function () { drop.classList.remove('has-image-error'); });
      }
      const hint = $('#imageHint');
      if (hint) hint.textContent = linked
        ? 'Imagen vinculada desde una URL. Se guardará el enlace en el catálogo.'
        : 'Foto cargada. Se guardará junto al perfume.';
    } else {
      drop.classList.remove('has-image-error');
      drop.innerHTML = '<div class="drop-placeholder">' + icon('upload') + '<strong>Arrastra una foto o haz clic aquí</strong><span>PNG, JPG o WEBP · se optimiza automáticamente</span></div>';
      const hint = $('#imageHint');
      if (hint) hint.textContent = 'Sube una foto desde tu dispositivo o pega una URL.';
    }
    if (!keepUrlField) {
      const urlField = $('#pfImageUrl');
      if (urlField) urlField.value = draftImageUrl();
    }
  }

  function applyImageUrl(showToast) {
    const field = $('#pfImageUrl');
    if (!field) return false;
    const value = field.value.trim();
    if (!value) {
      if (showToast) toast('Pega un enlace de imagen válido.', true);
      return false;
    }
    if (!isImageUrl(value)) {
      if (showToast) toast('El enlace debe comenzar con http:// o https:// y apuntar a una imagen.', true);
      return false;
    }
    draftImage = value;
    updateDropzone(true);
    if (showToast) toast('Vista previa actualizada desde la URL');
    return true;
  }

  function openProductModal(id) {
    const p = id ? config.products.find(function (x) { return x.id === id; }) : null;
    if (id && !p) return;
    editingId = id || null;
    openModalRoot(productFormHtml(p));
    updateDropzone();

    const drop = $('#imageDrop');
    const input = $('#pfImageInput');
    drop.addEventListener('click', function () { input.click(); });
    drop.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) handleProductImage(input.files[0]);
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
    });
    drop.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleProductImage(e.dataTransfer.files[0]);
    });
    $('#removeImageBtn').addEventListener('click', function () {
      draftImage = '';
      updateDropzone();
    });

    const imageUrlField = $('#pfImageUrl');
    const imageUrlApply = $('#pfImageUrlApply');
    if (imageUrlField) {
      imageUrlField.addEventListener('input', function () {
        if (isImageUrl(this.value)) {
          draftImage = this.value.trim();
          updateDropzone(true);
        }
      });
      imageUrlField.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyImageUrl(true);
        }
      });
      imageUrlField.addEventListener('change', function () {
        if (this.value.trim()) applyImageUrl(false);
      });
    }
    if (imageUrlApply) {
      imageUrlApply.addEventListener('click', function () { applyImageUrl(true); });
    }

    const refreshCategoryPreview = function () {
      const category = E.categoryFromTaxonomy({
        fragranceType: $('#pfFragranceType').value,
        gender: $('#pfGender').value,
        offerType: $('#pfOfferType').value
      });
      const preview = $('#pfCategoryPreview');
      if (preview) preview.textContent = category;
    };
    ['pfFragranceType', 'pfGender', 'pfOfferType'].forEach(function (id) {
      const el = $('#' + id);
      if (el) el.addEventListener('change', refreshCategoryPreview);
    });
    refreshCategoryPreview();

    const updateDiscountCalc = function () {
      const row = $('#pfDiscountRow');
      const calc = $('#pfDiscountCalc');
      if (!row || !calc) return;
      const priceNum = parseFloat($('#pfPrice').value);
      const compareNum = parseFloat($('#pfCompareAtPrice').value);
      if (isFinite(priceNum) && isFinite(compareNum) && compareNum > priceNum && priceNum > 0) {
        const pct = Math.round(((compareNum - priceNum) / compareNum) * 100);
        row.hidden = false;
        calc.innerHTML = 'Descuento calculado: <strong>-' + pct + '%</strong>' +
          '<span>Antes ' + E.formatPrice(compareNum) + ' · Ahora ' + E.formatPrice(priceNum) + '</span>';
      } else {
        row.hidden = true;
        calc.innerHTML = '';
      }
    };
    ['pfPrice', 'pfCompareAtPrice'].forEach(function (id) {
      const el = $('#' + id);
      if (el) el.addEventListener('input', updateDiscountCalc);
    });
    updateDiscountCalc();

    $('#saveProductBtn').addEventListener('click', saveProductForm);
    setTimeout(function () { $('#pfName').focus(); }, 80);
  }

  function handleProductImage(file) {
    if (!file.type || file.type.indexOf('image/') !== 0) {
      toast('El archivo debe ser una imagen PNG, JPG o WEBP.', true);
      return;
    }
    const hint = $('#imageHint');
    if (hint) hint.textContent = 'Optimizando imagen…';
    E.optimizeImage(file, 1000, 0.86).then(function (dataUrl) {
      draftImage = dataUrl;
      updateDropzone();
      toast('Foto lista para guardar');
    }).catch(function () {
      toast('No se pudo procesar la imagen.', true);
    });
  }

  function saveProductForm() {
    const urlField = $('#pfImageUrl');
    if (urlField && isImageUrl(urlField.value)) draftImage = urlField.value.trim();
    const name = $('#pfName').value.trim();
    const brand = $('#pfBrand').value.trim();
    const price = parseFloat($('#pfPrice').value);
    const compareAtPrice = parseFloat($('#pfCompareAtPrice').value);
    const fragranceType = $('#pfFragranceType').value;
    const gender = $('#pfGender').value;
    const offerType = $('#pfOfferType').value;
    const category = E.categoryFromTaxonomy({ fragranceType: fragranceType, gender: gender, offerType: offerType });
    const size = $('#pfSize').value.trim();
    const badge = $('#pfBadge').value.trim();
    const promoLabel = $('#pfPromoLabel').value.trim();
    const description = $('#pfDescription').value.trim();
    const stockQty = parseInt($('#pfStockQty').value, 10);
    const enabled = $('#pfEnabled').checked;
    const featured = $('#pfFeatured').checked;
    const err = $('#pfError');

    if (!name || !brand) {
      err.textContent = 'Completa el nombre y la marca del perfume.';
      err.hidden = false;
      return;
    }
    if (!isFinite(price) || price < 0) {
      err.textContent = 'Introduce un precio válido (mayor o igual a 0).';
      err.hidden = false;
      return;
    }
    if (!isFinite(stockQty) || stockQty < 0) {
      err.textContent = 'Introduce una cantidad de stock válida (0 o más).';
      err.hidden = false;
      return;
    }
    if (!description) {
      err.textContent = 'Añade una descripción breve o las notas olfativas del perfume.';
      err.hidden = false;
      return;
    }
    if (!draftImage) {
      err.textContent = 'Sube una foto del perfume antes de guardarlo.';
      err.hidden = false;
      return;
    }

    const priceRounded = E.roundToTwoDecimals(price);
    const compareAtRounded = (isFinite(compareAtPrice) && compareAtPrice > priceRounded)
      ? E.roundToTwoDecimals(compareAtPrice)
      : null;

    const data = {
      id: editingId || 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: name,
      brand: brand,
      price: priceRounded,
      compareAtPrice: compareAtRounded,
      promoLabel: promoLabel || null,
      category: category,
      fragranceType: fragranceType,
      gender: gender,
      offerType: offerType,
      size: size,
      description: description,
      image: draftImage || 'assets/img/placeholder.svg',
      stock: stockQty > 0,
      stockQty: stockQty,
      enabled: enabled,
      featured: featured,
      badge: badge
    };

    const isNew = !editingId;
    const targetId = editingId;
    const cloudReady = window.SAANFirebase && typeof window.SAANFirebase.configured === 'function' && window.SAANFirebase.configured();

    const finishSave = function () {
      if (targetId) {
        const idx = config.products.findIndex(function (p) { return p.id === targetId; });
        if (idx !== -1) config.products[idx] = data;
      } else {
        config.products.unshift(data);
      }
      if (isNew && stockQty > 0) {
        config.inventoryMovements = config.inventoryMovements || [];
        config.inventoryMovements.unshift({
          id: 'mov-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          productId: data.id,
          productName: data.name,
          type: 'in',
          qty: stockQty,
          date: localDateISO(),
          note: 'Entrada inicial de stock',
          createdAt: new Date().toISOString()
        });
        config.inventoryMovements = config.inventoryMovements.slice(0, 120);
      }
      saveNow(true);
      closeAdModal();
      renderProductList();
      renderInventory();
      renderStats();
      renderSections();
      toast(isNew ? 'Perfume agregado al catálogo' : 'Perfume actualizado');
      editingId = null;
    };

    if (!cloudReady) {
      // Sin Firebase: guardado local como respaldo.
      finishSave();
      return;
    }

    const saveBtn = $('#saveProductBtn');
    if (saveBtn) saveBtn.disabled = true;
    E.cloudWriteProduct(data).then(function () {
      finishSave();
    }).catch(function () {
      if (saveBtn) saveBtn.disabled = false;
      const err = $('#pfError');
      if (err) {
        err.textContent = 'No se pudo guardar en Firestore. Revisa tu conexión o tus permisos.';
        err.hidden = false;
      }
      toast('No se pudo guardar el perfume en Firestore.', true);
    });
  }

  function deleteProduct(id) {
    const p = config.products.find(function (x) { return x.id === id; });
    if (!p) return;
    confirmDialog({
      title: 'Eliminar perfume',
      message: '¿Seguro que quieres eliminar “' + p.name + '” del catálogo? Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, eliminar',
      danger: true,
      onConfirm: function () {
        config.products = config.products.filter(function (x) { return x.id !== id; });
        saveNow(true);
        E.cloudDeleteProduct(id).catch(function () { /* sin conexión */ });
        renderProductList();
        renderInventory();
        renderStats();
        toast('Perfume eliminado');
      }
    });
  }

  /* ---------- Black Friday ---------- */
  function renderBlackFriday() {
    const enabled = config.blackFridayEnabled === true;
    const toggle = $('#bfToggle');
    if (toggle) toggle.setAttribute('aria-checked', String(enabled));
    const text = $('#bfBannerText');
    if (text) text.value = config.blackFridayBannerText || '';
  }

  function setBlackFridayEnabled(enabled) {
    config.blackFridayEnabled = !!enabled;
    renderBlackFriday();
    E.cloudSaveStore(config).then(function () {
      E.saveConfig(config);
      toast('Modo Black Friday ' + (enabled ? 'activado' : 'desactivado'));
    }).catch(function () {
      config.blackFridayEnabled = !enabled;
      renderBlackFriday();
      toast('No se pudo guardar en Firestore. Revisa tu conexión o tus permisos.', true);
    });
  }

  function saveBlackFridayBannerText() {
    const input = $('#bfBannerText');
    if (!input) return;
    const value = input.value.trim();
    if (value === (config.blackFridayBannerText || '')) return;
    const previous = config.blackFridayBannerText || '';
    config.blackFridayBannerText = value;
    E.cloudSaveStore(config).then(function () {
      E.saveConfig(config);
      toast('Texto del banner actualizado');
    }).catch(function () {
      config.blackFridayBannerText = previous;
      if (input) input.value = previous;
      toast('No se pudo guardar el texto en Firestore. Revisa tu conexión o tus permisos.', true);
    });
  }

  /* ---------- Descuentos rápidos por perfume ---------- */
  function openQuickDiscountModal(id) {
    const p = config.products.find(function (x) { return x.id === id; });
    if (!p) return;
    quickDiscountId = id;
    const promo = E.promoInfo(p);
    const basePrice = E.roundToTwoDecimals(promo.compareAt || Number(p.price));
    openModalRoot(
      '<div class="ad-modal-panel inv-modal-panel">' +
        '<div class="ad-modal-head">' +
          '<div><h2>' + (promo.compareAt ? 'Editar descuento' : 'Aplicar descuento') + '</h2><p>' + esc(p.name) + ' · Precio base: ' + E.formatPrice(basePrice) + '</p></div>' +
          '<button class="ad-modal-close" type="button" data-close-ad-modal aria-label="Cerrar">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="ad-modal-body">' +
          '<div class="form-grid-2">' +
            '<label class="field"><span class="field-label">Porcentaje de descuento</span><input type="number" id="qdPercent" min="1" max="99" step="1" value="' + (promo.percent || 25) + '"><span class="field-hint">Rebaja el precio final "Ahora" a partir del precio base.</span></label>' +
            '<label class="field"><span class="field-label">Etiqueta de promoción <span class="field-optional">opcional</span></span><input type="text" id="qdPromoLabel" maxlength="40" value="' + esc(p.promoLabel || '') + '" placeholder="BLACK FRIDAY, OFERTA..."></label>' +
          '</div>' +
          '<div class="qd-preview" id="qdPreview"></div>' +
          '<p class="form-error" id="qdError" hidden></p>' +
        '</div>' +
        '<div class="ad-modal-foot">' +
          '<button class="btn-ad btn-ad-ghost" type="button" data-close-ad-modal>Cancelar</button>' +
          '<button class="btn-ad btn-ad-primary" type="button" id="qdSaveBtn">' + icon('check') + ' Guardar descuento</button>' +
        '</div>' +
      '</div>'
    );
    const updatePreview = function () {
      const preview = $('#qdPreview');
      if (!preview) return;
      const pct = parseFloat($('#qdPercent').value);
      if (isFinite(pct) && pct > 0 && pct < 100 && isFinite(basePrice) && basePrice > 0) {
        const finalPrice = E.roundToTwoDecimals(basePrice * (1 - pct / 100));
        if (isFinite(finalPrice) && finalPrice > 0 && finalPrice < basePrice) {
          const realPct = Math.round(((basePrice - finalPrice) / basePrice) * 100);
          preview.innerHTML = 'Antes <strong>' + E.formatPrice(basePrice) + '</strong> · Ahora <strong>' + E.formatPrice(finalPrice) + '</strong> · Ahorro <strong>-' + realPct + '%</strong>';
          return;
        }
      }
      preview.innerHTML = '';
    };
    $('#qdPercent').addEventListener('input', updatePreview);
    $('#qdSaveBtn').addEventListener('click', saveQuickDiscount);
    updatePreview();
    setTimeout(function () { const f = $('#qdPercent'); if (f) f.focus(); }, 80);
  }

  function saveQuickDiscount() {
    const p = config.products.find(function (x) { return x.id === quickDiscountId; });
    if (!p) return;
    const err = $('#qdError');
    if (err) err.hidden = true;
    const pct = parseFloat($('#qdPercent').value);
    if (!isFinite(pct) || pct <= 0 || pct >= 100) {
      err.textContent = 'Introduce un porcentaje entre 1 y 99.';
      err.hidden = false;
      return;
    }
    const promo = E.promoInfo(p);
    const basePrice = E.roundToTwoDecimals(promo.compareAt || Number(p.price));
    if (!isFinite(basePrice) || basePrice <= 0) {
      err.textContent = 'El perfume debe tener un precio base mayor a 0 para aplicar un descuento.';
      err.hidden = false;
      return;
    }
    const finalPrice = E.roundToTwoDecimals(basePrice * (1 - pct / 100));
    if (!isFinite(finalPrice) || finalPrice <= 0 || finalPrice >= basePrice) {
      err.textContent = 'El descuento resultante debe dejar un precio final mayor a 0 y menor al precio base.';
      err.hidden = false;
      return;
    }
    const promoLabel = $('#qdPromoLabel').value.trim();
    const updated = Object.assign({}, p, {
      price: finalPrice,
      compareAtPrice: basePrice,
      promoLabel: promoLabel || null
    });
    const saveBtn = $('#qdSaveBtn');
    if (saveBtn) saveBtn.disabled = true;
    E.cloudWriteProduct(updated).then(function () {
      p.price = updated.price;
      p.compareAtPrice = updated.compareAtPrice;
      p.promoLabel = updated.promoLabel;
      quickDiscountId = null;
      closeAdModal();
      renderProductList();
      renderStats();
      const realPct = Math.round(((basePrice - finalPrice) / basePrice) * 100);
      toast('Descuento aplicado a ' + p.name + ' (-' + realPct + '% · Ahora ' + E.formatPrice(finalPrice) + ')');
    }).catch(function () {
      if (saveBtn) saveBtn.disabled = false;
      err.textContent = 'No se pudo guardar en Firestore. Revisa tu conexión o tus permisos.';
      err.hidden = false;
      toast('No se pudo guardar el descuento en Firestore.', true);
    });
  }

  function removeDiscount(id) {
    const p = config.products.find(function (x) { return x.id === id; });
    if (!p) return;
    const promo = E.promoInfo(p);
    const restoredPrice = promo.compareAt ? E.roundToTwoDecimals(promo.compareAt) : E.roundToTwoDecimals(p.price);
    confirmDialog({
      title: 'Quitar descuento',
      message: promo.compareAt
        ? 'Se restaurará el precio original (' + E.formatPrice(restoredPrice) + ') y se quitará la etiqueta de promoción de "' + p.name + '".'
        : 'Se quitará la etiqueta de promoción de "' + p.name + '".',
      confirmLabel: 'Quitar descuento',
      danger: false,
      onConfirm: function () {
        const updated = Object.assign({}, p, {
          price: restoredPrice,
          compareAtPrice: null,
          promoLabel: null
        });
        E.cloudWriteProduct(updated).then(function () {
          p.price = updated.price;
          p.compareAtPrice = null;
          p.promoLabel = null;
          renderProductList();
          renderStats();
          toast('Descuento eliminado de ' + p.name);
        }).catch(function () {
          toast('No se pudo guardar en Firestore. Revisa tu conexión o tus permisos.', true);
        });
      }
    });
  }

  function clearAllDiscounts() {
    const discounted = (config.products || []).filter(function (p) {
      return E.promoInfo(p).compareAt || p.promoLabel;
    });
    if (!discounted.length) {
      toast('No hay descuentos activos que limpiar.');
      return;
    }
    confirmDialog({
      title: 'Limpiar todos los descuentos',
      message: 'Se restaurará el precio original y se quitará la etiqueta de promoción de ' + discounted.length + ' perfume' + (discounted.length === 1 ? '' : 's') + '. ¿Continuar?',
      confirmLabel: 'Limpiar descuentos',
      danger: false,
      onConfirm: function () {
        const updatedList = discounted.map(function (p) {
          const promo = E.promoInfo(p);
          const restoredPrice = promo.compareAt ? E.roundToTwoDecimals(promo.compareAt) : E.roundToTwoDecimals(p.price);
          return Object.assign({}, p, {
            price: restoredPrice,
            compareAtPrice: null,
            promoLabel: null
          });
        });
        E.cloudWriteProducts(updatedList).then(function () {
          updatedList.forEach(function (u, idx) {
            discounted[idx].price = u.price;
            discounted[idx].compareAtPrice = null;
            discounted[idx].promoLabel = null;
          });
          renderProductList();
          renderStats();
          toast('Descuentos eliminados de ' + discounted.length + ' perfume' + (discounted.length === 1 ? '' : 's'));
        }).catch(function () {
          toast('No se pudo guardar en Firestore. Revisa tu conexión o tus permisos.', true);
        });
      }
    });
  }

  /* ---------- Inventario ---------- */
  function localDateISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function prettyMovementDate(date) {
    if (!date) return '';
    const d = new Date(date + 'T12:00:00');
    if (isNaN(d.getTime())) return date;
    return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function renderInventory() {
    const products = config.products || [];
    const rows = products.map(function (p) {
      const qty = E.availableQty(p);
      const low = qty > 0 && qty < 3;
      const out = qty <= 0;
      const enabled = p.enabled !== false;
      return '' +
        '<div class="inventory-row' + (out ? ' is-out' : (low ? ' is-low' : '')) + (enabled ? '' : ' is-disabled') + '">' +
          '<div class="ap-product">' +
            '<span class="ap-thumb"><img src="' + esc(p.image || 'assets/img/placeholder.svg') + '" alt="" loading="lazy"></span>' +
            '<div class="ap-info"><strong>' + esc(p.name) + '</strong><span>' + esc(p.brand) + (p.size ? ' · ' + esc(p.size) : '') + '</span></div>' +
          '</div>' +
          '<strong class="inventory-qty">' + qty + '</strong>' +
          '<span class="ap-stock' + (out ? ' is-out' : (low ? ' is-low' : '')) + '">' + (out ? 'Agotado' : (low ? 'Bajo stock' : 'Disponible')) + '</span>' +
          '<div class="inventory-actions">' +
            '<button class="switch switch-sm" type="button" role="switch" aria-checked="' + String(enabled) + '" data-product-enabled="' + esc(p.id) + '" title="' + (enabled ? 'Visible en la tienda' : 'Oculto en la tienda') + '" aria-label="Mostrar u ocultar ' + esc(p.name) + ' en la tienda"></button>' +
            '<button class="inv-btn is-in" type="button" data-inv-product="' + esc(p.id) + '" data-inv-type="in">+ Entrada</button>' +
            '<button class="inv-btn is-out" type="button" data-inv-product="' + esc(p.id) + '" data-inv-type="out">- Salida</button>' +
          '</div>' +
        '</div>';
    }).join('');

    $('#inventoryList').innerHTML = rows;
    $('#inventoryEmpty').hidden = products.length > 0;

    const total = products.reduce(function (sum, p) { return sum + E.availableQty(p); }, 0);
    const lowCount = products.filter(function (p) { const q = E.availableQty(p); return q > 0 && q < 3; }).length;
    const outCount = products.filter(function (p) { return E.availableQty(p) <= 0; }).length;
    $('#invTotalUnits').textContent = total;
    $('#invLowCount').textContent = lowCount;
    $('#invOutCount').textContent = outCount;
    const alerts = $('#navInventoryAlerts');
    if (alerts) {
      const count = lowCount + outCount;
      alerts.textContent = count;
      alerts.hidden = count === 0;
    }
    renderInventoryHistory();
  }

  function renderInventoryHistory() {
    const box = $('#inventoryHistory');
    if (!box) return;
    const movements = (config.inventoryMovements || []).slice(0, 15);
    if (!movements.length) {
      box.innerHTML = '<div class="inventory-history-empty"><span data-icon="box"></span><p>Aún no hay movimientos. Registra una entrada o salida para comenzar.</p></div>';
      return;
    }
    box.innerHTML = movements.map(function (m) {
      const isIn = m.type === 'in';
      return '' +
        '<div class="inventory-movement">' +
          '<span class="movement-mark' + (isIn ? ' is-in' : ' is-out') + '">' + (isIn ? '+' : '−') + '</span>' +
          '<div class="movement-info">' +
            '<strong>' + (isIn ? 'Entrada' : 'Salida') + ' de ' + esc(m.qty) + ' unidad' + (Number(m.qty) === 1 ? '' : 'es') + '</strong>' +
            '<span>' + esc(m.productName) + ' · ' + esc(prettyMovementDate(m.date)) + '</span>' +
            (m.note ? '<p>' + esc(m.note) + '</p>' : '') +
          '</div>' +
        '</div>';
    }).join('');
  }

  function openInventoryModal(productId, type) {
    const selectedId = productId || (config.products[0] ? config.products[0].id : '');
    const options = config.products.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === selectedId ? ' selected' : '') + '>' + esc(p.name) + ' · ' + E.availableQty(p) + ' disp.</option>';
    }).join('');
    openModalRoot(
      '<div class="ad-modal-panel inv-modal-panel">' +
        '<div class="ad-modal-head">' +
          '<div><h2>Registrar movimiento</h2><p>La entrada suma y la salida resta unidades del stock.</p></div>' +
          '<button class="ad-modal-close" type="button" data-close-ad-modal aria-label="Cerrar">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="ad-modal-body">' +
          '<div class="form-grid-2">' +
            '<label class="field field-full"><span class="field-label">Perfume *</span><select id="invProduct">' + options + '</select><span class="field-hint" id="invCurrentStock"></span></label>' +
            '<label class="field"><span class="field-label">Tipo de movimiento *</span><select id="invType"><option value="in"' + (type !== 'out' ? ' selected' : '') + '>Entrada (+)</option><option value="out"' + (type === 'out' ? ' selected' : '') + '>Salida (−)</option></select></label>' +
            '<label class="field"><span class="field-label">Cantidad *</span><input type="number" id="invQty" min="1" step="1" value="1"></label>' +
            '<label class="field"><span class="field-label">Fecha</span><input type="date" id="invDate" value="' + localDateISO() + '"></label>' +
            '<label class="field"><span class="field-label">Nota <span class="field-optional">opcional</span></span><input type="text" id="invNote" maxlength="120" placeholder="Ej: Compra a proveedor, venta directa..."></label>' +
          '</div>' +
          '<p class="form-error" id="invError" hidden></p>' +
        '</div>' +
        '<div class="ad-modal-foot">' +
          '<button class="btn-ad btn-ad-ghost" type="button" data-close-ad-modal>Cancelar</button>' +
          '<button class="btn-ad btn-ad-primary" type="button" id="invSaveBtn">' + icon('check') + ' Guardar movimiento</button>' +
        '</div>' +
      '</div>'
    );

    const updateCurrent = function () {
      const p = config.products.find(function (x) { return x.id === $('#invProduct').value; });
      $('#invCurrentStock').textContent = p ? 'Stock actual: ' + E.availableQty(p) + ' unidades' : '';
    };
    $('#invProduct').addEventListener('change', updateCurrent);
    $('#invType').addEventListener('change', updateCurrent);
    updateCurrent();
    $('#invSaveBtn').addEventListener('click', saveInventoryMovement);
    setTimeout(function () { $('#invQty').focus(); }, 80);
  }

  function saveInventoryMovement() {
    const productId = $('#invProduct').value;
    const type = $('#invType').value;
    const qty = parseInt($('#invQty').value, 10);
    const date = $('#invDate').value || localDateISO();
    const note = $('#invNote').value.trim();
    const p = config.products.find(function (x) { return x.id === productId; });
    const err = $('#invError');
    if (!p) {
      err.textContent = 'Selecciona un perfume.';
      err.hidden = false;
      return;
    }
    if (!isFinite(qty) || qty < 1) {
      err.textContent = 'Introduce una cantidad mayor que cero.';
      err.hidden = false;
      return;
    }
    const prevQty = E.availableQty(p);
    if (type === 'out' && qty > prevQty) {
      err.textContent = 'No puedes sacar más unidades de las que hay en stock (' + prevQty + ').';
      err.hidden = false;
      return;
    }

    const nextQty = type === 'in' ? prevQty + qty : prevQty - qty;
    const saveBtn = $('#invSaveBtn');
    p.stockQty = nextQty;
    p.stock = nextQty > 0;
    err.hidden = true;
    if (saveBtn) saveBtn.disabled = true;

    // Esperamos la escritura en Firestore: si falla, revertimos el cambio y
    // avisamos. Los productos ya no se cachean en localStorage, así que un
    // fallo silencioso haría perder el ajuste de stock al recargar.
    E.cloudWriteProduct(p).then(function () {
      config.inventoryMovements = config.inventoryMovements || [];
      config.inventoryMovements.unshift({
        id: 'mov-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        productId: p.id,
        productName: p.name,
        type: type,
        qty: qty,
        date: date,
        note: note,
        createdAt: new Date().toISOString()
      });
      config.inventoryMovements = config.inventoryMovements.slice(0, 120);
      saveNow(true);
      closeAdModal();
      renderProductList();
      renderInventory();
      renderStats();
      if (saveBtn) saveBtn.disabled = false;
      toast(type === 'in' ? 'Entrada registrada · ' + p.name : 'Salida registrada · ' + p.name);
    }, function () {
      p.stockQty = prevQty;
      p.stock = prevQty > 0;
      renderProductList();
      renderInventory();
      renderStats();
      if (saveBtn) saveBtn.disabled = false;
      const msg = 'No se pudo guardar el stock en Firebase. Revisa tu conexión e inténtalo de nuevo.';
      err.textContent = msg;
      err.hidden = false;
      toast(msg, true);
    });
  }

  /* ---------- Reseñas ---------- */
  function renderReviews() {
    const list = (config.reviews || []).slice().sort(function (a, b) {
      const pa = a.status === 'pending' ? 0 : 1;
      const pb = b.status === 'pending' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    const pending = list.filter(function (r) { return r.status === 'pending'; }).length;
    const navCount = $('#navReviewCount');
    if (navCount) { navCount.textContent = pending; navCount.hidden = pending === 0; }
    const badge = $('#reviewPendingBadge');
    if (badge) badge.textContent = pending + (pending === 1 ? ' pendiente' : ' pendientes');
    $('#adminReviewEmpty').hidden = list.length > 0;

    $('#adminReviewList').innerHTML = list.map(function (r) {
      const rating = Math.max(1, Math.min(5, Number(r.rating) || 5));
      const date = r.createdAt ? new Date(r.createdAt).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
      return '' +
        '<article class="admin-review-card' + (r.status === 'pending' ? ' is-pending' : '') + '">' +
          '<div class="admin-review-top">' +
            '<div><strong>' + esc(r.name) + '</strong><span>' + esc(r.city) + (date ? ' · ' + esc(date) : '') + '</span></div>' +
            '<span class="review-status ' + (r.status === 'approved' ? 'is-approved' : 'is-pending') + '">' + (r.status === 'approved' ? 'Publicada' : 'Pendiente') + '</span>' +
          '</div>' +
          '<div class="admin-review-stars">' + new Array(rating).fill(E.ICONS.star).join('') + '</div>' +
          '<p class="admin-review-text">“' + esc(r.comment || '') + '”</p>' +
          '<div class="admin-review-actions">' +
            (r.status === 'pending' ? '<button class="btn-ad btn-ad-primary btn-ad-sm" type="button" data-review-approve="' + esc(r.id) + '">' + icon('check') + ' Aprobar / Publicar</button>' : '') +
            '<button class="btn-ad btn-ad-text btn-ad-sm admin-review-delete" type="button" data-review-delete="' + esc(r.id) + '">' + icon('trash') + ' Eliminar</button>' +
          '</div>' +
        '</article>';
    }).join('');
  }

  function approveReview(id) {
    const review = (config.reviews || []).find(function (r) { return r.id === id; });
    if (!review) return;
    review.status = 'approved';
    review.approvedAt = new Date().toISOString();
    if (!saveNow(true)) return;
    renderReviews();
    const cloudReady = window.SAANFirebase && typeof window.SAANFirebase.configured === 'function' && window.SAANFirebase.configured();
    E.publishReview('approve', review, config).then(function (result) {
      if (result && result.mode === 'cloud') toast('Reseña publicada y sincronizada con Firebase');
    }).catch(function () {
      if (cloudReady) toast('Reseña publicada localmente. No se pudo sincronizar con Firebase.', true);
    });
    toast('Reseña aprobada y publicada en la tienda');
  }

  function deleteReview(id) {
    const review = (config.reviews || []).find(function (r) { return r.id === id; });
    if (!review) return;
    confirmDialog({
      title: 'Eliminar reseña',
      message: '¿Seguro que quieres eliminar la reseña de “' + review.name + '”? Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, eliminar',
      danger: true,
      onConfirm: function () {
        config.reviews = (config.reviews || []).filter(function (r) { return r.id !== id; });
        saveNow(true);
        renderReviews();
        E.publishReview('delete', review, config).catch(function () { /* local */ });
        toast('Reseña eliminada');
      }
    });
  }

  /* ---------- Categorías ---------- */
  function categoryImage(category) {
    return (config.categoryImages && config.categoryImages[category.id]) || category.image || '';
  }

  function renderCategoryImageAdmin() {
    const box = $('#categoryImageList');
    if (!box) return;
    box.innerHTML = E.CATEGORIES.map(function (c, index) {
      const image = categoryImage(c);
      const stored = (config.categoryImages && config.categoryImages[c.id]) || '';
      const urlValue = stored.indexOf('data:') === 0 ? '' : stored;
      const inputId = 'catImageInput' + index;
      return '' +
        '<div class="category-admin-card">' +
          '<div class="category-admin-preview' + (image ? '' : ' is-empty') + '"' + (image ? ' style="background-image:url(&quot;' + esc(image) + '&quot;)"' : '') + '>' +
            (image ? '' : '<span>' + esc(c.label) + '<small>Sin imagen</small></span>') +
          '</div>' +
          '<div class="category-admin-info">' +
            '<h3>' + esc(c.id) + '</h3>' +
            '<p class="category-measure">Medida sugerida: <strong>800 × 1000 px</strong> <span>(vertical 4:5)</span></p>' +
            '<div class="category-admin-actions">' +
              '<label class="btn-ad btn-ad-ghost btn-ad-sm" for="' + inputId + '">' + icon('upload') + ' Subir imagen</label>' +
              '<input type="file" id="' + inputId + '" data-cat-file="' + esc(c.id) + '" accept="image/png,image/jpeg,image/webp" hidden>' +
              '<button class="btn-ad btn-ad-text btn-ad-sm category-delete" type="button" data-cat-remove="' + esc(c.id) + '"' + (image ? '' : ' disabled') + '>' + icon('trash') + ' Quitar</button>' +
            '</div>' +
            '<div class="category-url-row">' +
              '<input type="text" data-cat-url="' + esc(c.id) + '" value="' + esc(urlValue) + '" placeholder="' + (stored ? 'Imagen cargada · pega otra URL' : 'https://... o ruta de imagen') + '" spellcheck="false">' +
              '<button class="btn-ad btn-ad-ghost btn-ad-sm" type="button" data-cat-url-apply="' + esc(c.id) + '">Usar URL</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }).join('');

    $$('[data-cat-file]').forEach(function (input) {
      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        input.value = '';
        if (!file || !file.type || file.type.indexOf('image/') !== 0) { toast('Selecciona una imagen válida.', true); return; }
        const categoryId = input.getAttribute('data-cat-file');
        toast('Optimizando imagen de categoría…');
        E.optimizeImage(file, 1200, 0.86).then(function (dataUrl) {
          config.categoryImages[categoryId] = dataUrl;
          renderCategoryImageAdmin();
          saveNow(true);
          toast('Imagen de categoría actualizada');
        }).catch(function () { toast('No se pudo procesar la imagen.', true); });
      });
    });
  }

  function setCategoryImage(categoryId, value) {
    config.categoryImages = config.categoryImages || {};
    if (value) config.categoryImages[categoryId] = value;
    else delete config.categoryImages[categoryId];
    renderCategoryImageAdmin();
    saveNow(true);
    toast(value ? 'Imagen de categoría actualizada' : 'Imagen de categoría eliminada');
  }

  /* ---------- Secciones ---------- */
  function renderSections() {
    const groups = { top: [], content: [], actions: [] };
    SECTION_META.forEach(function (s) { groups[s.group].push(s); });

    function rows(items) {
      return items.map(function (s) {
        const on = config.sections[s.key] !== false;
        return '' +
          '<div class="switch-row">' +
            '<div class="switch-row-info">' +
              '<strong>' + esc(s.title) + ' <span class="switch-row-tag">' + esc(s.tag) + '</span></strong>' +
              '<p>' + esc(s.desc) + '</p>' +
            '</div>' +
            '<button class="switch" type="button" role="switch" aria-checked="' + String(on) + '" data-section="' + esc(s.key) + '" aria-label="' + (on ? 'Ocultar ' : 'Mostrar ') + esc(s.title) + '"></button>' +
          '</div>';
      }).join('');
    }

    $('#switchListTop').innerHTML = rows(groups.top);
    $('#switchListContent').innerHTML = rows(groups.content);
    $('#switchListActions').innerHTML = rows(groups.actions);
    renderSectionPreview();
  }

  function renderSectionPreview() {
    const preview = $('#sectionPreview');
    if (!preview) return;
    const s = config.sections;
    $$('[data-preview-block]', preview).forEach(function (el) {
      const off = s[el.getAttribute('data-preview-block')] === false;
      el.hidden = off;
      el.classList.toggle('is-off', off);
    });
    const logo = $('#previewLogo');
    if (logo) logo.textContent = config.branding.storeName || 'SAAN';
    const anyVisible = SECTION_META.some(function (m) { return s[m.key] !== false; });
    const empty = $('#previewEmpty');
    if (empty) empty.hidden = anyVisible;
  }

  function toggleSection(key) {
    const meta = SECTION_META.find(function (s) { return s.key === key; });
    config.sections[key] = config.sections[key] === false;
    saveNow(true);
    renderSections();
    renderBrandingPreview();
    toast(meta ? '“' + meta.title + '” ahora está ' + (config.sections[key] ? 'visible' : 'oculto') : 'Sección actualizada');
  }

  /* ---------- WhatsApp ---------- */
  function sampleProduct() {
    return config.products[0] || { name: 'Perfume de ejemplo', brand: 'Marca', price: 45, size: '100 ml' };
  }

  function renderWhatsappPanel() {
    const nameEl = $('#waPreviewName');
    if (nameEl) nameEl.textContent = config.branding.storeName || 'SAAN';
    const p = sampleProduct();
    const msg = E.fillMessage(config.whatsapp.message || '', config, p, 1);
    const chat = $('#waChatPreview');
    if (chat) {
      chat.innerHTML = '<div class="wa-bubble">' + esc(msg) + '<time>' +
        new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) + '</time></div>';
    }
    const exportMeta = $('#exportMeta');
    if (exportMeta) {
      const kb = (new Blob([JSON.stringify(config)]).size / 1024).toFixed(0);
      exportMeta.textContent = 'Incluye ' + config.products.length + ' perfumes · aprox. ' + kb + ' KB.';
    }
  }

  function testWhatsApp() {
    const phone = E.normalizePhone(config.whatsapp.phone);
    if (!phone || phone.length < 10) {
      toast('Configura el número completo de WhatsApp (incluye el código de país).', true);
      $('#waPhone') && $('#waPhone').focus();
      return;
    }
    const text = E.fillMessage(config.whatsapp.message, config, sampleProduct(), 1);
    window.open(E.buildWhatsAppUrl(config, text), '_blank', 'noopener');
  }

  function insertPlaceholder(placeholder) {
    const textarea = $('#waMessage');
    if (!textarea) return;
    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const value = textarea.value;
    textarea.value = value.slice(0, start) + placeholder + value.slice(end);
    const pos = start + placeholder.length;
    textarea.focus();
    textarea.setSelectionRange(pos, pos);
    config.whatsapp.message = textarea.value;
    renderWhatsappPanel();
    scheduleSave();
  }

  /* ---------- Respaldo ---------- */
  function renderStats() {
    const saved = E.savedAt();
    const bytes = E.storageSize();
    const kb = bytes / 1024;
    const mb = kb / 1024;
    const percent = Math.min(100, (bytes / (5 * 1024 * 1024)) * 100);
    if ($('#statSaved')) $('#statSaved').textContent = prettyDate(saved);
    if ($('#statProducts')) $('#statProducts').textContent = config.products.length;
    if ($('#statStorage')) $('#statStorage').textContent = mb >= 1 ? mb.toFixed(2) + ' MB' : kb.toFixed(0) + ' KB';
    if ($('#storageFill')) $('#storageFill').style.width = Math.max(1.5, percent).toFixed(1) + '%';
    if ($('#navProductCount')) $('#navProductCount').textContent = config.products.length;
    renderWhatsappPanel();
  }

  function exportConfig() {
    const data = JSON.stringify(config, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'saan-config-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast('Respaldo descargado · ' + (data.length / 1024).toFixed(0) + ' KB');
  }

  function importConfigFile(file) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast('El archivo es demasiado grande (máximo 15 MB).', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (e) {
        toast('El archivo no es un JSON válido.', true);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || !parsed.branding || !Array.isArray(parsed.products)) {
        toast('Este archivo no parece un respaldo de SAAN.', true);
        return;
      }
      const merged = E.deepMerge(E.DEFAULT_DATA, E.rebrandConfig(parsed));
      if (merged.products) E.normalizeProducts(merged.products);
      if (!Array.isArray(merged.inventoryMovements)) merged.inventoryMovements = [];
      confirmDialog({
        title: 'Importar configuración',
        message: 'Se reemplazarán tu marca, tus ' + config.products.length + ' perfumes y todos los ajustes actuales por los del archivo (' + merged.products.length + ' perfumes). ¿Continuar?',
        confirmLabel: 'Importar respaldo',
        danger: false,
        onConfirm: function () {
          config = merged;
          const ok = saveNow(true);
          if (!ok) return;
          // Los perfumes importados se sincronizan con Firestore (origen único
          // de verdad) para que aparezcan en la tienda pública de inmediato.
          const jobs = (config.products || []).map(function (p) {
            return E.cloudWriteProduct(p).catch(function () { return null; });
          }).concat((config.reviews || []).map(function (r) {
            return E.cloudWriteReview(r).catch(function () { return null; });
          }));
          Promise.all(jobs).then(function () {
            toast('Respaldo importado correctamente');
          });
          E.applyTheme(config);
          renderEverything();
          switchTab('branding');
        }
      });
    };
    reader.onerror = function () { toast('No se pudo leer el archivo.', true); };
    reader.readAsText(file);
  }

  /* ---------- Modales ---------- */
  function openModalRoot(inner) {
    closeAdModal(true);
    $('#adModalRoot').innerHTML = '<div class="ad-modal-overlay" data-close-ad-modal></div><div class="ad-modal" role="dialog" aria-modal="true">' + inner + '</div>';
    document.body.classList.add('is-locked');
    modalKeyHandler = function (e) {
      if (e.key === 'Escape') closeAdModal();
    };
    document.addEventListener('keydown', modalKeyHandler);
  }

  function closeAdModal(keepLock) {
    $('#adModalRoot').innerHTML = '';
    confirmAction = null;
    if (!keepLock) document.body.classList.remove('is-locked');
    if (modalKeyHandler) {
      document.removeEventListener('keydown', modalKeyHandler);
      modalKeyHandler = null;
    }
  }

  function confirmDialog(opts) {
    openModalRoot(
      '<div class="ad-modal-panel confirm-panel">' +
        '<div class="confirm-body">' +
          '<span class="confirm-icon">' + icon(opts.danger ? 'trash' : 'upload') + '</span>' +
          '<h2>' + esc(opts.title) + '</h2>' +
          '<p>' + esc(opts.message) + '</p>' +
        '</div>' +
        '<div class="ad-modal-foot">' +
          '<button class="btn-ad btn-ad-ghost" type="button" data-close-ad-modal>Cancelar</button>' +
          '<button class="btn-ad ' + (opts.danger ? 'btn-ad-danger' : 'btn-ad-primary') + '" type="button" id="confirmActionBtn">' + esc(opts.confirmLabel || 'Confirmar') + '</button>' +
        '</div>' +
      '</div>'
    );
    confirmAction = opts.onConfirm;
    $('#confirmActionBtn').addEventListener('click', function () {
      const fn = confirmAction;
      closeAdModal();
      if (fn) fn();
    });
  }

  /* ---------- Render global ---------- */
  function renderEverything() {
    E.applyTheme(config);
    renderBrandingForm();
    renderProductList();
    renderInventory();
    renderReviews();
    renderCategoryImageAdmin();
    renderSections();
    renderWhatsappPanel();
    renderStats();
    $('#navProductCount').textContent = config.products.length;
    $('#loginStoreName').textContent = config.branding.storeName || 'SAAN';
  }

  /* ---------- Eventos ---------- */
  function bindEvents() {
    $('#loginForm').addEventListener('submit', handleLogin);
    $('#loginToggle').addEventListener('click', function () {
      const input = $('#loginPassword');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      this.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      input.focus();
    });

    $('#logoutBtn').addEventListener('click', logout);
    $('#saveNowBtn').addEventListener('click', function () { saveNow(false); });
    $('#viewStoreBtn').addEventListener('click', function () { window.open('index.html', '_blank', 'noopener'); });
    $('#adMenuToggle').addEventListener('click', function () {
      document.body.classList.toggle('sidebar-open');
    });

    $$('.ad-nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
    });

    document.addEventListener('click', function (e) {
      const t = e.target;

      if (document.body.classList.contains('sidebar-open') && !t.closest('.ad-sidebar') && !t.closest('#adMenuToggle')) {
        document.body.classList.remove('sidebar-open');
      }

      if (t.closest('[data-close-ad-modal]')) { closeAdModal(); return; }

      const tabBtn = t.closest('[data-tab]');
      if (tabBtn) { switchTab(tabBtn.getAttribute('data-tab')); return; }

      if (t.closest('#addProductBtn') || t.closest('#invAddProductBtn') || t.closest('[data-add-product]')) { openProductModal(null); return; }
      if (t.closest('#invNewBtn')) {
        if (!config.products.length) { toast('Añade un perfume antes de registrar inventario.', true); return; }
        openInventoryModal(null, 'in');
        return;
      }

      const invBtn = t.closest('[data-inv-product]');
      if (invBtn) {
        openInventoryModal(invBtn.getAttribute('data-inv-product'), invBtn.getAttribute('data-inv-type'));
        return;
      }

      const approveBtn = t.closest('[data-review-approve]');
      if (approveBtn) { approveReview(approveBtn.getAttribute('data-review-approve')); return; }
      const deleteReviewBtn = t.closest('[data-review-delete]');
      if (deleteReviewBtn) { deleteReview(deleteReviewBtn.getAttribute('data-review-delete')); return; }

      const catRemove = t.closest('[data-cat-remove]');
      if (catRemove) { setCategoryImage(catRemove.getAttribute('data-cat-remove'), ''); return; }
      const catUrlApply = t.closest('[data-cat-url-apply]');
      if (catUrlApply) {
        const categoryId = catUrlApply.getAttribute('data-cat-url-apply');
        const input = document.querySelector('[data-cat-url="' + categoryId + '"]');
        const value = input ? input.value.trim() : '';
        setCategoryImage(categoryId, value);
        return;
      }

      const edit = t.closest('[data-edit-product]');
      if (edit) { openProductModal(edit.getAttribute('data-edit-product')); return; }

      const del = t.closest('[data-delete-product]');
      if (del) { deleteProduct(del.getAttribute('data-delete-product')); return; }

      const enableBtn = t.closest('[data-product-enabled]');
      if (enableBtn) { toggleProductEnabled(enableBtn.getAttribute('data-product-enabled')); return; }

      const quickDiscount = t.closest('[data-quick-discount]');
      if (quickDiscount) {
        const id = quickDiscount.getAttribute('data-quick-discount');
        const p = config.products.find(function (x) { return x.id === id; });
        if (p && E.promoInfo(p).compareAt) removeDiscount(id);
        else openQuickDiscountModal(id);
        return;
      }

      const stockFilterBtn = t.closest('[data-stock-filter]');
      if (stockFilterBtn) {
        stockFilter = stockFilterBtn.getAttribute('data-stock-filter');
        $$('#stockFilters .seg').forEach(function (b) { b.classList.toggle('is-active', b === stockFilterBtn); });
        renderProductList();
        return;
      }

      const section = t.closest('[data-section]');
      if (section) { toggleSection(section.getAttribute('data-section')); return; }

      if (t.closest('#bfToggle')) {
        setBlackFridayEnabled(config.blackFridayEnabled !== true);
        return;
      }
      if (t.closest('#clearDiscountsBtn') || t.closest('#clearDiscountsBtn2')) { clearAllDiscounts(); return; }

      const preset = t.closest('[data-color]');
      if (preset) { setBrandColor(preset.getAttribute('data-color')); return; }

      const modeBtn = t.closest('[data-color-mode]');
      if (modeBtn) { applyThemeMode(modeBtn.getAttribute('data-color-mode')); return; }

      const fontBtn = t.closest('[data-font-style]');
      if (fontBtn) { setFontStyle(fontBtn.getAttribute('data-font-style')); return; }

      const cornerBtn = t.closest('[data-corner-style]');
      if (cornerBtn) { setCornerStyle(cornerBtn.getAttribute('data-corner-style')); return; }

      const ph = t.closest('[data-placeholder]');
      if (ph) { insertPlaceholder(ph.getAttribute('data-placeholder')); return; }

      if (t.closest('#logoDelete')) {
        config.branding.logo = '';
        renderLogoSurfaces();
        renderBrandingPreview();
        scheduleSave();
        toast('Logo eliminado. Se usará el nombre de la marca.');
        return;
      }
      if (t.closest('#heroImageDelete')) {
        config.branding.heroImage = '';
        config.branding.heroImageMobile = '';
        renderLogoSurfaces();
        renderBrandingPreview();
        scheduleSave();
        toast('Portada eliminada. Se usará el fondo base.');
        return;
      }
      if (t.closest('#waTestBtn')) { testWhatsApp(); return; }
      if (t.closest('#exportBtn')) { exportConfig(); return; }
    });

    document.addEventListener('input', function (e) {
      const el = e.target.closest('[data-bind]');
      if (el) {
        const path = el.getAttribute('data-bind');
        setPath(config, path, el.value);
        if (path.indexOf('branding.') === 0) {
          if (path === 'branding.storeName' || path === 'branding.primaryColor') {
            renderLogoSurfaces();
          }
          renderBrandingPreview();
          if (path === 'branding.storeName') {
            renderWhatsappPanel();
            renderSectionPreview();
            E.broadcastBrandName(config.branding.storeName);
          }
        }
        if (path.indexOf('whatsapp.') === 0) renderWhatsappPanel();
        scheduleSave();
      }
      const themePicker = e.target.closest('[data-color-input]');
      if (themePicker) {
        setThemeColor(themePicker.getAttribute('data-color-input'), themePicker.value);
        return;
      }
      const themeHex = e.target.closest('[data-color-hex]');
      if (themeHex) {
        const hex = normalizeHex(themeHex.value);
        if (hex) setThemeColor(themeHex.getAttribute('data-color-hex'), hex);
        return;
      }
      if (e.target.id === 'productSearch') {
        productQuery = e.target.value;
        renderProductList();
      }
      if (e.target.id === 'colorHex') {
        const hex = normalizeHex(e.target.value);
        if (hex) setBrandColor(hex);
      }
    });

    $('#colorPicker').addEventListener('input', function () {
      setBrandColor(this.value);
    });

    $('#colorHex').addEventListener('blur', function () {
      const hex = normalizeHex(this.value);
      if (!hex) {
        this.value = (config.branding.primaryColor || '#0A0A0A').toUpperCase();
      } else {
        setBrandColor(hex);
      }
    });

    $$('[data-color-hex]').forEach(function (el) {
      el.addEventListener('blur', function () {
        const key = el.getAttribute('data-color-hex');
        const hex = normalizeHex(el.value);
        if (!hex) {
          el.value = (normalizeHex(config.branding[key]) || THEME_COLOR_DEFAULTS[key] || '#FFFFFF').toUpperCase();
        } else {
          setThemeColor(key, hex);
        }
      });
    });

    $('#waPhone').addEventListener('blur', function () {
      const digits = E.normalizePhone(this.value);
      this.value = digits;
      config.whatsapp.phone = digits;
      renderWhatsappPanel();
      scheduleSave();
    });

    const bfText = $('#bfBannerText');
    if (bfText) {
      bfText.addEventListener('blur', saveBlackFridayBannerText);
      bfText.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); this.blur(); }
      });
    }

    $('#logoInput').addEventListener('change', function () {
      const file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      if (!file.type || file.type.indexOf('image/') !== 0) { toast('Selecciona una imagen válida.', true); return; }
      toast('Optimizando logo…');
      E.optimizeImage(file, 800, 0.9).then(function (dataUrl) {
        config.branding.logo = dataUrl;
        renderLogoSurfaces();
        renderBrandingPreview();
        scheduleSave();
        toast('Logo actualizado');
      }).catch(function () { toast('No se pudo procesar el logo.', true); });
    });

    $('#heroImageInput').addEventListener('change', function () {
      const file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      if (!file.type || file.type.indexOf('image/') !== 0) { toast('Selecciona una imagen válida.', true); return; }
      toast('Optimizando imagen de portada…');
      E.optimizeImage(file, 1920, 0.82).then(function (dataUrl) {
        config.branding.heroImage = dataUrl;
        config.branding.heroImageMobile = dataUrl;
        renderLogoSurfaces();
        renderBrandingPreview();
        scheduleSave();
        toast('Portada actualizada');
      }).catch(function () { toast('No se pudo procesar la imagen.', true); });
    });

    $('#importInput').addEventListener('change', function () {
      const file = this.files && this.files[0];
      this.value = '';
      importConfigFile(file);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.body.classList.remove('sidebar-open');
        if ($('#adModalRoot').children.length) closeAdModal();
      }
    });
  }

  /* ---------- Inicio ---------- */
  function init() {
    $$('[data-icon]').forEach(function (el) {
      const key = el.getAttribute('data-icon');
      if (E.ICONS[key]) el.innerHTML = E.ICONS[key];
    });
    $('#loginYear').textContent = new Date().getFullYear();
    E.applyTheme(config);
    renderLogoSurfaces();
    $('#loginStoreName').textContent = config.branding.storeName || 'SAAN';
    bindEvents();
    window.addEventListener('storage', function (e) {
      if (e.key !== E.STORAGE_KEY) return;
      if ($('#adminApp').hidden) return;
      config = E.loadConfig();
      renderEverything();
      switchTab(activeTab);
    });
    if (FB && FB.configured()) {
      FB.onAuthStateChanged(function (user) {
        if (user) {
          verifyAdmin(user);
        } else {
          showLogin();
        }
      });
    } else {
      showLogin();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
