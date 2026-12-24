// Ancien site (Gemweb), toutes les pages en paysage : la page va d'un bord à l'autre de l'écran, le texte
// occupe la largeur en colonnes, les annonces passent à trois de front, et la connexion reste en
// haut à droite (les pages de l'étude disent « juste à droite de cette page »).
// Pages RECONSTITUÉES (classes publiques de Gemweb, textes fictifs). La longueur des lignes est tenue
// par gemweb-lignes.cjs.
// Usage : node gemweb-paysage.cjs <base servant /gemweb/surcouche.css>   rc=1 au premier défaut
const { chromium } = require('playwright');

const T = "Votre déclaration de créance constitue un acte de procédure judiciaire et doit être signée par une personne disposant d'un pouvoir spécifique de représenter votre entreprise pour cette formalité.";
const p = n => `<p>${T}</p>`.repeat(n);
const connexion = `<div id="loginform"><form id="formLogin"><p class="deploiement">Dernière mise à jour : 23/12/2026</p>
<div class="field"><label>Identifiant :</label><input type="text"></div><div class="field"><label>Mot de passe :</label><input type="password"></div>
<div class="field"><input type="submit" class="button gray medium" value="Se connecter"></div><div class="field"><a href="#">Mot de passe oublié ?</a></div></form></div>`;
const annonce = i => `<tr><td class="regActifLib"><a href="#">Bien numéro ${i}</a></td><td class="regActifSousTypeLib">Biens immobiliers</td><td class="bienCodePostal">17000 LA ROCHELLE</td><td class="monEstimation">750 000,00</td></tr>`;
const PAGES = {
  'texte sans sous-titre': `<div class="webinfo"><h1>Titre</h1><div class="webinfoContent">${p(10)}</div></div>`,
  // page Dirigeant : une seule phrase, entourée de paragraphes vides
  'texte court': `<div class="webinfo"><h1>Titre</h1><div class="webinfoContent"><p>&nbsp;</p><p>&nbsp;</p><p>Demandez votre identifiant au</p><p>Mandataire Judiciaire</p><p>afin d'accéder au dossier.</p><p>&nbsp;</p></div></div>`,
  'texte avec sous-titres': `<div class="webinfo"><h1>Titre</h1><div class="webinfoContent">${p(2)}<section><h2>Première partie</h2><h3>Étapes</h3><ul>${`<li>${T}</li>`.repeat(5)}</ul></section><h2>Deuxième partie</h2>${p(6)}</div></div>`,
  // accueil : la colonne de droite, plus haute que le texte, laissait un grand vide sous lui
  accueil: `<div class="webinfo webinfo-accueil"><div class="webinfoContent">${p(10)}</div></div>`,
  annonces: `<div id="actif"><div class="webinfo"><h1>Recherche</h1><div class="webinfoContent"><div class="t-data-grid"><table class="t-data-grid"><thead><tr><th><a href="#">Libellé</a></th></tr></thead><tbody>${Array.from({ length: 9 }, (_, i) => annonce(i)).join('')}</tbody></table></div></div></div></div>`,
};
const encadre = t => `<div class="sideBlock"><h1>${t}</h1><div class="sideWarnBlock"><p>${T}</p></div></div>`;
const menu = (classe, t, n) => `<div class="sideBlock"><div class="${classe}"><h1>${t}</h1></div><ul class="sidemenu">${`<li><a href="#">Maître Exemple, Commissaire de Justice à La Rochelle</a></li>`.repeat(n)}</ul></div>`;
const DROITE = `<div class="freeInfo"><div id="chart_naf" style="height:300px"></div><p><a href="#">Voir en grand</a></p></div>${encadre('Certification')}${encadre('Questionnaire')}${menu('menuSideTitlerecherche', 'Recherche', 2)}${menu('menuSideTitleLinkLink', 'Liens', 7)}`;
const page = (base, corps) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>#content-wrap::after{content:"";display:block;clear:both}</style>
<link rel="stylesheet" href="${base}/gemweb/surcouche.css"></head><body><div id="wrap"><div id="header"><div id="header-content"></div><div id="imageBandeauContainer"></div></div>
<div id="content-wrap"><div id="sidebar"><div id="sidebar-content">${connexion}${corps === PAGES.accueil ? DROITE : ''}</div><div id="sidebar-bottom"></div></div><div id="main">${corps}</div></div><div id="footer-wrap">La Rochelle</div></div></body></html>`;

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch(); let ko = 0;
  // 1200 et 1268 : fenêtre qui n'est pas en plein écran, ou navigateur avec une barre latérale
  const cas = [390, 1024, 1200, 1268, 1280, 1440, 1800, 1920, 2560].flatMap(w => Object.keys(PAGES).map(k => [w, k]));
  const res = await Promise.all(cas.map(async ([w, k]) => {
    const pg = await b.newPage({ viewport: { width: w, height: 900 } });
    await pg.setContent(page(base, PAGES[k]), { waitUntil: 'networkidle' });
    const r = await pg.evaluate(async () => {
      // le diaporama de Gemweb s'arrête sur une erreur et laisse le bandeau vide un chargement sur trois
      const fond = (getComputedStyle(document.querySelector('#imageBandeauContainer')).backgroundImage.match(/url\("(.+?)"\)/) || [])[1];
      const photo = fond ? await new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = fond; }) : 0;
      const colonnes = e => new Set([...e.getClientRects()].map(c => Math.round(c.left))).size;
      const R =e => e.getBoundingClientRect(), q = s => document.querySelector(s), main = R(q('#main')), col = R(q('#loginform'));
      const blocs = ['.menuSideTitlerecherche', '.menuSideTitleLinkLink'].map(s => q(s)?.closest('.sideBlock')).filter(Boolean).map(R);
      const reste = [...document.querySelectorAll('#sidebar-content > :is(#loginform, .freeInfo, .sideBlock:not(:has(.sidemenu)))')].map(R);
      const texte = Math.max(0, ...[...document.querySelectorAll('#main p')].map(e => R(e).bottom));
      const droites = [...document.querySelectorAll('#main :is(p, li)')].flatMap(e => { const z = document.createRange(); z.selectNodeContents(e); return [...z.getClientRects()].map(c => c.right); });
      const cartes = [...document.querySelectorAll('#main tbody tr')].map(R);
      return {
        photo, coupes: [...document.querySelectorAll('#main :is(p, ul)')].filter(e => colonnes(e) > 1).length,
        departs: new Set([...document.querySelectorAll('#main p')].map(e => Math.round(R(e).left))).size,
        dessous: getComputedStyle(document.documentElement).backgroundColor === getComputedStyle(q('#footer-wrap')).backgroundColor,
        feuille: getComputedStyle(q('#header')).backgroundColor === 'rgb(0, 22, 86)',
        page: Math.round(R(q('#wrap')).width), deborde: document.documentElement.scrollWidth - innerWidth,
        occupe: droites.length ? Math.round(100 * (Math.max(...droites) - main.left) / main.width) : null,
        front: cartes.filter(c => Math.abs(c.top - cartes[0].top) < 2).length,
        blocs: blocs.length, sousLeTexte: blocs.every(c => c.top >= texte && c.left < main.right - 100),
        trous: Math.round(Math.max(0, ...reste.slice(1).map((c, i) => c.top - reste[i].bottom))),
        connexionADroite:col.left >= main.right - 1 && col.top - main.top < 60,
      };
    });
    await pg.close(); return [w, k, r];
  }));
  for (const [w, k, r] of res) {
    const d = [];
    if (!r.feuille) d.push('surcouche non chargée');
    if (r.deborde > 0) d.push(`page plus large que l'écran de ${r.deborde} px`);
    if (!r.photo) d.push('bandeau sans photo quand le diaporama s\'arrête');
    if (r.coupes) d.push(`${r.coupes} paragraphes ou listes coupés entre deux colonnes`);
    if (r.page < w - 1) d.push(`page de ${r.page} px sur un écran de ${w}`);
    if (w >= 1024 && !r.connexionADroite) d.push('la connexion n\'est plus en haut à droite');
    if (k === 'accueil' && r.blocs !== 2) d.push('« Recherche » et « Liens » introuvables');
    if (k === 'accueil' && w >= 1200 && !r.sousLeTexte) d.push('« Recherche » et « Liens » ne sont pas sous le texte');
    if (k === 'accueil' && w >= 1200 && r.trous > 40) d.push(`trou de ${r.trous} px dans la colonne de droite`);
    if (!r.dessous)d.push('bande grise sous le pied de page quand la page est courte');
    if (k === 'texte court' && r.departs > 1) d.push(`une phrase courte répartie sur ${r.departs} colonnes`);
    if (w >= 1200 && r.occupe !== null && k !== 'texte court' && r.occupe < 85) d.push(`le texte n'occupe que ${r.occupe} % de la largeur`);
    if (w >= 1440 && k === 'annonces' && r.front < 3) d.push(`${r.front} annonces de front (3 attendues)`);
    console.log(d.length ? 'ÉCHEC' : 'ok   ', w, 'px :', k, '| page', r.page, 'px', r.occupe === null ? `, ${r.front} de front` : `, texte sur ${r.occupe} %`, d.join(' ; '));
    ko += d.length;
  }
  await b.close(); process.exit(ko ? 1 : 0);
})();
