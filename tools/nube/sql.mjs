// Una consulta de solo lectura a la Supabase real, con el token que ya usa el flujo «Nube» (SUPABASE_ACCESS_TOKEN). La ruta
// `read-only` de su API no deja escribir. Ojo: el registro de GitHub Actions de este repo es público, así que quien llame a
// esto nunca imprime filas, solo cuentas.
const REF = process.env.SUPABASE_PROJECT_REF || 'ckzbjztpmnjmesvkdhry';

export async function sql(query) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw new Error('Falta SUPABASE_ACCESS_TOKEN.');
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query/read-only`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(60_000),
  });
  // El cuerpo del error puede traer partes de la consulta, no de los datos; aun así va recortado.
  if (!r.ok) throw new Error(`Supabase respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
