SAAN · Asignar permiso de administrador
=======================================

Requisitos
----------
- Node.js 18 o superior.
- Una cuenta de servicio de Firebase (Admin SDK).
- Un usuario creado en Firebase Authentication.

1. Descarga la cuenta de servicio
---------------------------------
Firebase Console → Configuración del proyecto → Cuentas de servicio
→ Generar nueva clave privada.

Guarda el archivo JSON FUERA de la carpeta pública del proyecto.
No lo subas a internet ni a un repositorio.

2. Instala firebase-admin
-------------------------
Abre una terminal en la carpeta "scripts":

  cd scripts
  npm install

3. Configura la ruta del JSON
-----------------------------
PowerShell:

  $env:GOOGLE_APPLICATION_CREDENTIALS="C:\ruta\saan-perfumeria-firebase-adminsdk.json"

CMD:

  set GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\saan-perfumeria-firebase-adminsdk.json

4. Asigna el claim a tu correo
------------------------------
  node set-admin-claim.js tu-correo@dominio.com

Debe aparecer:

  ✅ Custom claim asignado correctamente.
     Admin: true

Para agregar más administradores, crea cada usuario en
Firebase Authentication y repite el comando con su correo.

Para retirar el permiso de administrador:

  node set-admin-claim.js correo@dominio.com --remove

5. Vuelve a iniciar sesión
--------------------------
Cierra sesión en admin.html y vuelve a entrar con el correo y la
contraseña de Firebase. El panel comprobará el claim "admin".

Comprobación manual
-------------------
En la consola del navegador, con sesión iniciada:

  firebase.auth().currentUser.getIdTokenResult(true)
    .then(r => console.log(r.claims));

Debe incluir: admin: true

Seguridad
---------
- El JSON de la cuenta de servicio da acceso total al proyecto.
- No lo incluyas en la carpeta de la tienda ni en un repositorio.
- No ejecutes este script desde el navegador: solo desde tu equipo
  o desde una Cloud Function protegida.
