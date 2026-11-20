/* ============================================================
   SAAN · Puente de Firebase (Auth + Firestore)
   ------------------------------------------------------------
   Usa los SDK compat de Firebase cargados en admin.html e index.html.
   Si el proyecto no está configurado, todo sigue funcionando en
   modo local y los métodos devuelven un error controlado.
   ============================================================ */
(function () {
  'use strict';

  var cfg = window.SAAN_FIREBASE_CONFIG || {};
  var coll = window.SAAN_FIREBASE_COLLECTIONS || { products: 'products', reviews: 'reviews', config: 'config' };

  var app = null;
  var auth = null;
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
        app = firebase.initializeApp(cfg);
      } else {
        app = firebase.app();
      }
      auth = firebase.auth();
      db = firebase.firestore();
      ready = true;
      return true;
    } catch (e) {
      ready = false;
      return false;
    }
  }

  function rejectIfNotReady() {
    if (!init()) return Promise.reject(new Error('Firebase no está configurado.'));
    return Promise.resolve();
  }

  /* Los campos *At se guardan solo si el SDK está disponible. */
  function saveProduct(product) {
    return rejectIfNotReady().then(function () {
      var data = Object.assign({}, product);
      if (firebase.firestore && firebase.firestore.FieldValue) {
        data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
      }
      return db.collection(coll.products).doc(String(product.id)).set(data).then(function () {
        return { productId: product.id };
      });
    });
  }

  function syncConfig(config) {
    return rejectIfNotReady().then(function () {
      var data = Object.assign({}, config);
      delete data.adminPassword;
      // Datos privados: las reseñas pendientes y los movimientos no se
      // publican en el documento de configuración de lectura pública.
      delete data.reviews;
      delete data.inventoryMovements;
      if (firebase.firestore && firebase.firestore.FieldValue) {
        data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
      }
      return db.collection(coll.config).doc('store').set(data).then(function () {
        return { doc: 'store' };
      });
    });
  }

  function syncReview(action, review) {
    return rejectIfNotReady().then(function () {
      var reviews = db.collection(coll.reviews);
      var ref = reviews.doc(String(review.id));
      if (action === 'create') {
        var data = Object.assign({}, review);
        if (firebase.firestore && firebase.firestore.FieldValue) {
          data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
        }
        return ref.set(data).then(function () { return { reviewId: review.id }; });
      }
      if (action === 'approve') {
        var update = { status: 'approved' };
        if (firebase.firestore && firebase.firestore.FieldValue) {
          update.approvedAt = firebase.firestore.FieldValue.serverTimestamp();
        }
        return ref.update(update).then(function () { return { reviewId: review.id }; });
      }
      if (action === 'delete') {
        return ref.delete().then(function () { return { reviewId: review.id }; });
      }
      return Promise.reject(new Error('Acción de reseña desconocida.'));
    });
  }

  var authApi = {
    configured: configured,
    ready: function () { return ready; },
    init: init,
    signIn: function (email, password) {
      if (!init()) return Promise.reject(new Error('not_configured'));
      return auth.signInWithEmailAndPassword(email, password);
    },
    onAuthStateChanged: function (callback) {
      if (!init()) {
        callback(null);
        return function () {};
      }
      return auth.onAuthStateChanged(callback);
    },
    signOut: function () {
      if (!init()) return Promise.resolve();
      return auth.signOut();
    },
    currentUser: function () {
      if (!init()) return null;
      return auth.currentUser;
    },
    isAdmin: function (user) {
      if (!user || typeof user.getIdTokenResult !== 'function') return Promise.resolve(false);
      // Forzamos la renovación del token para leer los claims más recientes
      // (útil si el permiso de administrador se asignó con la sesión abierta).
      return user.getIdTokenResult(true).then(function (result) {
        return !!(result.claims && result.claims.admin === true);
      });
    }
  };

  window.SAANFirebase = {
    configured: configured,
    ready: function () { return ready; },
    init: init,
    saveProduct: saveProduct,
    syncReview: syncReview,
    syncConfig: syncConfig,
    auth: authApi
  };
})();
