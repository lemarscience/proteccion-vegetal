# Diseño de cuentas de Protección Vegetal

La página `ingresar.html` presenta el siguiente diseño, aún **sin autenticación activa**:
- Ingresar con usuario o correo y contraseña.
- Registrarse con nombre, apellido, usuario, correo, contraseña, confirmación e institución opcional.
- Recuperar contraseña o usuario por correo.

Los campos y las acciones están deshabilitados y la página no transmite datos. El prototipo anterior por código de correo, `cuenta.js` y `cuenta-config.js`, se conserva en el repositorio como referencia y no se carga en esta vista.

## Para activar este diseño

Conectar un proveedor de autenticación y crear un servicio del lado del servidor que resuelva los nombres de usuario sin exponer la lista de correos. Aplicar controles de acceso, verificación de correo, límites de intentos y respuestas que no revelen si una cuenta existe. Configurar el flujo de recuperación y probarlo con una cuenta autorizada. El nombre de usuario y la institución nunca determinan privilegios. No guardar ni enviar contraseñas a través de GitHub Pages sin el proveedor. No incluir claves secretas en Git.
