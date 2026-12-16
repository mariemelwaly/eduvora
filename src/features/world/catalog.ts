/**
 * WORLD CATALOGUE: what each subject's world is made of, and which words of a course call for it.
 * Keywords are matched against the course's grounded text (chapter/concept titles, summaries,
 * PDF passages) in EN / FR / AR: a stem matches the start of a word ("entrepr" → "entreprise",
 * "entrepreneur"); a "=word" keyword must match the whole word; a phrase matches as written.
 * Nothing here is shown unless the course's own words call for it.
 */

export type WorldTheme = "business" | "network" | "life" | "math" | "physics" | "neutral";

export type CatalogPick = { id: string; keywords: string[] };

export type ThemeEntry = {
  /** Words that say the course is about this subject. */
  lexicon: string[];
  /** Chapter environments (first match by keywords; last one is the default). */
  districts: CatalogPick[];
  /** Concept objects (best keyword match; else by concept type below). */
  objects: CatalogPick[];
  /** Object per concept type when no keyword matches. */
  byType: Record<"definition" | "relationship" | "calculation" | "procedure" | "application", string>;
};

export const CATALOG: Record<Exclude<WorldTheme, "neutral">, ThemeEntry> = {
  business: {
    lexicon: [
      "entrepr", "compan", "firm", "business", "gestion", "manag", "marché", "market", "client", "customer", "fournisseur", "supplier",
      "concurren", "competit", "vente", "sales", "vendre", "marketing", "prix", "price", "coût", "cost", "bénéfice", "profit",
      "chiffre d'affaires", "revenue", "turnover", "budget", "trésorerie", "cash", "financ", "investiss", "invest", "actionnaire",
      "shareholder", "stakeholder", "parties prenantes", "salarié", "employee", "ressources humaines", "human resources", "recrut",
      "recruit", "stratégi", "strateg", "rentabilit", "profitab", "=offre", "=demande", "monopol", "organigramme", "org chart",
      "hiérarch", "leadership", "commercial", "شركة", "مؤسسة", "سوق", "إدارة", "تسويق", "ربح", "تكلفة", "زبون", "عميل", "مبيعات", "منافسة", "ميزانية", "استثمار", "موظف",
    ],
    districts: [
      { id: "market", keywords: ["marché", "market", "vente", "sales", "client", "customer", "commercial", "marketing", "=offre", "=demande", "concurren", "competit", "prix", "price", "monopol", "سوق", "تسويق", "مبيعات"] },
      { id: "factory", keywords: ["production", "produire", "usine", "factory", "fabric", "manufactur", "matières premières", "raw material", "logisti", "stock", "supply", "إنتاج", "مصنع"] },
      { id: "bank", keywords: ["financ", "budget", "trésorerie", "cash", "investiss", "invest", "bénéfice", "profit", "rentabilit", "chiffre d'affaires", "revenue", "performance", "coût", "cost", "ربح", "ميزانية", "استثمار"] },
      { id: "headquarters", keywords: ["management", "manag", "organisation", "organization", "organigramme", "hiérarch", "direction", "décision", "decision", "stratégi", "strateg", "leadership", "إدارة"] },
      { id: "plaza", keywords: ["environnement", "environment", "parties prenantes", "stakeholder", "acteurs", "macro", "micro"] },
      { id: "offices", keywords: [] },
    ],
    objects: [
      { id: "stall", keywords: ["marché", "market", "vente", "sales", "vendre", "sell", "commercial", "=offre", "=demande", "prix", "price", "سوق"] },
      { id: "billboard", keywords: ["marketing", "publicit", "advertis", "communication", "marque", "brand", "تسويق"] },
      { id: "crates", keywords: ["production", "produit", "product", "matières", "stock", "usine", "factory", "logisti", "supply", "إنتاج"] },
      { id: "vault", keywords: ["financ", "budget", "trésorerie", "cash", "investiss", "invest", "capital", "actionnaire", "shareholder", "ميزانية", "استثمار"] },
      { id: "chart", keywords: ["chiffre d'affaires", "revenue", "bénéfice", "profit", "rentabilit", "croissance", "growth", "indicateur", "élasticit", "performance", "ربح"] },
      { id: "orgchart", keywords: ["organigramme", "org chart", "hiérarch", "structure", "organisation", "organization"] },
      { id: "meeting", keywords: ["parties prenantes", "stakeholder", "salarié", "employee", "ressources humaines", "human resources", "recrut", "client", "customer", "acteurs", "موظف", "عميل"] },
      { id: "tower", keywords: ["entrepr", "compan", "firm", "management", "manag", "شركة", "مؤسسة"] },
      { id: "globe", keywords: ["environnement", "environment", "macro", "économie", "economy", "législation", "technolog"] },
    ],
    byType: { definition: "kiosk", relationship: "handshake", calculation: "chart", procedure: "gears", application: "meeting" },
  },

  network: {
    lexicon: [
      "network", "réseau", "internet", "router", "routeur", "routing", "routage", "switch", "commutateur", "server", "serveur",
      "protocol", "protocole", "packet", "paquet", "=ip", "=ipv4", "=ipv6", "=tcp", "=udp", "=http", "=dns", "=lan", "=wan", "=osi",
      "ethernet", "=mac", "subnet", "sous-réseau", "bandwidth", "bande passante", "latenc", "latence", "firewall", "pare-feu", "wifi",
      "wireless", "datagram", "=frame", "=trame", "topolog", "modem", "gateway", "passerelle", "شبكة", "خادم", "موجه", "بروتوكول", "حزمة", "إنترنت",
    ],
    districts: [
      { id: "stack", keywords: ["=osi", "layer", "couche", "model", "modèle", "protocol", "protocole", "=tcp", "=http", "بروتوكول"] },
      { id: "addressing", keywords: ["=ip", "address", "adresse", "subnet", "sous-réseau", "mask", "masque", "=dns", "عنوان"] },
      { id: "backbone", keywords: ["transmission", "packet", "paquet", "bandwidth", "bande passante", "send", "envoi", "routing", "routage", "data", "données", "حزمة"] },
      { id: "datacenter", keywords: ["server", "serveur", "cloud", "data center", "datacenter", "service", "خادم"] },
      { id: "lan", keywords: [] },
    ],
    objects: [
      { id: "router", keywords: ["router", "routeur", "routing", "routage", "gateway", "passerelle", "موجه"] },
      { id: "switch", keywords: ["switch", "commutateur", "=frame", "=trame", "=mac"] },
      { id: "server", keywords: ["server", "serveur", "host", "hôte", "service", "خادم"] },
      { id: "packet", keywords: ["packet", "paquet", "datagram", "=data", "données", "حزمة"] },
      { id: "stack", keywords: ["=osi", "layer", "couche", "model", "modèle", "protocol", "protocole"] },
      { id: "tag", keywords: ["=ip", "address", "adresse", "subnet", "sous-réseau", "mask", "masque", "عنوان"] },
      { id: "fiber", keywords: ["bandwidth", "bande passante", "cable", "câble", "link", "transmission", "fiber", "fibre"] },
      { id: "cloud", keywords: ["internet", "cloud", "=wan", "إنترنت"] },
      { id: "firewall", keywords: ["firewall", "pare-feu", "security", "sécurité"] },
      { id: "computer", keywords: ["computer", "ordinateur", "device", "appareil", "client", "=lan", "network", "réseau", "شبكة"] },
    ],
    byType: { definition: "computer", relationship: "fiber", calculation: "tag", procedure: "packet", application: "server" },
  },

  life: {
    lexicon: [
      "=cell", "=cells", "cellul", "organelle", "organite", "membrane", "nucleus", "noyau", "mitochondri", "ribosom", "chloroplast",
      "=dna", "=adn", "=rna", "=arn", "=gene", "=genes", "gène", "protein", "protéin", "enzym", "chromosom", "mitosis", "mitose",
      "meiosis", "méiose", "organism", "species", "espèce", "ecosystem", "écosystème", "habitat", "biodivers", "photosynth",
      "respiration", "bacteri", "bactéri", "virus", "tissue", "tissu", "=organ", "=organs", "=organe", "=organes", "food chain",
      "chaîne alimentaire", "decompos", "décompos", "trophic", "trophique", "خلية", "غشاء", "نواة", "بروتين", "جين", "كائن", "نظام بيئي",
    ],
    districts: [
      { id: "ecosystem", keywords: ["ecosystem", "écosystème", "habitat", "biodivers", "species", "espèce", "food chain", "chaîne alimentaire", "pollution", "deforest", "déforest", "conservation", "trophic", "نظام بيئي"] },
      { id: "nucleus", keywords: ["nucleus", "noyau", "=dna", "=adn", "=gene", "gène", "chromosom", "mitosis", "mitose", "meiosis", "méiose", "division", "نواة", "جين"] },
      { id: "membrane", keywords: ["membrane", "transport", "diffusion", "osmos", "gradient", "غشاء"] },
      { id: "energy", keywords: ["mitochondri", "respiration", "=atp", "photosynth", "chloroplast", "energy", "énergie"] },
      { id: "cytoplasm", keywords: [] },
    ],
    objects: [
      { id: "nucleus", keywords: ["nucleus", "noyau", "نواة"] },
      { id: "mitochondrion", keywords: ["mitochondri", "respiration", "=atp"] },
      { id: "chloroplast", keywords: ["chloroplast", "photosynth"] },
      { id: "ribosome", keywords: ["ribosom", "protein", "protéin", "بروتين"] },
      { id: "helix", keywords: ["=dna", "=adn", "=gene", "=genes", "gène", "chromosom", "mitosis", "mitose", "meiosis", "méiose", "division", "جين"] },
      { id: "channel", keywords: ["membrane", "diffusion", "osmos", "transport", "gradient", "غشاء"] },
      { id: "tree", keywords: ["ecosystem", "écosystème", "habitat", "biodivers", "forest", "forêt", "conservation", "pollution", "deforest", "déforest", "species", "espèce"] },
      { id: "chain", keywords: ["food chain", "chaîne alimentaire", "trophic", "trophique", "decompos", "décompos"] },
      { id: "cell", keywords: ["=cell", "=cells", "cellul", "organelle", "organite", "prokaryot", "eukaryot", "bacteri", "خلية"] },
    ],
    byType: { definition: "cell", relationship: "channel", calculation: "cell", procedure: "helix", application: "tree" },
  },

  math: {
    lexicon: [
      "theorem", "théorème", "equation", "équation", "function", "fonction", "probabilit", "random", "aléatoire", "matri", "vector",
      "vecteur", "integral", "intégral", "derivative", "dérivée", "polynom", "polynôm", "geometr", "géométr", "triangle", "=circle",
      "cercle", "=angle", "axiom", "lemma", "lemme", "proof", "démonstration", "algebra", "algèbre", "statisti", "variance", "=dés",
      "=urne", "combinatoir", "binomial", "=ensemble", "=univers", "événement", "=event", "=events", "équiprobab", "معادلة", "دالة",
      "احتمال", "مصفوفة", "متجه", "هندسة", "مثلث", "دائرة", "مبرهنة",
    ],
    districts: [
      { id: "probability", keywords: ["probabilit", "aléatoire", "random", "événement", "=event", "=urne", "équiprobab", "indépendan", "independen", "احتمال"] },
      { id: "geometry", keywords: ["geometr", "géométr", "triangle", "=circle", "cercle", "=angle", "polygon", "polyèdre", "هندسة"] },
      { id: "algebra", keywords: ["equation", "équation", "function", "fonction", "polynom", "polynôm", "matri", "vector", "vecteur", "معادلة", "دالة"] },
      { id: "analysis", keywords: ["integral", "intégral", "derivative", "dérivée", "limit", "limite", "suite", "sequence"] },
      { id: "lattice", keywords: [] },
    ],
    objects: [
      { id: "dice", keywords: ["dice", "=dés", "lancer un dé", "lance un dé", "aléatoire", "random", "probabilit", "équiprobab", "احتمال"] },
      { id: "venn", keywords: ["=univers", "=ensemble", "=set", "=sets", "contraire", "complement", "événement", "=event"] },
      { id: "coins", keywords: ["indépendan", "independen", "pièce", "=coin", "=coins", "=pile"] },
      { id: "balance", keywords: ["equation", "équation", "égalit", "equal", "معادلة"] },
      { id: "curve", keywords: ["function", "fonction", "derivative", "dérivée", "integral", "intégral", "دالة"] },
      { id: "arrow", keywords: ["vector", "vecteur", "متجه"] },
      { id: "matrix", keywords: ["matri", "مصفوفة"] },
      { id: "polyhedron", keywords: ["geometr", "géométr", "triangle", "polygon", "polyèdre", "هندسة"] },
      { id: "bars", keywords: ["statisti", "variance", "moyenne", "mean", "median", "médiane"] },
    ],
    byType: { definition: "venn", relationship: "balance", calculation: "dice", procedure: "curve", application: "polyhedron" },
  },

  physics: {
    lexicon: [
      "velocity", "vitesse", "accelerat", "accélérat", "displacement", "déplacement", "=force", "=forces", "newton", "energy", "énergie",
      "gravit", "momentum", "motion", "mouvement", "kinemat", "cinémat", "electric", "électri", "=current", "=courant", "voltage",
      "=tension", "resistance", "résistance", "=ohm", "circuit", "magnet", "aimant", "=wave", "=onde", "frequen", "fréquen",
      "free fall", "chute libre", "friction", "frottement", "pendul", "سرعة", "تسارع", "قوة", "طاقة", "جاذبية", "تيار", "جهد", "مقاومة", "دارة", "كهربائي", "أوم",
    ],
    districts: [
      { id: "circuit", keywords: ["electric", "électri", "=current", "=courant", "voltage", "=tension", "resistance", "résistance", "=ohm", "circuit", "battery", "تيار", "جهد", "مقاومة", "دارة", "كهربائي"] },
      { id: "droptower", keywords: ["gravit", "free fall", "chute libre", "=weight", "=poids", "falling", "جاذبية"] },
      { id: "track", keywords: ["velocity", "vitesse", "accelerat", "accélérat", "displacement", "déplacement", "motion", "mouvement", "kinemat", "cinémat", "equations of motion", "سرعة", "تسارع"] },
      { id: "lab", keywords: [] },
    ],
    objects: [
      { id: "bulb", keywords: ["=current", "=courant", "circuit", "lamp", "lampe", "bulb", "تيار", "مصباح", "دارة"] },
      { id: "battery", keywords: ["voltage", "=tension", "battery", "batterie", "جهد"] },
      { id: "resistor", keywords: ["resistance", "résistance", "=ohm", "مقاومة", "أوم"] },
      { id: "ball", keywords: ["gravit", "free fall", "chute libre", "falling", "dropped", "جاذبية"] },
      { id: "arrow", keywords: ["accelerat", "accélérat", "=force", "=forces", "vector", "vecteur", "تسارع", "قوة"] },
      { id: "cart", keywords: ["velocity", "vitesse", "displacement", "déplacement", "motion", "mouvement", "سرعة"] },
      { id: "board", keywords: ["equation", "équation", "formula", "formule", "law", "=loi", "قانون"] },
      { id: "pendulum", keywords: ["pendul", "oscillat"] },
      { id: "magnet", keywords: ["magnet", "aimant"] },
    ],
    byType: { definition: "board", relationship: "arrow", calculation: "board", procedure: "cart", application: "cart" },
  },
};
