/* ============================================================
   SAAN · Configuración de Firebase
   ------------------------------------------------------------
   Proyecto: saan-perfumeria
   Estas claves son públicas por diseño en Firebase Web; la
   seguridad real depende de Authentication y Firestore Rules.
   ============================================================ */
window.SAAN_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCZhDXGUWGJ3hFhXSY7RIT-PuYEkIgFs9g',
  authDomain: 'saan-perfumeria.firebaseapp.com',
  projectId: 'saan-perfumeria',
  storageBucket: 'saan-perfumeria.firebasestorage.app',
  messagingSenderId: '603793290468',
  appId: '1:603793290468:web:810963ead11fee583668f1',
  measurementId: 'G-VB0RRZEYZV'
};

/* Colecciones de Firestore utilizadas por la tienda. */
window.SAAN_FIREBASE_COLLECTIONS = {
  products: 'products',
  reviews: 'reviews',
  config: 'config'
};
