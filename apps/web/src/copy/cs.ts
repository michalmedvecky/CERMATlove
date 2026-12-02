// Všechny texty pro žáky. Tón: docs/BRAND.md (max 1 slangový výraz na obrazovku, nikdy „tohle ti nejde“).
export const NODE_LABELS: Record<string, string> = {
  "cj.literature": "Literatura", "cj.morphology": "Tvarosloví", "cj.reading": "Porozumění textu", "cj.spelling": "Pravopis",
  "cj.style": "Sloh", "cj.syntax": "Větná skladba", "cj.vocabulary": "Slovní zásoba",
  "m.algebra": "Výrazy a rovnice", "m.data": "Data a poměry", "m.geometry": "Geometrie", "m.number": "Čísla a počty", "m.reasoning": "Logické úlohy",
};

export const SKILL_LABELS: Record<string, string> = {
  "cj.literature.artistic_text": "umělecký text", "cj.literature.genres": "literární žánry", "cj.literature.terms": "literární pojmy",
  "cj.morphology.nominal_forms": "tvary jmen", "cj.morphology.verb_forms": "tvary sloves", "cj.morphology.word_classes": "slovní druhy",
  "cj.reading.details_inference": "detaily a vyvozování", "cj.reading.facts_opinions": "fakta vs. názory", "cj.reading.main_idea": "hlavní myšlenka", "cj.reading.sources": "práce se zdroji",
  "cj.spelling.endings": "koncovky", "cj.spelling.punctuation": "interpunkce", "cj.spelling.words": "pravopis slov",
  "cj.style.completion": "doplňování textu", "cj.style.genres": "slohové útvary", "cj.style.purpose": "účel textu", "cj.style.sequence": "pořadí částí textu", "cj.style.situation": "komunikační situace",
  "cj.syntax.coordinate": "souřadné souvětí", "cj.syntax.members": "větné členy", "cj.syntax.simple_compound": "věta vs. souvětí", "cj.syntax.speech": "přímá řeč", "cj.syntax.subordinate": "vedlejší věty",
  "cj.vocabulary.figurative": "obrazná pojmenování", "cj.vocabulary.meaning": "význam slov", "cj.vocabulary.register": "spisovnost", "cj.vocabulary.relations": "vztahy mezi slovy", "cj.vocabulary.sounds_letters": "hlásky a písmena", "cj.vocabulary.word_parts": "stavba slova",
  "m.algebra.numeric_expressions": "číselné výrazy", "m.algebra.variable_expressions": "výrazy s proměnnou", "m.algebra.word_models": "slovní úlohy a rovnice",
  "m.data.proportionality": "úměrnost", "m.data.statistics": "statistika", "m.data.tables_charts": "tabulky a grafy",
  "m.geometry.angles_lines": "úhly a přímky", "m.geometry.circle_measure": "kruh a kružnice", "m.geometry.perimeter_area": "obvod a obsah", "m.geometry.polygons": "mnohoúhelníky", "m.geometry.pythagoras": "Pythagorova věta", "m.geometry.spatial": "prostorová představivost", "m.geometry.surface_volume": "povrch a objem",
  "m.number.decimals": "desetinná čísla", "m.number.divisibility": "dělitelnost", "m.number.fraction_operations": "zlomky", "m.number.natural": "přirozená čísla", "m.number.percentages": "procenta", "m.number.powers_roots": "mocniny a odmocniny", "m.number.ratios": "poměr",
  "m.reasoning.multi_step": "vícekrokové úlohy", "m.reasoning.patterns": "posloupnosti a vzory",
};

/** 1 úlohu, 2–4 úlohy, 5+ úloh */
export const ulohy = (n: number) => `${n} ${n === 1 ? "úlohu" : n >= 2 && n <= 4 ? "úlohy" : "úloh"}`;

export const SUBJECT = { CJ: "Čeština", M: "Matika" } as const;
export const TERM: Record<string, string> = { regular: "řádný termín", replacement: "náhradní termín", illustrative: "ilustrační test" };

