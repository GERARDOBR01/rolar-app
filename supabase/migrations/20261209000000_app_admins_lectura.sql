-- app_admins sin sesión: cero renglones en vez de «permission denied» (decisión 0031).
-- La migración 20261208000000 le quitó todo a anon. La política de lectura es solo `to authenticated`, así que con este
-- permiso anon sigue sin ver nada (RLS no le deja ningún renglón), pero leer ya no truena. Así lo trata el resto de
-- las tablas, y la prueba de contrato (tools/prueba/nube.mjs), que lee sin sesión, lo comprueba igual que a las demás.
-- Escribir sigue prohibido para anon y authenticated.
grant select on public.app_admins to anon;
