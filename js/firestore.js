/* ============================================================
   SAAN · Capa de datos en Firestore (lectura y escritura)
   ------------------------------------------------------------
   - Lectura inicial con getDoc / getDocs.
   - Sincronización en tiempo real con onSnapshot.
   - Escrituras con setDoc / updateDoc / deleteDoc.
   Las colecciones se toman de js/firebase-config.js.
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.SAAN_FIREBASE_CONFIG || {};
  var coll = window.SAAN_FIREBASE_COLLECTIONS || { products: 'products', reviews: 'reviews', config: 'config' };

  var db = null;
  var ready = false;

  function hasValue(value) {
    return value && String(value).trim() && !/AQUI_TU_/i.test(String(value));
  }

  function configured() {
    return hasValue(cfg.apiKey) && hasValue(cfg.projectId) && hasValue(cfg.appId);
  }

  function init() {
    if (ready) return true;
    if (!configured() || !window.firebase) return false;
    try {
      if (!firebase.apps || !firebase.apps.length) {
        firebase.initializeApp(cfg);
      }
      db = firebase.firestore();
      ready = true;
      return true;
    } catch (e) {
      ready = false;
      return false;
    }
  }

  function isReady() {
    return ready || init();
  }

  function sanitizeConfig(config) {
    var data = Object.assign({}, config || {});
    delete data.products;
    delete data.reviews;
    delete data.inventoryMovements;
    delete data.adminPassword;
    return data;
  }

  function toArray(snapshot) {
    var list = [];
    snapshot.forEach(function (doc) {
      var data = doc.data() || {};
      data.id = doc.id;
      list.push(data);
    });
    return list;
  }

  function reviewsQuery(approvedOnly) {
    var query = db.collection(coll.reviews);
    if (approvedOnly) query = query.where('status', '==', 'approved');
    return query;
  }

  function loadStore(options) {
    options = options || {};
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return Promise.all([
      db.collection(coll.config).doc('store').get(),
      db.collection(coll.products).get(),
      reviewsQuery(!!options.reviewsApprovedOnly).get()
    ]).then(function (results) {
      return {
        config: results[0].exists ? (results[0].data() || {}) : {},
        products: toArray(results[1]),
        reviews: toArray(results[2])
      };
    });
  }

  /* Emite { config, products, reviews } cada vez que cambia algo. */
  function watchStore(callback, onError, options) {
    options = options || {};
    if (!isReady()) {
      if (onError) onError(new Error('Firestore no está disponible.'));
      return function () {};
    }
    var cache = { config: {}, products: [], reviews: [] };
    var unsubscribers = [];
    var started = false;

    function emit() {
      callback({
        config: cache.config,
        products: cache.products,
        reviews: cache.reviews
      });
    }

    function startListeners() {
      if (started) return;
      started = true;
      unsubscribers.push(
        db.collection(coll.config).doc('store').onSnapshot(function (doc) {
          cache.config = doc.exists ? (doc.data() || {}) : {};
          emit();
        }, onError),
        db.collection(coll.products).onSnapshot(function (snapshot) {
          cache.products = toArray(snapshot);
          emit();
        }, onError),
        reviewsQuery(!!options.reviewsApprovedOnly).onSnapshot(function (snapshot) {
          cache.reviews = toArray(snapshot);
          emit();
        }, onError)
      );
    }

    return Promise.resolve().then(function () {
      return Promise.all([
        db.collection(coll.config).doc('store').get(),
        db.collection(coll.products).get(),
        reviewsQuery(!!options.reviewsApprovedOnly).get()
      ]);
    }).then(function (results) {
      cache.config = results[0].exists ? (results[0].data() || {}) : {};
      cache.products = toArray(results[1]);
      cache.reviews = toArray(results[2]);
      startListeners();
      emit();
    }).catch(function (error) {
      if (onError) onError(error);
    });
  }

  function saveStore(config) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.config).doc('store').set(sanitizeConfig(config));
  }

  function saveProduct(product) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.products).doc(String(product.id)).set(product);
  }

  function deleteProduct(id) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.products).doc(String(id)).delete();
  }

  function saveReview(review) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.reviews).doc(String(review.id)).set(review);
  }

  function updateReview(id, patch) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.reviews).doc(String(id)).update(patch);
  }

  function deleteReview(id) {
    if (!isReady()) return Promise.reject(new Error('Firestore no está disponible.'));
    return db.collection(coll.reviews).doc(String(id)).delete();
  }

  window.SAANFirestore = {
    configured: configured,
    ready: isReady,
    init: init,
    loadStore: loadStore,
    watchStore: watchStore,
    saveStore: saveStore,
    saveProduct: saveProduct,
    deleteProduct: deleteProduct,
    saveReview: saveReview,
    updateReview: updateReview,
    deleteReview: deleteReview
  };
})();
