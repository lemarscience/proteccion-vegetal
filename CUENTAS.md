# Cuentas de Protección Vegetal

La interfaz usa un código de seis dígitos por correo y no solicita contraseñas. Sin configuración, los formularios permanecen deshabilitados y no hacen solicitudes. El sitio y sus subpáginas siguen siendo públicos.

## Activar con un proyecto de Supabase autorizado

1. Habilitar Auth por correo y permitir altas en el proyecto de la organización. Configurar el correo de producción (SMTP) y los límites de envío para el público autorizado.
2. Usar la [guía oficial de códigos por correo](https://supabase.com/docs/guides/auth/auth-email-passwordless). Configurar las plantillas Magic Link y Confirm signup con `{{ .Token }}` (no el enlace de confirmación) y comprobar que entreguen seis dígitos. Configurar la URL del sitio en el proyecto.
3. Poner la URL `https://<ref>.supabase.co` y la clave pública `sb_publishable_…` en `cuenta-config.js`. No incluir en este repositorio claves secretas ni `service_role`.
4. Probar alta, ingreso, código vencido, límites y cierre de sesión con correos de prueba autorizados antes de anunciarlo. Si se agregan datos privados, exigir autorización en el backend (incluida RLS cuando corresponda); no protegerlos solo con HTML.

La versión actual no persiste tokens, correos ni códigos en almacenamiento del navegador. Al recargar o salir de la subpágina se pierde la sesión de esta interfaz.
