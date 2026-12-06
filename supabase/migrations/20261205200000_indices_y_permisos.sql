-- Lo que marcaron los asesores de Supabase (5-dic-2026), revisado con supabase-postgres-best-practices:
--
-- 1. Llaves foráneas sin índice. Las consultas de la app juntan sesión → ejercicios → series, y las políticas de RLS
--    filtran por user_id: sin índice, cada una recorre la tabla entera. También acelera borrar una cuenta (on delete cascade).
-- 2. handle_new_user es security definer y cualquiera (aun sin sesión) podía llamarla por la API. Solo la usa el
--    disparador al registrarse, y un disparador no necesita ese permiso para correr.
--
-- suggest_alias se queda como está: la llama la app con sesión, y adentro revisa auth.uid().
-- alias_suggestion_votes sin políticas es a propósito: solo se escribe por suggest_alias.

create index if not exists gym_exercises_session_idx on public.gym_exercises (session_id);
create index if not exists gym_exercises_user_idx on public.gym_exercises (user_id);
create index if not exists gym_sets_exercise_entry_idx on public.gym_sets (exercise_entry_id);
create index if not exists gym_sets_user_idx on public.gym_sets (user_id);
create index if not exists recordings_user_idx on public.recordings (user_id);
create index if not exists alias_suggestion_votes_user_idx on public.alias_suggestion_votes (user_id);

revoke execute on function public.handle_new_user() from public, anon, authenticated;
