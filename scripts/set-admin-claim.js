/* ============================================================
   SAAN · Asignar custom claim admin:true a un usuario
   ------------------------------------------------------------
   Uso:
     node scripts/set-admin-claim.js correo@dominio.com

   Requisitos:
   - Node.js 18 o superior.
   - firebase-admin instalado (ver scripts/package.json).
   - Variable GOOGLE_APPLICATION_CREDENTIALS apuntando al JSON
     de la cuenta de servicio de Firebase.
   ============================================================ */
'use strict';

const path = require('path');
const admin = require('firebase-admin');

const email = (process.argv[2] || '').trim();
const shouldRemove = process.argv.indexOf('--remove') !== -1;
const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

if (!email) {
  console.error('\n❌ Falta el correo del administrador.');
  console.error('   Uso: node scripts/set-admin-claim.js correo@dominio.com\n');
  process.exit(1);
}

if (!credentialPath) {
  console.error('\n❌ Falta GOOGLE_APPLICATION_CREDENTIALS.');
  console.error('   PowerShell:');
  console.error('   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\\ruta\\service-account.json"');
  console.error('   Luego vuelve a ejecutar el script.\n');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = require(path.resolve(credentialPath));
} catch (err) {
  console.error('\n❌ No se pudo leer el JSON de la cuenta de servicio:');
  console.error('  ' + credentialPath);
  console.error('  ' + err.message + '\n');
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: 'saan-perfumeria'
  });
}

(async function main() {
  try {
    const user = await admin.auth().getUserByEmail(email);
    const claims = Object.assign({}, user.customClaims || {});
    if (shouldRemove) delete claims.admin;
    else claims.admin = true;
    await admin.auth().setCustomUserClaims(user.uid, claims);
    const updated = await admin.auth().getUserByEmail(email);

    console.log('\n✅ Custom claim ' + (shouldRemove ? 'retirado' : 'asignado') + ' correctamente.');
    console.log('   Correo: ' + updated.email);
    console.log('   UID:    ' + updated.uid);
    console.log('   Admin:  ' + (updated.customClaims && updated.customClaims.admin === true ? 'true' : 'false'));
    console.log('\nCierra sesión en el panel y vuelve a entrar.');
    console.log('Si ya estabas dentro, recarga la página para renovar el token.\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ No se pudo asignar el claim:');
    if (err.code === 'auth/user-not-found') {
      console.error('   No existe un usuario con ese correo en Firebase Authentication.');
      console.error('   Créalo primero en Firebase Console → Authentication → Users.');
    } else {
      console.error('   ' + (err.message || err));
    }
    console.error('');
    process.exit(1);
  }
})();