export const copy = {
  appName: "CERMATlove",
  onboarding: {
    title: "Čau. Tohle je tvoje příprava na přijímačky.",
    lead: "Žádnej časovač, žádný tresty. Tempo si určuješ ty. Stačí pár úloh denně.",
    examDate: "Kdy máš přijímačky?",
    examHint: "Předvyplněno zhruba na polovinu dubna. Přesné datum najdeš na webu CERMATu (prijimacky.cermat.cz).",
    dailyGoal: "Kolik úloh denně dáš v pohodě?",
    target: "Kolik bodů chceš mít? (nepovinné)",
    targetHint: "Z každého testu se dá získat max. 50 bodů.",
    start: "Jdu do toho",
    restore: "Už jsem začal/a na jiném mobilu",
  },
  recovery: {
    title: "Tvůj záchranný kód",
    lead: "Jediný způsob, jak dostat progres na jiný mobil. Nikomu ho neposílej, napiš si ho třeba na papír.",
    ok: "Mám ho, pokračovat",
    restoreTitle: "Obnovit progres",
    restoreLead: "Zadej záchranný kód z původního zařízení.",
    restoreCta: "Obnovit",
    restoreFail: "Tenhle kód neznáme. Zkontroluj slova a číslo.",
  },
  home: {
    hi: "Čau",
    streakDays: (n: number) => (n === 1 ? "den v kuse" : n >= 2 && n <= 4 ? "dny v kuse" : "dní v kuse"),
    streakLine: (n: number) => (n === 0 ? "Dneska začíná nová řada." : n >= 7 ? "Lowkey legenda." : "Drž to."),
    atRisk: "Řada čeká. Stačí dnešní cíl.",
    goal: "Dnešní cíl",
    goalDone: "Dnešek máš. W.",
    mix: "Dnešní mix",
    reasons: { weak: "tady je potenciál", review: "opakování", easy: "easy W", new: "nová" },
    go: "Jdu na to",
    noTimer: "Žádnej časovač. Tempo je tvoje.",
    map: "Tvoje mapa",
    allDone: "Dnešní mix je hotovej. Chceš ještě? Vyber si téma v mapě.",
  },
  task: {
    official: (year: number, term: string, n: string) => `JPZ ${year}, ${term}, úloha ${n}`,
    imageAlt: (role: string) => (role === "stimulus" ? "Výchozí text nebo obrázek k úloze" : "Zadání úlohy"),
    answerPlaceholder: "Tvoje odpověď",
    submit: "Odeslat",
    correct: ["W. Sedí to.", "Jo! Správně.", "Ez. Další?"],
    wrong: "L, ale learning L.",
    wrongLead: "Skoro. Chceš nápovědu, nebo to rozebrat?",
    empty: "Napiš odpověď, pak odešli.",
    hint: "Nápověda",
    retry: "Zkusit znovu",
    explain: "Vysvětli mi",
    next: "Další úloha",
    home: "Domů",
    helpLabel: "Pomoc od CERMATlove (není oficiální řešení CERMAT)",
    officialKey: "Oficiální klíč CERMAT",
    xp: (n: number) => `+${n} XP`,
    goalMet: (n: number) => `Denní cíl splněnej! Řada: ${n}`,
    tutorSoon: "Trpělivý AI tutor, který to vysvětlí krok po kroku, přijde v další verzi.",
    photoSoon: "Spočítat na papír a vyfotit přijde v další verzi.",
  },
  map: {
    title: "Tvoje mapa",
    good: "Tohle ti jde",
    potential: "Tady je potenciál",
    untried: "Ještě nezkoušeno",
    practice: "Procvičit",
    solved: (a: number, b: number) => `${a} z ${b} úloh`,
    estimate: "Odhad bodů dneska",
    estimateEmpty: "Odhad se ukáže po pár úlohách.",
    estimateNeed: (n: number) => `ještě ${ulohy(n)}`,
    pace: {
      no_deadline: "Nastav si datum přijímaček a ukážu ti, jestli to stíháš.",
      done: "Všechny úlohy máš vyřešený. To je aura.",
      on_track: "Tímhle tempem to dáš. No cap.",
      tight: (x: number) => `Bude to těsný. Přidej ${ulohy(x)} denně a jsi zpátky v zeleným.`,
      behind: (x: number) => `Přidej ${ulohy(x)} denně a dáš to.`,
    },
    daysLeft: (n: number) => `přijímačky za ${n} ${n === 1 ? "den" : n <= 4 ? "dny" : "dní"}`,
  },
  settings: { title: "Nastavení", save: "Uložit", saved: "Uloženo.", newCode: "Vygenerovat nový záchranný kód", newCodeWarn: "Starý kód tím přestane platit." },
};
