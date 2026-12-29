// Builds products.js from the product files in content/products (one file per product).
// Netlify runs this automatically on every deploy (see netlify.toml).
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'content', 'products');
const SECTORS = {
  "Office": ["desks", "workstation", "computer-tables", "conference-tables", "chairs", "seating", "tables"],
  "Storage": ["filing-cabinets", "cupboards", "lockers", "shelves", "wardrobe"],
  "Restaurant & bar": ["restaurant-furniture", "bar-sets", "stools", "restaurantbar-seating", "restaurantbar-tables", "bistro-series"],
  "School": ["school-furniture"],
  "Healthcare": ["health-furniture"],
  "Home & housing": ["bedroom-furniture", "housing-furniture", "residential-solutions"],
  "Custom & other": ["custom", "miscellaneous-items"]
};
const sectorOf = c => Object.keys(SECTORS).find(s => SECTORS[s].includes(c));
const arr = v => Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]);

const items = [];
for (const file of fs.readdirSync(DIR).filter(f => f.endsWith('.json')).sort()) {
  let p;
  try { p = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')); }
  catch (e) { console.warn('Skipping ' + file + ': ' + e.message); continue; }
  if (!p.name) { console.warn('Skipping ' + file + ': no name'); continue; }
  if (p.draft) continue;
  const cats = arr(p.cats).filter(c => sectorOf(c));
  if (!cats.length) cats.push('miscellaneous-items');
  const derived = [...new Set(cats.map(sectorOf))];
  const stored = arr(p.sectors);
  const sameSet = stored.length === derived.length && derived.every(s => stored.includes(s));
  const img = arr(p.img).map(x => typeof x === 'string' ? x : (x && x.src) || '').filter(Boolean);
  const fill = arr(p.fill);
  items.push({
    id: p.id || file.replace(/\.json$/, ''),
    name: String(p.name),
    desc: String(p.desc || ''),
    ...(p.specs && String(p.specs).trim() ? { specs: String(p.specs).trim() } : {}),
    cats,
    sectors: sameSet ? stored : derived,
    mats: arr(p.mats),
    opts: arr(p.opts).filter(o => o && o.name && arr(o.choices).length)
                     .map(o => ({ name: String(o.name), choices: arr(o.choices).map(String).map(s => s.trim()).filter(Boolean) })),
    img,
    stock: p.stock !== false,
    fill: img.map((_, k) => fill.length === img.length ? !!fill[k] : false),
    _order: typeof p.order === 'number' ? p.order : 1e9
  });
}
items.sort((a, b) => a._order - b._order || a.name.localeCompare(b.name));
items.forEach(i => delete i._order);
fs.writeFileSync(path.join(__dirname, 'products.js'), 'window.PRODUCTS=' + JSON.stringify(items) + ';\n');
console.log('Built products.js with ' + items.length + ' products');
