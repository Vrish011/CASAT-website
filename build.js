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
    ...(p.code != null && String(p.code).trim() ? { code: String(p.code).trim() } : {}),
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
    _slug: file.replace(/\.json$/, ''),
    _order: typeof p.order === 'number' ? p.order : 1e9
  });
}
items.sort((a, b) => a._order - b._order || a.name.localeCompare(b.name));
writeAdminPictures();
items.forEach(i => { delete i._order; delete i._slug; });
fs.writeFileSync(path.join(__dirname, 'products.js'), 'window.PRODUCTS=' + JSON.stringify(items) + ';\n');
console.log('Built products.js with ' + items.length + ' products');

// Builds admin/pictures.css: product pictures in the admin list, and a name and picture on each category heading.
function writeAdminPictures() {
  const str = v => '"' + v.replace(/["\\\n\r\f<]/g, c => '\\' + c.charCodeAt(0).toString(16) + ' ') + '"';
  const url = v => 'url(' + str(/^(https?:)?\//.test(v) ? encodeURI(decodeURI(v)) : '/' + encodeURI(v)) + ')';
  const safeUrl = v => { try { return url(v); } catch (e) { return 'url(' + str(v) + ')'; } };
  const names = {};
  const cfg = fs.readFileSync(path.join(__dirname, 'admin', 'config.yml'), 'utf8');
  for (const m of cfg.matchAll(/\{ label: "([^"]+?)\s+\(([^)]+)\)", value: "([^"]+)" \}/g)) names[m[3]] = m[1];
  const L = 'a[href*="/collections/products/entries/"]';
  let css = '/* Made automatically by build.js. Do not edit. */\n'
    + `li:has(> ${L}){content-visibility:auto;contain-intrinsic-size:auto 76px}\n`
    + `${L}:has(> h2){display:flex;align-items:center;gap:18px;min-height:76px;padding:8px 20px 8px 14px}\n`
    + `${L}:has(> h2)::before{content:"";flex:none;width:68px;height:60px;background:var(--pic,none) center/contain no-repeat}\n`
    + `${L}:has(> h2) > h2{flex:1}\n`
    + `${L}:has(> div)::after{content:"";display:block;height:135px;background:var(--pic,none) center/contain no-repeat}\n`;
  for (const i of items) if (i.img[0]) {
    const hrefs = [...new Set([i._slug, encodeURIComponent(i._slug), encodeURI(i._slug)])];
    css += hrefs.map(h => `a[href$=${str('/collections/products/entries/' + h)}]`).join(',') + `{--pic:${safeUrl(i.img[0])}}\n`;
  }
  for (const c of Object.keys(names)) {
    const p = items.find(i => i.cats[0] === c && i.img[0]);
    const h = `[id=${str('Category' + c)}] > h2`;
    css += `${h}{font-size:0;display:flex;align-items:center;gap:14px;margin:26px 0 14px 12px}\n${h}::after{content:${str(names[c])};font-size:22px}\n`;
    if (p) css += `${h}::before{content:"";width:64px;height:64px;border-radius:6px;background:#fff ${safeUrl(p.img[0])} center/contain no-repeat}\n`;
  }
  fs.writeFileSync(path.join(__dirname, 'admin', 'pictures.css'), css);
}
