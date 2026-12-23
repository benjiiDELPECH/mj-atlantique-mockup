// Ancien site (Gemweb) : longueur des lignes de texte. Règle Baymard (baymard.com, « line length
// readability ») : 50 à 75 caractères par ligne, espaces compris.
// Mesure la position réelle de chaque caractère, dans les formes de texte vues sur le site public :
// paragraphes, listes, tailles posées à la main dans l'éditeur, encadrés, pages « Plan » et « Étude ».
// Usage : node gemweb-lignes.cjs <base servant /gemweb/surcouche.css>   rc=1 au premier défaut
const { chromium } = require('playwright');

const T = "Votre déclaration de créance constitue un acte de procédure judiciaire et doit impérativement être signée par une personne disposant d'un pouvoir spécifique de représenter votre entreprise pour cette formalité ; le pouvoir doit être joint à la déclaration si celle-ci n'est pas signée par le représentant légal de l'entreprise.";
const taille = s => `<span style="font-size: ${s};">${T}</span>`;
const bloc = (nom, html) => html.replace(/^<(\w+)/, `<$1 data-bloc="${nom}"`);
const page = (base, corps, plan) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="stylesheet" href="${base}/gemweb/surcouche.css"></head><body><div id="wrap"><div id="content-wrap">
${plan ? `<div id="plan"><h1>Plan</h1><div class="sideWarnBlock">${corps}</div></div>` : `<div id="sidebar"><div id="sidebar-content"><p>Menu</p></div></div><div id="main"><div class="webinfo"><div class="webinfoContent">${corps}</div></div><div class="webinfo webinfo-etude" id="info1594"><div class="webinfoContent">${ETUDE}</div></div></div>`}
</div></div></body></html>`;
// page « Étude » : adresses alignées par des espaces insécables, ligne d'étoiles en séparateur ; ne pas les couper
const ETUDE = `<p data-bloc="paragraphe Étude" style="text-align: center;">${taille('medium')}</p><p data-ligne="adresse mail"><span style="font-size: medium;">Les plans :</span>${'&nbsp;'.repeat(75)}<span style="font-size: medium;">plan@</span><span style="font-size: medium;">mj-atlantique.fr</span></p><p data-ligne="adresse la plus longue"><span style="font-size: medium;">Le passif, les créanciers, les revendications :${'&nbsp;'.repeat(8)}passif@</span><span style="font-size: medium;">mj-atlantique.fr</span></p><p class="MsoHeader" data-ligne="étoiles">${'*'.repeat(106)}</p>`;
const MAIN = [
  bloc('paragraphe', `<p>${T}</p>`),
  bloc('paragraphe 12 px', `<p class="MsoHeader">${taille('12px')}</p>`),
  bloc('paragraphe 14 px', `<p>${taille('14px')}</p>`),
  bloc('paragraphe medium', `<p>${taille('medium')}</p>`),
  bloc('paragraphe 18 px', `<p>${taille('18px')}</p>`),
  `<ul>${bloc('liste', `<li>${T}</li>`)}</ul>`,
  bloc('encadré', `<div class="infocontent" style="font-size:13px">${T}</div>`),
  `<div class="t-beaneditor"><div class="t-beaneditor-row">${bloc('aide de formulaire', `<em class="warning">${T}</em>`)}</div></div>`,
].join('');

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch(); let ko = 0;
  const COLONNES = bloc('paragraphe en colonnes', `<p>${T}</p>`) + `<p>${T}</p>`.repeat(9);
  const cas = [390, 1024, 1200, 1268, 1280, 1440, 1600, 1720, 1800, 2200, 2560].flatMap(w => [[w, MAIN, false], [w, COLONNES, false], [w, bloc('plan', `<p>${T}</p>`), true]]);
  const mesures = await Promise.all(cas.map(async ([w, corps, plan]) => {
    const pg = await b.newPage({ viewport: { width: w, height: 800 } });
    await pg.setContent(page(base, corps, plan), { waitUntil: 'networkidle' });
    const r = await pg.evaluate(() => [...document.querySelectorAll('[data-bloc]')].map(e => {
      const marche = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), lignes = {}; let n;
      while ((n = marche.nextNode())) for (let i = 0; i < n.length; i++) {
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const c = r.getClientRects()[0]; if (c) { const k = Math.round(c.bottom / 6); lignes[k] = (lignes[k] || 0) + 1; }
      }
      const v = Object.values(lignes).slice(0, -1); // la dernière ligne est souvent incomplète
      const t = e.querySelector('span') || e;
      return { nom: e.dataset.bloc, max: Math.max(...v), moyenne: Math.round(v.reduce((a, x) => a + x, 0) / v.length), taille: parseFloat(getComputedStyle(t).fontSize) };
    }));
    const coupes = await pg.evaluate(() => [...document.querySelectorAll('[data-ligne]')].filter(e => e.getBoundingClientRect().height > 40).map(e => e.dataset.ligne));
    if (w >= 1024 && coupes.length) { console.log('ÉCHEC', w, 'px : coupé en deux :', coupes.join(', ')); ko++; }
    await pg.close(); return [w, r];
  }));
  for (const [w, r] of mesures) for (const m of r) {
    const d = [];
    if (m.max > 75) d.push(`ligne de ${m.max} caractères (75 au plus)`);
    if (w >= 1024 && m.moyenne < 50) d.push(`lignes de ${m.moyenne} caractères en moyenne (50 au moins)`);
    if (/^(paragraphe|liste|plan)/.test(m.nom) && m.taille < 16) d.push(`texte de ${m.taille} px (16 au moins)`);
    console.log(d.length ? 'ÉCHEC' : 'ok   ', w, 'px :', m.nom, '|', m.moyenne, 'en moyenne,', m.max, 'au plus', d.join(' ; '));
    ko += d.length;
  }
  if (!mesures.every(([, r]) => r.length)) { console.log('ÉCHEC aucun texte mesuré'); ko++; }
  await b.close(); process.exit(ko ? 1 : 0);
})();
