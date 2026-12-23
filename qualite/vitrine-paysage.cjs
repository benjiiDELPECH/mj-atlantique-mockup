// Vitrine en paysage : les trois pages publiques prennent l'écran (1600 px au plus, comme l'ancien
// site), sans déborder, et aucune section ne laisse sa moitié droite vide sur un écran d'ordinateur.
// La longueur des lignes est tenue par vitrine-lignes.cjs.
// Usage : node vitrine-paysage.cjs <base>   rc=1 au premier défaut
const { chromium } = require('playwright');

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch(); let ko = 0;
  await Promise.all(['/', '/etude', '/contact'].flatMap(u => [390, 1024, 1280, 1440, 1800, 1920].map(async w => {
    const pg = await b.newPage({ viewport: { width: w, height: 900 } });
    await pg.goto(base + u, { waitUntil: 'networkidle' });
    const r = await pg.evaluate(() => {
      const vus = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length);
      const droite = e => {
        // bord droit de ce qui se voit : texte réellement écrit, cartes bordées, encadrés colorés
        const z = document.createRange(); z.selectNodeContents(e);
        const texte = [...e.querySelectorAll('*')].filter(x => x.getClientRects().length && [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
          .flatMap(x => { z.selectNodeContents(x); return [...z.getClientRects()].map(c => c.right); });
        const visible = s => parseFloat(s.borderRightWidth) > 0 || !['transparent', 'rgba(0, 0, 0, 0)'].includes(s.backgroundColor);
        const cadres = [...e.querySelectorAll('*')].filter(x => x.getClientRects().length && visible(getComputedStyle(x))).map(x => x.getBoundingClientRect().right);
        return Math.max(0, ...texte, ...cadres);
      };
      return {
        deborde: document.documentElement.scrollWidth - innerWidth,
        cadres: vus('.wrap, .head-in, .hero-in, .hero-strip-in, .hero-mja-in').map(e => Math.round(e.getBoundingClientRect().width)),
        // sections centrées exclues : leur texte est au milieu, pas à gauche
        sections: vus('section > .wrap').filter(e => getComputedStyle(e).textAlign !== 'center').map(e => {
          const c = e.getBoundingClientRect(), m = parseFloat(getComputedStyle(e).paddingLeft), utile = c.width - 2 * m;
          return { titre: (e.querySelector('h2') || e).textContent.trim().slice(0, 45), occupe: Math.round(100 * (droite(e) - c.left - m) / utile) };
        }),
      };
    });
    const d = [], attendu = Math.min(w, 1600);
    if (r.deborde > 0) d.push(`page plus large que l'écran de ${r.deborde} px`);
    if (!r.cadres.length || !r.sections.length) d.push('aucune section trouvée');
    const etroits = r.cadres.filter(x => x < attendu - 1);
    if (etroits.length) d.push(`${etroits.length} blocs limités à ${Math.min(...etroits)} px (${attendu} attendus)`);
    if (w >= 1280) d.push(...r.sections.filter(s => s.occupe < 80).map(s => `« ${s.titre} » n'occupe que ${s.occupe} % de la largeur`));
    console.log(d.length ? 'ÉCHEC' : 'ok   ', w, 'px :', u, '| cadres', Math.min(...r.cadres), 'px, sections', Math.min(...r.sections.map(s => s.occupe)), '% au moins', d.join(' ; '));
    ko += d.length;
    await pg.close();
  })));
  await b.close(); process.exit(ko ? 1 : 0);
})();
