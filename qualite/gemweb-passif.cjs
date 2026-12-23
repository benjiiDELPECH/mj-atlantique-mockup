// Ancien site (Gemweb), page « vérification du passif » du dirigeant, en paysage : le tableau prend
// toute la largeur, rien ne déborde ni ne se chevauche, chaque ligne se lit d'un regard.
// La vraie page est derrière une connexion : elle est RECONSTITUÉE ici (classes et règles publiques de
// Gemweb, données fictives). Un vert ne remplace pas un regard sur la page réelle.
// Usage : node gemweb-passif.cjs <base servant /gemweb/surcouche.css>   rc=1 au premier défaut
const { chromium } = require('playwright');

const LIGNES = 30;
const li = (l, v) => `<li><label>${l}</label>${v}</li>`;
const reponse = (i, t) => `<input type="radio" name="r${i}"><label class="reponseLabel">${t}</label><br>`;
const ligne = i => `<tr class="${i % 2 ? 'pair' : 'impair'}">
  <td class="creanceidNumero">${i}</td>
  <td class="creancerefCreancier"><ul>${li('Réf. créancier', 'EXEMPLE-2026-000' + i)}${li('Nature', 'Prestations de services')}</ul></td>
  <td class="creancecivNomComplet"><ul><li>SOCIÉTÉ EXEMPLE NUMÉRO ${i}</li><li>12 rue de l'Exemple</li><li>17000 LA ROCHELLE</li></ul></td>
  <td class="creancemonDeclare"><ul>${li('Privilégié échu', '12 345,67 €')}${li('Chirographaire échu', '1 123 456,78 €')}</ul></td>
  <td class="verifPassifobservation"><ul>${li('Observation', 'Montant à vérifier avec les factures du dernier trimestre')}</ul></td>
  <td class="pj"><ul><li><a class="apj pdf" href="#">declaration_creance_exemple_${i}.pdf</a></li></ul></td>
  <td class="reponse"><div class="t-beaneditor">${reponse(i, "J'accepte la créance")}${reponse(i, 'Je conteste la créance')}${reponse(i, 'Je souhaite réfléchir')}</div></td></tr>`;
const entetes = ['N°', 'Références', 'Créancier', 'Montant déclaré', 'Observation', 'Pièces jointes', 'Votre réponse'];
// colonne de droite de Gemweb : la connexion, puis des menus (forme relevée sur la page « Salarié »)
const COLONNE = `<div id="loginform"><form id="formLogin"><p class="deploiement">Dernière mise à jour : 23/12/2026</p><div class="field"><label>Identifiant :</label><input type="text" size="12"></div><div class="field"><label>Mot de passe :</label><input type="password" size="12"></div><div class="field"><input type="submit" class="button gray medium" value="Se connecter"></div><div class="field"><a href="#">Mot de passe oublié ?</a></div></form></div>
<div class="sideBlock"><div class="menuSideTitleLink"><h1>Informations</h1></div><ul class="sidemenu"><li><div class="linkInfo"><a href="#">Mes dossiers</a></div></li><li><div class="linkInfo"><a href="#">Vérification du passif</a></div></li></ul></div>`;
const page = base => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>/* règles relevées dans styles.css, two_col.css et gemweb.css qui comptent ici */
  #content-wrap::after{ content:""; display:block; clear:both; } #imageBandeauContainer{ height:100px; }
  TABLE.t-data-grid THEAD TR TH{ white-space:nowrap; }
  .verifPassif .t-data-grid{ width:100%; } .verifPassifGrid .creanceidNumero{ display:table-cell; vertical-align:top; }
  .verifPassifGrid td ul{ list-style:none; margin:0; padding:0; } .verifPassifGrid .creancemonDeclare{ width:15%; }
  .verifPassifGrid .creancemonDeclare ul{ text-align:right; } .verifPassifGrid ul label::after{ content:" : "; }
  #main .verifPassifGrid li{ margin:0; } #main .verifPassifGrid li label{ text-align:left; display:inline; }
  .verifPassif DIV.t-beaneditor label{ text-align:left; width:100%; }
  DIV.t-beaneditor label.reponseLabel{ width:95%; display:inline-block; vertical-align:top; margin-left:5px; }
