#!/usr/bin/env node
/**
 * Generates the PDF evaluation corpus AND its ground truth from one source, so the truth is
 * independent of EDUVORA's extractor: every page's real text (with "4²", "Δx / Δt", the text
 * inside pictures…) is written to <name>.truth.json next to <name>.pdf.
 *
 * Optional tool (the PDFs are committed): needs Playwright's Chromium, which is NOT a project
 * dependency. Run it from a folder where `playwright` is installed:
 *   PLAYWRIGHT_DIR=/path/with/node_modules/playwright node scripts/fixtures/eval/make-corpus.mjs
 */
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.PLAYWRIGHT_DIR ? join(process.env.PLAYWRIGHT_DIR, "package.json") : import.meta.url);
const { chromium } = require("playwright");

/* ------------------------------------------------------------------ blocks
 * h1/h2/h3/p: html text · ol: items · eq: formula (html) · table: rows · svg: chart (labels)
 * img: text that exists ONLY as a picture · cols: two-column paragraphs · cover · blank
 * `truth` overrides the plain-text truth of a block (fractions, superscripts…).
 */
const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const plain = (html) =>
  html
    .replace(/<sup>(\d+)<\/sup>/g, (_, d) => [...d].map((c) => SUP[c]).join(""))
    .replace(/<[^>]+>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");

const css = `<style>body{font-family:Georgia,'Noto Naskh Arabic',serif;font-size:12.5pt;line-height:1.45;margin:0}
.pg{height:255mm;position:relative;padding:0 4mm;break-after:page;overflow:hidden}.pg:last-child{break-after:auto}
.hdr{font-size:9pt;color:#666;border-bottom:1px solid #ccc;margin-bottom:8mm}.ftr{position:absolute;bottom:0;width:100%;text-align:center;font-size:9pt}
h1{font-size:22pt}h2{font-size:16pt;margin:4mm 0}h3{font-size:13pt;margin:3mm 0}
table{border-collapse:collapse;margin:3mm 0}td,th{border:1px solid #333;padding:1.5mm 3mm;text-align:center}
.cols{column-count:2;column-gap:8mm}.eq{text-align:center;font-size:14pt;margin:3mm 0}
.frac{display:inline-block;vertical-align:middle;text-align:center}.frac span{display:block}.frac .d{border-top:1px solid}</style>`;

function renderBlock(b) {
  switch (b.t) {
    case "h1": case "h2": case "h3": case "p": return `<${b.t}>${b.x}</${b.t}>`;
    case "ol": return `<ol>${b.items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
    case "eq": return `<p class="eq">${b.x}</p>`;
    case "table": return `<table>${b.rows.map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th>${c}</th>` : `<td>${c}</td>`)).join("")}</tr>`).join("")}</table>`;
    case "cols": return `<div class="cols">${b.ps.map((p) => `<p>${p}</p>`).join("")}</div>`;
    case "svg": return b.svg;
    case "img": return `<img alt="" src="IMG:${b.id}" style="display:block;margin:4mm auto;width:150mm">`;
    case "cover": return `<h1 style="margin-top:50mm;text-align:center">${b.title}</h1><p style="text-align:center">${b.sub}</p>`;
  }
}
function truthOf(b) {
  if (b.truth !== undefined) return b.truth;
  switch (b.t) {
    case "ol": return b.items.map((i, k) => `${k + 1}. ${plain(i)}`).join("\n");
    case "table": return b.rows.map((r) => r.map(plain).join(" | ")).join("\n");
    case "cols": return b.ps.map(plain).join("\n");
    case "svg": return b.labels.join("\n");
    case "img": return b.text;
    case "cover": return `${b.title}\n${b.sub}`;
    default: return plain(b.x);
  }
}

const frac = (n, d) => `<span class="frac"><span>${n}</span><span class="d">${d}</span></span>`;

/* ------------------------------------------------------------------ docs */
const docs = {
  "d1-theory-cells-en": { lang: "en", header: (c) => `BIO 101 · ${c}`, firstLabel: 19, pages: [
    { cover: true, blocks: [{ t: "cover", title: "Introduction to Cell Biology", sub: "Course notes · BIO 101 · Spring term" }] },
    { h: "Contents", blocks: [{ t: "h2", x: "Contents" }, { t: "p", x: "Chapter 1 The Cell ........ 21<br>Chapter 2 Membrane Transport ........ 23<br>Chapter 3 Cell Division ........ 24", truth: "Chapter 1 The Cell ........ 21\nChapter 2 Membrane Transport ........ 23\nChapter 3 Cell Division ........ 24" }] },
    { h: "Chapter 1", blocks: [
      { t: "h2", x: "Chapter 1 The Cell" },
      { t: "p", x: "A cell is the smallest unit of life that can carry out all the processes of a living organism. Every living thing is made of one or more cells." },
      { t: "h3", x: "1.1 Cell theory" },
      { t: "p", x: "Cell theory is the scientific principle that describes the properties of cells. It has three parts:" },
      { t: "ol", items: ["All living organisms are composed of one or more cells.", "The cell is the basic unit of structure and organization in organisms.", "All cells arise from pre-existing cells."] },
      { t: "h3", x: "1.2 Prokaryotes and eukaryotes" },
      { t: "p", x: "Prokaryotic cells have no nucleus; their DNA floats in a region called the nucleoid. Bacteria are prokaryotes. Eukaryotic cells keep their DNA inside a membrane-bound nucleus. Plants, animals and fungi are eukaryotes. Eukaryotic cells are typically 10 to 100 micrometres across, while prokaryotic cells are usually 1 to 5 micrometres." },
    ] },
    { h: "Chapter 1", blocks: [
      { t: "h3", x: "1.3 Organelles" },
      { t: "cols", ps: [
        "The nucleus is the organelle that stores the cell's genetic material and controls gene expression.",
        "Mitochondria are the organelles that produce most of the cell's ATP through cellular respiration. A muscle cell can contain thousands of mitochondria because it needs a lot of energy.",
        "Ribosomes are small structures that build proteins by reading messenger RNA. They are found in all cells, including prokaryotes.",
        "Chloroplasts are organelles found only in plant cells and algae; they capture light energy for photosynthesis.",
      ] },
    ] },
    { h: "Chapter 2", blocks: [
      { t: "h2", x: "Chapter 2 Membrane Transport" },
      { t: "p", x: "Diffusion is the movement of particles from a region of high concentration to a region of low concentration. It does not require energy." },
      { t: "p", x: "Osmosis is the diffusion of water across a selectively permeable membrane. Water moves toward the side with the higher solute concentration. As a result, a red blood cell placed in pure water swells and can burst." },
      { t: "p", x: "Active transport moves substances against their concentration gradient. It requires energy in the form of ATP, supplied by the mitochondria. The sodium-potassium pump is an example of active transport." },
    ] },
    { h: "Chapter 3", blocks: [
      { t: "h2", x: "Chapter 3 Cell Division" },
      { t: "p", x: "Mitosis is the division of one cell into two genetically identical daughter cells. It happens in four phases, in this order:" },
      { t: "ol", items: ["Prophase: the chromosomes condense and become visible.", "Metaphase: the chromosomes line up at the centre of the cell.", "Anaphase: the sister chromatids are pulled to opposite poles.", "Telophase: two new nuclei form around the separated chromosomes."] },
      { t: "p", x: "Meiosis is a different type of division that produces four haploid cells, each with half the number of chromosomes of the parent cell. Meiosis produces gametes, such as sperm and egg cells." },
    ] },
  ] },

  "d2-tables-economie-fr": { lang: "fr", header: (c) => `ECO 1 · ${c}`, firstLabel: 1, pages: [
    { h: "Chapitre 1", blocks: [
      { t: "h2", x: "Chapitre 1 La demande et l'offre" },
      { t: "p", x: "La demande est la quantité d'un bien que les consommateurs souhaitent acheter à chaque prix. Quand le prix augmente, la quantité demandée diminue : c'est la loi de la demande." },
      { t: "p", x: "L'offre est la quantité d'un bien que les producteurs souhaitent vendre à chaque prix. Quand le prix augmente, la quantité offerte augmente." },
      { t: "p", x: "Le tableau 1 donne la demande et l'offre de pommes sur un marché local." },
      { t: "table", rows: [["Prix (€/kg)", "Quantité demandée (kg)", "Quantité offerte (kg)"], ["2", "80", "10"], ["4", "60", "25"], ["6", "40", "40"], ["8", "25", "55"], ["10", "15", "70"]] },
      { t: "p", x: "<i>Tableau 1 — Demande et offre de pommes.</i>" },
    ] },
    { h: "Chapitre 1", blocks: [
      { t: "h3", x: "1.1 L'équilibre du marché" },
      { t: "p", x: "Le prix d'équilibre est le prix pour lequel la quantité demandée est égale à la quantité offerte. D'après le tableau 1, le prix d'équilibre est de 6 €/kg et la quantité échangée est de 40 kg." },
      { t: "svg", labels: ["Prix (€)", "Offre", "Équilibre (6 € ; 40 kg)", "Demande", "Quantité (kg)"], svg: `<svg width="420" height="260" style="display:block;margin:4mm auto"><line x1="50" y1="220" x2="400" y2="220" stroke="black"/><line x1="50" y1="220" x2="50" y2="20" stroke="black"/>
<line x1="70" y1="40" x2="380" y2="200" stroke="#c33" stroke-width="2"/><line x1="70" y1="200" x2="380" y2="40" stroke="#33c" stroke-width="2"/>
<circle cx="225" cy="120" r="5"/><text x="232" y="115" font-size="12">Équilibre (6 € ; 40 kg)</text>
<text x="330" y="190" font-size="12" fill="#c33">Demande</text><text x="330" y="55" font-size="12" fill="#33c">Offre</text>
<text x="300" y="245" font-size="12">Quantité (kg)</text><text x="5" y="15" font-size="12">Prix (€)</text></svg>` },
      { t: "p", x: "<i>Figure 1 — Les courbes d'offre et de demande se coupent au point d'équilibre.</i>" },
      { t: "p", x: "Si le prix est supérieur au prix d'équilibre, il y a un excédent d'offre : les producteurs ne vendent pas tout et le prix baisse. Si le prix est inférieur, il y a une pénurie et le prix monte." },
    ] },
    { h: "Chapitre 2", blocks: [
      { t: "h2", x: "Chapitre 2 Les structures de marché" },
      { t: "p", x: "Une structure de marché décrit le nombre d'entreprises et leur pouvoir sur le prix. Le tableau 2 compare deux structures." },
      { t: "table", rows: [["Critère", "Concurrence parfaite", "Monopole"], ["Nombre de vendeurs", "Très nombreux", "Un seul"], ["Pouvoir sur le prix", "Aucun (preneur de prix)", "Fort (faiseur de prix)"], ["Barrières à l'entrée", "Aucune", "Très élevées"], ["Exemple", "Marché du blé", "Distribution d'eau locale"]] },
      { t: "p", x: "<i>Tableau 2 — Concurrence parfaite et monopole.</i>" },
      { t: "p", x: "L'élasticité-prix de la demande mesure la sensibilité de la demande au prix. Sa définition est donnée par la figure 2." },
      { t: "img", id: "elasticity", text: "Élasticité-prix = variation en % de la quantité demandée / variation en % du prix\nSi |élasticité| > 1, la demande est élastique.", html: `<div style="font:28px Georgia;padding:20px;background:#fff;width:900px">Élasticité-prix = variation en % de la quantité demandée / variation en % du prix<br><span style="font-size:22px">Si |élasticité| &gt; 1, la demande est élastique.</span></div>` },
      { t: "p", x: "<i>Figure 2 — Formule de l'élasticité-prix.</i>" },
    ] },
  ] },

  "d3-formulas-kinematics-en": { lang: "en", header: (c) => `PHYS 1 · ${c}`, firstLabel: 1, pages: [
    { h: "Chapter 1", blocks: [
      { t: "h2", x: "Chapter 1 Describing Motion" },
      { t: "p", x: "Displacement is the change in position of an object, measured in metres (m). Unlike distance, displacement has a direction." },
      { t: "p", x: "Average velocity is the displacement divided by the time taken:" },
      { t: "eq", x: `v̄ = ${frac("Δx", "Δt")}`, truth: "v̄ = Δx / Δt" },
      { t: "p", x: "Acceleration is the rate of change of velocity, measured in metres per second squared (m/s<sup>2</sup>):" },
      { t: "eq", x: `a = ${frac("v − u", "t")}`, truth: "a = (v − u) / t" },
      { t: "p", x: "where u is the initial velocity, v the final velocity and t the time." },
    ] },
    { h: "Chapter 2", blocks: [
      { t: "h2", x: "Chapter 2 Equations of Motion" },
      { t: "p", x: "For an object moving with constant acceleration, three equations link u, v, a, t and the displacement s:" },
      { t: "eq", x: "(1) v = u + at" }, { t: "eq", x: "(2) s = ut + ½at<sup>2</sup>" }, { t: "eq", x: "(3) v<sup>2</sup> = u<sup>2</sup> + 2as" },
      { t: "p", x: "Equation (3) is useful when the time is not known. These equations are only valid when the acceleration is constant." },
      { t: "h3", x: "2.1 Worked example" },
      { t: "p", x: "A car travelling at 5 m/s accelerates at 2 m/s<sup>2</sup> for 4 s. Find its final velocity and the distance covered." },
      { t: "p", x: "Step 1: Using equation (1), v = 5 + 2 × 4 = 13 m/s." },
      { t: "p", x: "Step 2: Using equation (2), s = 5 × 4 + ½ × 2 × 4<sup>2</sup> = 20 + 16 = 36 m." },
      { t: "p", x: "Answer: the final velocity is 13 m/s and the car covers 36 m." },
    ] },
    { h: "Chapter 3", blocks: [
      { t: "h2", x: "Chapter 3 Free Fall" },
      { t: "p", x: "An object in free fall moves only under the influence of gravity. Near the Earth's surface its acceleration is g ≈ 9.8 m/s<sup>2</sup>, directed downwards." },
      { t: "p", x: "For an object dropped from rest (u = 0), the time to fall a height h is:" },
      { t: "eq", x: "t = √(2h / g)" },
      { t: "p", x: "For example, a stone dropped from a height of 20 m takes t = √(2 × 20 / 9.8) ≈ 2.0 s to reach the ground. Air resistance is ignored in this model." },
    ] },
  ] },

  "d4-exercices-probabilites-fr": { lang: "fr", header: (c) => `MATH 2 · ${c}`, firstLabel: 1, pages: [
    { h: "Chapitre 1", blocks: [
      { t: "h2", x: "Chapitre 1 Notions de base" },
      { t: "p", x: "Une expérience aléatoire est une expérience dont on ne peut pas prévoir le résultat avec certitude, comme lancer un dé." },
      { t: "p", x: "L'univers, noté Ω, est l'ensemble de tous les résultats possibles. Pour un dé à six faces, Ω = {1, 2, 3, 4, 5, 6}." },
      { t: "p", x: "Lorsque tous les résultats sont équiprobables, la probabilité d'un événement A est :" },
      { t: "eq", x: "P(A) = nombre de cas favorables / nombre de cas possibles" },
      { t: "h3", x: "Exemple 1" },
      { t: "p", x: "On lance un dé équilibré. Quelle est la probabilité d'obtenir un nombre pair ?" },
      { t: "p", x: "Solution : les cas favorables sont 2, 4 et 6, soit 3 cas sur 6. Donc P(pair) = 3/6 = 1/2." },
    ] },
    { h: "Chapitre 2", blocks: [
      { t: "h2", x: "Chapitre 2 Règles de calcul" },
      { t: "p", x: "L'événement contraire de A, noté Ā, est réalisé quand A ne l'est pas. On a P(Ā) = 1 − P(A)." },
      { t: "p", x: "Deux événements A et B sont indépendants si la réalisation de l'un ne change pas la probabilité de l'autre. Dans ce cas, P(A et B) = P(A) × P(B)." },
      { t: "h3", x: "Exemple 2" },
      { t: "p", x: "On lance deux pièces équilibrées. Les lancers sont indépendants, donc P(deux faces) = 1/2 × 1/2 = 1/4." },
      { t: "h3", x: "Exemple 3" },
      { t: "p", x: "La probabilité qu'il pleuve demain est 0,3. La probabilité qu'il ne pleuve pas est donc 1 − 0,3 = 0,7." },
    ] },
    { h: "Exercices", blocks: [
      { t: "h2", x: "Exercices" },
      { t: "p", x: "Exercice 1. On lance un dé équilibré. Calculer la probabilité d'obtenir un 5." },
      { t: "p", x: "Exercice 2. Une urne contient 3 boules rouges et 7 boules bleues. On tire une boule au hasard. Calculer la probabilité de tirer une boule rouge." },
      { t: "p", x: "Exercice 3. On lance un dé puis une pièce. Calculer la probabilité d'obtenir un 6 et pile." },
      { t: "h3", x: "Corrigés" },
      { t: "p", x: "Exercice 1 : 1/6. Exercice 2 : 3/10 = 0,3. Exercice 3 : 1/6 × 1/2 = 1/12." },
    ] },
  ] },

  "d7-gestion-entreprise-fr": { lang: "fr", header: (c) => `GESTION 1 · ${c}`, firstLabel: 1, pages: [
    { h: "Chapitre 1", blocks: [
      { t: "h2", x: "Chapitre 1 L'entreprise et son environnement" },
      { t: "p", x: "Une entreprise est une organisation qui produit des biens ou des services destinés à être vendus sur un marché." },
      { t: "p", x: "Le microenvironnement regroupe les acteurs proches de l'entreprise : les clients, les fournisseurs et les concurrents." },
      { t: "p", x: "Le macroenvironnement désigne les facteurs généraux qui influencent l'entreprise, comme l'économie, la législation et la technologie." },
      { t: "h3", x: "1.1 Les parties prenantes" },
      { t: "p", x: "Les parties prenantes sont les personnes ou les groupes concernés par les décisions de l'entreprise : salariés, actionnaires, clients et État." },
    ] },
    { h: "Chapitre 2", blocks: [
      { t: "h2", x: "Chapitre 2 Les fonctions de l'entreprise" },
      { t: "p", x: "La fonction de production transforme les matières premières en produits finis." },
      { t: "p", x: "La fonction commerciale est chargée de vendre les produits et de satisfaire les clients. Le marketing étudie les besoins du marché avant le lancement d'un produit." },
      { t: "p", x: "La fonction financière gère les ressources financières de l'entreprise : le budget, les investissements et la trésorerie." },
      { t: "p", x: "La gestion des ressources humaines recrute, forme et rémunère les salariés." },
      { t: "table", rows: [["Fonction", "Rôle", "Indicateur"], ["Production", "Fabriquer", "Coût de production"], ["Commerciale", "Vendre", "Chiffre d'affaires"], ["Financière", "Financer", "Trésorerie"], ["Ressources humaines", "Gérer le personnel", "Taux d'absentéisme"]] },
      { t: "p", x: "<i>Tableau 1 — Les fonctions de l'entreprise.</i>" },
    ] },
    { h: "Chapitre 3", blocks: [
      { t: "h2", x: "Chapitre 3 Le management et l'organisation" },
      { t: "p", x: "Le management est l'ensemble des techniques de direction et d'organisation de l'entreprise." },
      { t: "p", x: "Un organigramme est une représentation graphique de la structure hiérarchique de l'entreprise." },
      { t: "h3", x: "3.1 Le processus de décision" },
      { t: "p", x: "La prise de décision suit plusieurs étapes, dans cet ordre :" },
      { t: "ol", items: ["Identifier le problème.", "Rechercher des solutions possibles.", "Choisir la meilleure solution.", "Mettre en œuvre la décision et contrôler les résultats."] },
    ] },
    { h: "Chapitre 4", blocks: [
      { t: "h2", x: "Chapitre 4 Performance et rentabilité" },
      { t: "p", x: "Le chiffre d'affaires est le montant total des ventes réalisées par l'entreprise." },
      { t: "p", x: "Le bénéfice est égal au chiffre d'affaires moins le total des charges :" },
      { t: "eq", x: "Bénéfice = Chiffre d'affaires − Charges" },
      { t: "h3", x: "Exemple 1" },
      { t: "p", x: "Une entreprise réalise un chiffre d'affaires de 500 000 € et supporte 420 000 € de charges. Calculer son bénéfice." },
      { t: "p", x: "Solution : Bénéfice = 500 000 − 420 000 = 80 000 €." },
    ] },
  ] },

  "d8-networks-en": { lang: "en", header: (c) => `NET 101 · ${c}`, firstLabel: 1, pages: [
    { h: "Chapter 1", blocks: [
      { t: "h2", x: "Chapter 1 Network Basics" },
      { t: "p", x: "A computer network is a set of devices connected together to exchange data." },
      { t: "p", x: "A LAN (local area network) covers a small area such as a building, while a WAN (wide area network) connects networks across cities or countries." },
      { t: "h3", x: "1.1 Network devices" },
      { t: "p", x: "A switch is a device that connects computers inside the same local network and forwards frames using MAC addresses." },
      { t: "p", x: "A router is a device that connects different networks and forwards packets using IP addresses." },
      { t: "p", x: "A server is a computer that provides services, such as web pages or files, to clients." },
    ] },
    { h: "Chapter 2", blocks: [
      { t: "h2", x: "Chapter 2 The OSI Model" },
      { t: "p", x: "The OSI model is a reference model that describes network communication in seven layers. Each layer provides services to the layer above it." },
      { t: "table", rows: [["Layer", "Name", "Example"], ["7", "Application", "HTTP"], ["4", "Transport", "TCP"], ["3", "Network", "IP"], ["2", "Data link", "Ethernet"], ["1", "Physical", "Cable"]] },
      { t: "p", x: "<i>Table 1 — Some layers of the OSI model.</i>" },
    ] },
    { h: "Chapter 3", blocks: [
      { t: "h2", x: "Chapter 3 IP Addressing" },
      { t: "p", x: "An IP address is a number that identifies a device on a network. An IPv4 address has 32 bits and is written as four numbers, such as 192.168.1.10." },
      { t: "p", x: "A subnet mask is a value that separates the network part of an address from the host part." },
      { t: "h3", x: "Example 1" },
      { t: "p", x: "How many addresses does a /24 network contain?" },
      { t: "p", x: "Solution: 2<sup>8</sup> = 256 addresses, of which 254 can be used by hosts." },
    ] },
    { h: "Chapter 4", blocks: [
      { t: "h2", x: "Chapter 4 Data Transmission" },
      { t: "p", x: "A packet is a small unit of data sent across a network." },
      { t: "p", x: "To send data to another host, a computer follows these steps:" },
      { t: "ol", items: ["The data is split into packets.", "Each packet receives a header with the destination address.", "Routers forward the packets toward the destination.", "The receiver reassembles the packets in order."] },
      { t: "p", x: "Bandwidth is the maximum amount of data that a link can carry per second. Higher bandwidth leads to faster transfers." },
    ] },
  ] },

  "d6-arabic-electricity-ar": { lang: "ar", header: (c) => `فيزياء 3 · ${c}`, firstLabel: 1, arabicDigits: true, pages: [
    { h: "الفصل 1", blocks: [
      { t: "h2", x: "الفصل 1 التيار الكهربائي" },
      { t: "p", x: "التيار الكهربائي هو حركة منتظمة للشحنات الكهربائية في موصل. يقاس التيار بوحدة الأمبير (A)." },
      { t: "p", x: "الجهد الكهربائي هو فرق الطاقة الذي يدفع الشحنات للحركة بين نقطتين. يقاس الجهد بوحدة الفولت (V)." },
      { t: "h3", x: "1.1 قانون أوم" },
      { t: "p", x: "ينص قانون أوم على أن شدة التيار تتناسب طرديا مع الجهد عندما تبقى المقاومة ثابتة:" },
      { t: "eq", x: '<span dir="ltr">U = R × I</span>', truth: "U = R × I" },
      { t: "p", x: "حيث U الجهد بالفولت، و R المقاومة بالأوم (Ω)، و I شدة التيار بالأمبير." },
    ] },
    { h: "الفصل 2", blocks: [
      { t: "h2", x: "الفصل 2 الدارات الكهربائية" },
      { t: "p", x: "الدارة المتسلسلة هي دارة يمر فيها التيار في مسار واحد فقط. إذا انقطع أي جزء من الدارة يتوقف التيار في كل الدارة." },
      { t: "p", x: "لبناء دارة بسيطة نتبع الخطوات التالية:" },
      { t: "ol", items: ["نصل القطب الموجب للبطارية بالمصباح.", "نصل المصباح بالقاطعة.", "نصل القاطعة بالقطب السالب للبطارية.", "نغلق القاطعة فيضيء المصباح."] },
      { t: "h3", x: "مثال محلول" },
      { t: "p", x: "مصباح يمر فيه تيار شدته 2 A تحت جهد 12 V. احسب مقاومته." },
      { t: "p", x: 'الحل: <span dir="ltr">R = U / I = 12 / 2 = 6 Ω</span>.', truth: "الحل: R = U / I = 12 / 2 = 6 Ω." },
    ] },
    { h: "تمارين", blocks: [
      { t: "h2", x: "تمارين" },
      { t: "p", x: "تمرين 1. احسب الجهد إذا كانت المقاومة 10 Ω وشدة التيار 3 A." },
      { t: "p", x: "تمرين 2. ما وحدة قياس المقاومة؟" },
      { t: "h3", x: "الحلول" },
      { t: "p", x: "تمرين 1: 30 V. تمرين 2: الأوم (Ω)." },
    ] },
  ] },
};

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const browser = await chromium.launch({ channel: "chromium" });
const p = await browser.newPage();
const images = {};
for (const doc of Object.values(docs))
  for (const pg of doc.pages)
    for (const b of pg.blocks)
      if (b.t === "img") {
        await p.setContent(b.html);
        images[b.id] = (await p.locator("div").screenshot()).toString("base64");
      }

for (const [name, doc] of Object.entries(docs)) {
  const label = (i) => {
    const n = String(doc.firstLabel + i);
    return doc.arabicDigits ? [...n].map((d) => AR_DIGITS[+d]).join("") : n;
  };
  const html = doc.pages
    .map((pg, i) =>
      pg.cover
        ? `<div class="pg">${pg.blocks.map(renderBlock).join("")}</div>`
        : `<div class="pg"><div class="hdr">${doc.header(pg.h)}</div>${pg.blocks.map(renderBlock).join("")}<div class="ftr">— ${label(i)} —</div></div>`,
    )
    .join("")
    .replace(/IMG:(\w+)/g, (_, id) => `data:image/png;base64,${images[id]}`);
  await p.setContent(`<!doctype html><html lang="${doc.lang}" dir="${doc.lang === "ar" ? "rtl" : "ltr"}"><meta charset="utf-8">${css}${html}</html>`);
  await p.pdf({ path: join(here, `${name}.pdf`), format: "A4", margin: { top: "20mm", bottom: "20mm", left: "18mm", right: "18mm" } });
  const truth = doc.pages.map((pg, i) => ({
    page: i + 1,
    // Headers, footers and page numbers are deliberately NOT part of the truth: they are noise.
    printedLabel: pg.cover ? null : label(i),
    text: pg.blocks.map(truthOf).join("\n"),
    imageOnlyText: pg.blocks.filter((b) => b.t === "img").map((b) => b.text),
  }));
  await writeFile(join(here, `${name}.truth.json`), JSON.stringify({ file: `${name}.pdf`, language: doc.lang, pages: truth }, null, 1) + "\n");
}

// d5: a "scanned" PDF: d1's chapter pages as pictures only (no text layer).
const d1 = docs["d1-theory-cells-en"];
const shots = [];
for (const i of [2, 3, 4]) {
  const pg = d1.pages[i];
  await p.setContent(`<!doctype html><meta charset="utf-8">${css}<div style="width:174mm;padding:10mm;background:#fff"><div class="pg"><div class="hdr">${d1.header(pg.h)}</div>${pg.blocks.map(renderBlock).join("")}<div class="ftr">— ${d1.firstLabel + i} —</div></div></div>`);
  shots.push((await p.screenshot({ fullPage: true })).toString("base64"));
}
await p.setContent(`<!doctype html><style>img{width:100%;break-after:page;display:block}</style>${shots.map((s) => `<img src="data:image/png;base64,${s}">`).join("")}`);
await p.pdf({ path: join(here, "d5-scanned-cells-en.pdf"), format: "A4" });
await writeFile(
  join(here, "d5-scanned-cells-en.truth.json"),
  JSON.stringify({ file: "d5-scanned-cells-en.pdf", language: "en", pages: [2, 3, 4].map((i, k) => ({ page: k + 1, printedLabel: null, text: "", imageOnlyText: [d1.pages[i].blocks.map(truthOf).join("\n")] })) }, null, 1) + "\n",
);
await browser.close();
console.log("corpus written to", here);
