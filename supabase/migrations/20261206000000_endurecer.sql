-- Antes de abrir Rolar a todos (6-dic-2026), revisión de seguridad:
--
-- 1. El bucket de audios no tenía tope: una cuenta podía subir archivos enormes y llenar el almacenamiento gratis
--    (1 GB, de todos). Una grabación de 5 minutos a 64 kbps pesa unos 2.4 MB: 10 MB sobra. Solo audio.
-- 2. El rol anon (sin sesión) conservaba los permisos de escribir que Supabase da por defecto. RLS ya no le dejaba
--    tocar nada (todas las políticas son `to authenticated`), pero sin sesión la app no escribe: se quitan. Leer se
--    queda: con RLS devuelve una lista vacía, y el contrato con la nube (tools/prueba/nube.mjs) lo usa para revisar que
--    existan las tablas y columnas que la app usa.

revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon;
