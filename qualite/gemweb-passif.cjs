// Ancien site (Gemweb) : la liste des créances que le dirigeant vérifie ne doit ni recouvrir la
// colonne de droite, ni sortir de son cadre, à chaque largeur.
// La vraie page est derrière une connexion : elle est RECONSTITUÉE ici (classes publiques de Gemweb,
// données fictives). Un vert ne remplace pas un regard sur la page réelle.
// Usage : node gemweb-passif.cjs <base servant /gemweb/surcouche.css>   rc=1 au premier défaut
const { chromium } = require('playwright');

const li = (l, v) => `<li><label>${l} : </label>${v}</li>`;
const ligne = i => `<tr class="${i % 2 ? 'pair' : 'impair'}">
  <td class="creanceidNumero">${i}</td>
  <td class="creancerefCreancier"><ul>${li('Réf. créancier', 'EXEMPLE-2026-000' + i)}${li('Nature', 'Prestations de services')}</ul></td>
  <td class="creancecivNomComplet"><ul><li>SOCIÉTÉ EXEMPLE NUMÉRO ${i}</li><li>12 rue de l'Exemple</li></ul></td>
  <td class="creancemonDeclare"><ul>${li('Privilégié échu', '12 345,67 €')}${li('Chirographaire échu', '123 456,78 €')}</ul></td>
  <td class="verifPassifobservation"><ul>${li('Observation', 'Montant à vérifier avec les factures du dernier trimestre')}</ul></td>
  <td class="pj"><ul><li><a class="apj pdf" href="#">declaration_creance_exemple_${i}.pdf</a></li></ul></td>
  <td class="reponse"><input type="radio" name="r${i}"><label class="reponseLabel">J'accepte la créance</label><br><input type="radio" name="r${i}"><label class="reponseLabel">Je conteste la créance</label></td></tr>`;
const entetes = ['N°', 'Références', 'Créancier', 'Montant déclaré', 'Observation', 'Pièces jointes', 'Votre réponse'];
const page = base => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>/* règles de Gemweb qui comptent pour la largeur */
  ul{ margin:0; padding:0; list-style:none; } #content-wrap::after{ content:""; display:block; clear:both; }
  TABLE.t-data-grid THEAD TR TH{ white-space:nowrap; } .creancemonDeclare{ width:15%; } label.reponseLabel{ width:200px; max-width:100%; display:inline-block; }
</style><link rel="stylesheet" href="${base}/gemweb/surcouche.css"></head><body><div id="wrap"><div id="content-wrap">
<div id="sidebar"><div id="sidebar-content"><p>Menu du dirigeant</p></div><div id="sidebar-bottom"></div></div>
<div id="main"><div class="webinfo webinfo-dirigeant webinfo-dirigeant-verif-passif"><h1>Vérification du passif</h1><div class="webinfoContent">
<div class="verifPassif verifPassifList"><div class="verifPassifGrid"><div class="t-data-grid"><table class="t-data-grid"><thead><tr>${entetes.map(t => `<th><a href="#">${t}</a></th>`).join('')}</tr></thead>
<tbody>${[1, 2, 3].map(ligne).join('')}</tbody></table></div></div></div></div></div></div></div></div></body></html>`;

(async () => {
  const base = process.argv[2].replace(/\/$/, '');
  const b = await chromium.launch(); let ko = 0;
  for (const w of [390, 667, 844, 932, 1024, 1213, 1214, 1280, 1440, 1920]) {
    const pg = await b.newPage({ viewport: { width: w, height: 800 } });
    await pg.setContent(page(base), { waitUntil: 'networkidle' });
    const r = await pg.evaluate(() => {
      const q = s => document.querySelector(s), R = e => e.getBoundingClientRect();
      const grille = q('div.t-data-grid'), table = q('table.t-data-grid'), main = R(q('#main')), col = R(q('#sidebar'));
      const defile = getComputedStyle(grille).overflowX === 'auto';
      // bord droit réellement visible : le cadre s'il défile, sinon le tableau lui-même
      const droite = defile ? R(grille).right : R(table).right, bas = R(table).bottom, haut = R(table).top;
      return {
        feuille: getComputedStyle(q('#content-wrap')).overflowX === 'hidden' && table.rows.length === 4,
        depasse: Math.max(0, Math.round(droite - main.right)),
        recouvre: col.top < bas && col.bottom > haut ? Math.max(0, Math.round(droite - col.left)) : 0,
        page: document.documentElement.scrollWidth - innerWidth,
        tableau: Math.round(R(table).width), cache: grille.scrollWidth - grille.clientWidth,
        colonneADroite: col.left >= main.right,
      };
    });
    const defauts = [];
    if (!r.feuille) defauts.push('surcouche non chargée ou tableau absent');
    if (r.depasse) defauts.push(`dépasse de ${r.depasse} px`);
    if (r.recouvre) defauts.push(`recouvre la colonne de ${r.recouvre} px`);
    if (r.page > 0) defauts.push(`page plus large que l'écran de ${r.page} px`);
    if (w >= 924 && r.cache > 0) defauts.push(`${r.cache} px à faire défiler alors que la place existe`);
    if (w >= 1214 && !r.colonneADroite) defauts.push('colonne de droite déplacée sans nécessité');
    if (w >= 1214 && r.tableau < 860) defauts.push(`tableau serré : ${r.tableau} px`);
    console.log(defauts.length ? 'ÉCHEC' : 'ok   ', w, 'px : tableau', r.tableau, 'px', defauts.join(' ; '));
    ko += defauts.length; await pg.close();
  }
  await b.close(); process.exit(ko ? 1 : 0);
})();
