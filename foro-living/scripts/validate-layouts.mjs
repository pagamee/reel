// node scripts/validate-layouts.mjs  → validates every unit / shared space in src/data/layouts.js
import { validateAll, UNITS, SHARED } from '../src/data/layouts.js';

const { ok, results } = validateAll();
for (const [id, r] of Object.entries(results)) {
  console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${id}  (${r.errors.length} errori, ${r.warnings.length} avvisi)`);
  for (const e of r.errors) console.log(`   ✗ ${e}`);
  for (const w of r.warnings) console.log(`   · ${w}`);
}
console.log(`\n${UNITS.length} unità, ${SHARED.length} spazi comuni → ${ok ? 'tutto valido' : 'ERRORI'}`);
process.exit(ok ? 0 : 1);
