// Cuántas veces se bajó cada APK publicado (releases públicos de GitHub; los borradores no cuentan).
//   node tools/metricas/descargas.mjs
const res = await fetch('https://api.github.com/repos/GERARDOBR01/rolar-app/releases?per_page=50', {
  headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'rolar-metricas' },
});
if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
let total = 0;
for (const r of await res.json()) {
  const n = r.assets.filter((a) => a.name.endsWith('.apk')).reduce((acc, a) => acc + a.download_count, 0);
  total += n;
  console.log(`${r.published_at?.slice(0, 10) ?? 'borrador'}  ${r.tag_name.padEnd(14)} ${String(n).padStart(5)}`);
}
console.log(`total${' '.repeat(23)}${String(total).padStart(5)}`);
