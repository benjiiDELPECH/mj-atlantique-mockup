// Vitrine : longueur des lignes de texte. Règle Baymard (baymard.com, « line length readability ») :
// 75 caractères au plus par ligne, espaces compris. Mesure la position réelle de chaque caractère,
// pour tout bloc de texte des trois pages publiques, quelle que soit sa balise, réponses repliées
// comprises. Seules les mentions d'une ligne du pied de page ne sont pas du texte à lire.
// Usage : node vitrine-lignes.cjs <base>   rc=1 au premier défaut
const { chromium } = require('playwright');

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch(); let ko = 0;
  await Promise.all(['/', '/etude', '/contact'].flatMap(u => [390, 1024, 1280, 1440, 1800, 1920, 2560].map(async w => {
    const pg = await b.newPage({ viewport: { width: w, height: 800 } });
    await pg.goto(base + u, { waitUntil: 'networkidle' });
    // Réponses repliées (foire aux questions) : ouvertes avant la mesure, sinon jamais contrôlées.
    await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    const textes = await pg.evaluate(() => [...document.body.querySelectorAll('*')]
      .filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !getComputedStyle(e).display.startsWith('inline'))
      .filter(e => e.getClientRects().length && !e.closest('nav, header'))
      .map(e => {
        const marche = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), lignes = {}; let n;
        while ((n = marche.nextNode())) for (let i = 0; i < n.length; i++) {
          const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
          const c = r.getClientRects()[0]; if (c && c.width) { const k = Math.round((c.top + c.bottom) / 20); lignes[k] = (lignes[k] || 0) + 1; }
        }
        const v = Object.values(lignes);
        return { max: v.length > 1 || !e.closest('footer') ? Math.max(0, ...v) : 0, debut: e.textContent.trim().slice(0, 40) };
      }).filter(x => x.max));
    const longs = textes.filter(x => x.max > 75);
    console.log(longs.length || !textes.length ? 'ÉCHEC' : 'ok   ', w, 'px :', u, '|', textes.length, 'textes,', Math.max(0, ...textes.map(x => x.max)), 'caractères au plus', longs.map(x => `« ${x.debut}… » ${x.max}`).join(' ; '));
    ko += longs.length + !textes.length;
    await pg.close();
  })));
  await b.close(); process.exit(ko ? 1 : 0);
})();
