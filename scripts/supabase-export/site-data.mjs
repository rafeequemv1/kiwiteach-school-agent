// Writes the website's static data from the Supabase export: active pricing
// plans, with the same fields the site read before. It no longer writes the
// old blog posts: the blog was cleared to start again (src/data/blog-posts.json
// is kept empty, and new posts are added by hand with their static pages).
//
//   node scripts/supabase-export/site-data.mjs <export-dir>
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const exportDir = process.argv[2];
if (!exportDir) throw new Error('usage: site-data.mjs <export-dir>');
const rows = (table) =>
  readFileSync(path.join(exportDir, 'tables', `${table}.ndjson`), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k] ?? null]));

const pricing = rows('marketing_pricing_plans')
  .filter((p) => p.is_active)
  .sort((a, b) => a.sort_order - b.sort_order)
  .map((p) =>
    pick(p, [
      'plan_key',
      'title',
      'description',
      'currency',
      'pricing_model',
      'monthly_amount_paise',
      'yearly_amount_paise',
      'highlight',
      'badge',
      'button_text',
      'features',
      'sort_order',
    ]),
  );

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../apps/site/src/data');
writeFileSync(path.join(dataDir, 'pricing-plans.json'), `${JSON.stringify(pricing, null, 2)}\n`);
console.log(`pricing plans ${pricing.length}`);