</style><link rel="stylesheet" href="${base}/gemweb/surcouche.css"></head><body><div id="wrap">
<div id="header"><div id="header-content"><div id="header-title"><span class="mj-nom">Étude</span></div></div></div><div id="imageBandeauContainer"></div>
<div id="content-wrap"><div id="sidebar"><div id="sidebar-content">${COLONNE}</div><div id="sidebar-bottom"></div></div>
<div id="main"><div class="webinfo webinfo-dirigeant webinfo-dirigeant-verif-passif"><h1>Vérification du passif</h1><div class="webinfoContent">
<div class="verifPassif verifPassifList"><div class="verifPassifGrid"><div class="t-data-grid"><table class="t-data-grid"><thead><tr>${entetes.map(t => `<th><a href="#">${t}</a></th>`).join('')}</tr></thead>
<tbody>${Array.from({ length: LIGNES }, (_, i) => ligne(i + 1)).join('')}</tbody></table></div></div></div></div></div></div></div></div></body></html>`;

async function largeur(b, base, w) {
  const pg = await b.newPage({ viewport: { width: w, height: 800 } });
  await pg.setContent(page(base), { waitUntil: 'networkidle' });
  const r = await pg.evaluate(() => {
    const q = s => document.querySelector(s), R = e => e.getBoundingClientRect(), tous = s => [...document.querySelectorAll(s)];
    const grille = q('div.t-data-grid'), table = q('table.t-data-grid'), main = R(q('#main')), col = R(q('#sidebar'));
    const cadre = getComputedStyle(q('#content-wrap')), defile = getComputedStyle(grille).overflowX === 'auto';
    // bord droit réellement visible : le cadre s'il défile, sinon le tableau lui-même
    const droite = defile ? R(grille).right : R(table).right, bas = R(table).bottom, haut = R(table).top;
    // position réelle des caractères : hauteur de chaque morceau de texte, puis nombre de lignes distinctes
    const textes = e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter(c => c.width > 1).map(c => (c.top + c.bottom) / 2); };
    const lignes = e => textes(e).sort((a, z) => a - z).reduce((n, y, i, t) => n + (i && y - t[i - 1] > 8 ? 1 : 0), 1);
    const centre = e => { const c = R(e); return (c.top + c.bottom) / 2; };
    return {
      feuille: getComputedStyle(q('#header')).backgroundColor === 'rgb(0, 22, 86)' && table.rows.length > 1,
      depasse: Math.max(0, Math.round(droite - main.right)),
      barre: Math.round(col.height), dessous: Math.round(col.bottom - haut),
      champs: new Set(tous('#loginform input').map(e => Math.round(centre(e) / 12))).size,
      recouvre: col.top < bas && col.bottom > haut ? Math.max(0, Math.round(droite - col.left)) : 0,
      page: document.documentElement.scrollWidth - innerWidth,
      tableau: Math.round(R(table).width), cache: grille.scrollWidth - grille.clientWidth,
      utile: Math.round(R(q('#content-wrap')).width - parseFloat(cadre.paddingLeft) - parseFloat(cadre.paddingRight)),
      marge: Math.round(Math.max(R(table).left, innerWidth - R(table).right)),
      montants: tous('.creancemonDeclare li').filter(e => lignes(e) > 1).length,
      fichiers: tous('a.apj').filter(e => lignes(e) > 1).length,
      reponses: tous('label.reponseLabel').filter(e => { const p = e.previousElementSibling; return Math.abs(centre(p) - Math.min(...textes(e))) > 5 || R(e).left < R(p).right; }).length,
      titres: Math.round(R(table.tHead).height),
      vide: Math.round(R(table.rows[1]).height),
      bandeau: Math.round(R(q('#imageBandeauContainer')).height),
    };
  });
  // en-tête encore visible quand on est au milieu de la liste
  const entete = await pg.evaluate(() => { const t = document.querySelectorAll('table.t-data-grid tbody tr')[15]; t.scrollIntoView({ block: 'center' }); const c = document.querySelector('table.t-data-grid thead th').getBoundingClientRect(); return c.top >= -1 && c.top < 60 && document.elementFromPoint(c.left + 10, c.top + 10)?.closest('th') !== null; });
  const fond = () => pg.evaluate(() => getComputedStyle(document.querySelectorAll('table.t-data-grid tbody tr')[15].cells[2]).backgroundColor);
  await pg.mouse.move(0, 0); const avant = await fond();
  await pg.locator('table.t-data-grid tbody tr').nth(15).locator('td').nth(2).hover(); const survol = await fond();
  await pg.close();

  const d = [], grand = w >= 861;
  if (!r.feuille) d.push('surcouche non chargée ou tableau absent');
  if (r.depasse) d.push(`dépasse de ${r.depasse} px`);
  if (r.recouvre) d.push(`recouvre la colonne de ${r.recouvre} px`);
  // la connexion et le menu restent au-dessus de la liste, en barre basse : 30 créances plus bas, personne ne les trouve
  if (grand && r.dessous > 0) d.push('connexion et menu tombés sous la liste');
  if (grand && r.barre > 130) d.push(`barre de connexion de ${r.barre} px de haut`);
  if (w >= 1000 && r.champs > 1) d.push('champs de connexion sur plusieurs lignes');
  if (r.page > 0) d.push(`page plus large que l'écran de ${r.page} px`);
  // au pire sept liens de tri sur trois rangées de 44 px, la hauteur qu'il faut au doigt
  if (!grand && r.titres > 140) d.push(`titres de colonnes : ${r.titres} px au-dessus des fiches`);
  if (w >= 1000 && r.cache > 0) d.push(`${r.cache} px à faire défiler alors que la place existe`);
  if (r.montants) d.push(`${r.montants} montants coupés sur deux lignes`);
  if (r.reponses) d.push(`${r.reponses} réponses séparées de leur bouton`);
  if (r.bandeau) d.push(`photo de ${r.bandeau} px au-dessus du tableau`);
  if (grand && r.tableau < r.utile - 1) d.push(`tableau de ${r.tableau} px pour ${r.utile} px disponibles`);
  if (w >= 1000 && r.marge > 24) d.push(`${r.marge} px de marge entre le tableau et le bord de l'écran`);
  if (w >= 1440 && r.fichiers) d.push(`${r.fichiers} noms de fichiers coupés`);
  if (w >= 1200 && r.vide > 130) d.push(`ligne trop haute : ${r.vide} px`);
  if (w >= 1200 && !entete) d.push("l'en-tête disparaît quand on descend");
  if (grand && avant === survol) d.push('la ligne survolée ne se distingue pas');
  console.log(d.length ? 'ÉCHEC' : 'ok   ', w, 'px : tableau', r.tableau, 'px, ligne', r.vide, 'px', d.join(' ; '));
  return d.length;
}

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch();
  const defauts = await Promise.all([390, 667, 844, 932, 1024, 1199, 1200, 1280, 1366, 1440, 1800, 1920, 2560].map(w => largeur(b, base, w)));
  // impression : la feuille sort en paysage (largeur > hauteur dans le PDF)
  const pg = await b.newPage(); await pg.setContent(page(base), { waitUntil: 'networkidle' });
  const pdf = (await pg.pdf({ preferCSSPageSize: true })).toString('latin1');
  const [, l, h] = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(pdf) || [];
  const paysage = Number(l) > Number(h);
  console.log(paysage ? 'ok   ' : 'ÉCHEC', `impression : page de ${l} × ${h} points`);
  await b.close(); process.exit(defauts.some(Boolean) || !paysage ? 1 : 0);
})();
