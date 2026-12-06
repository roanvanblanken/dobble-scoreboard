import "./protocol.js";
export const goals = {
  organize: "Kaarten ordenen en structureren",
  reason: "Logisch redeneren en bewijzen",
  generalize: "Generaliseren naar S symbolen",
  reward: "Leerbaar gedrag met beloningen verklaren",
  experiment: "Een agent trainen en experimenten opzetten",
  compare: "Zoekstrategieën vergelijken en conclusies onderbouwen",
};
export const levels = [
  "Niet beoordeeld",
  "Onvoldoende aangetoond",
  "Gedeeltelijk aangetoond",
  "Voldoende aangetoond",
  "Goed aangetoond",
];
export const strategies = [
  "Groot eerst",
  "Klein eerst",
  "Links naar rechts",
  "Zeldzaam eerst",
  "Bekend eerst",
  "Willekeurig",
];
export const assignments = [
  ["Orden de kaarten", ["sort", "whyGroup"]],
  [
    "Onderzoek kaart A",
    [
      "groupSymbols",
      "outsideStart",
      "groupOverlap",
      "availableSymbols",
      "limit",
      "whyLimit",
    ],
  ],
  ["Het mini-Dobble-spel", ["miniTotal"]],
  [
    "Bewijs de algemene stelling",
    [
      "groups",
      "perGroup",
      "formula",
      "example",
      "proofGroups",
      "proofPerGroup",
      "proofTotal",
      "proof",
    ],
  ],
];
export const emptyData = () => ({
  sessions: [],
  grades: {},
  rounds: [],
  models: {},
});
export function mathResponse(math, key) {
  const value = math.answers?.[key];
  if (key.startsWith("trialCard_"))
    return (
      {
        start: "Startkaart",
        1: "Kaart B",
        2: "Kaart C",
        out: "Buitenstaander",
      }[value] || value
    );
  if (key.startsWith("trialRule_"))
    return (
      {
        1: "Voorwaarde 1 · Verschillende symbolen per kaart",
        2: "Voorwaarde 2 · Precies één gedeeld symbool",
        3: "Voorwaarde 3 · Geen symbool op alle kaarten",
      }[value] || value
    );
  if (key.startsWith("trialOverlap_") && value !== undefined)
    return value + " gedeelde symbolen";
  return value;
}
export const list = (value) => (Array.isArray(value) ? value : []);
export const obj = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};
export function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
}
export const names = (s) =>
  list(s.names).filter(Boolean).join(", ") || "Groep zonder namen";
export const boolText = (v) =>
  v === true ? "Ja" : v === false ? "Nee" : "Onbekend";
export const nfmt = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("nl-NL", { maximumFractionDigits: 1 })
    : "—";
export const pct = (rate) =>
  Number.isFinite(rate) ? nfmt(rate * 100) + "%" : "—";
export const date = (value) => {
  const time = new Date(value);
  return !value || Number.isNaN(+time)
    ? "—"
    : time.toLocaleString("nl-NL", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};
export const progress = (s) =>
  Number.isFinite(s.progress) ? Math.max(0, Math.min(100, s.progress)) : 0;
export const isClosed = (s) =>
  Boolean(
    s.groupClosed ||
      s.roundClosed ||
      s.team?.closed ||
      (!s.team && s.lifecycle?.closed),
  );
export const workStatus = (s) =>
  isClosed(s)
    ? "Afgesloten"
    : s.submittedAt
      ? "Ingeleverd"
      : s.lifecycle?.left && !s.team
        ? "Groepje verlaten"
        : "In uitvoering";
export const runs = (s) =>
  list(s.runs).filter(
    (r) => r && typeof r.id === "string" && r.params && r.evaluation,
  );
export const best = (s) =>
  runs(s)
    .filter((r) => Number.isFinite(r.evaluation.rate))
    .sort(
      (a, b) =>
        b.evaluation.rate - a.evaluation.rate ||
        a.evaluation.avgSteps - b.evaluation.avgSteps,
    )[0];
export const hints = (s) => {
  if (s.compact?.version === 1) return list(s.compact.hints).length;
  const sources = s.team?.members
      ?.filter((m) => m.session)
      .map((m) => m.session) || [s],
    seen = new Set();
  let known = false;
  for (const source of sources) {
    const rows = globalThis.DobbleProtocol?.hintRows(source);
    if (rows === null) continue;
    if (rows) {
      known = true;
      for (const r of rows)
        seen.add(
          (r.scope === "shared" ? "shared" : source.id) +
            ":" +
            r.taskId +
            ":" +
            (r.text || r.hintId),
        );
    }
  }
  return known ? seen.size : null;
};
export const passes = (s) =>
  list(s.math?.passed).filter((x) => x === true).length;
export const review = (s, g) =>
  g?.complete ? "Beoordeeld" : s.submittedAt ? "Na te kijken" : "Open";
export const variant = (run) =>
  `${run.params.cards} kaarten · ${run.params.k} symbolen · ${run.params.overlap} overlap`;
export function cohort(run) {
  const condition = [
    run.modelVersion,
    run.params.k,
    run.params.overlap,
    run.params.cards,
    run.evaluation.n,
    run.evaluationSeed,
  ];
  return condition.every(Number.isFinite) &&
    Number.isFinite(run.evaluation.rate) &&
    Number.isFinite(run.evaluation.avgSteps)
    ? JSON.stringify(condition)
    : "";
}
export const idOK = (value) =>
  typeof value === "string" &&
  /^[\w-]{1,120}$/.test(value) &&
  !Object.hasOwn(Object.prototype, value) &&
  value !== "prototype";
export function validateSession(s) {
  if (
    !s ||
    !idOK(s.id) ||
    !idOK(s.workshopId) ||
    !Array.isArray(s.names) ||
    s.names.some((v) => typeof v !== "string") ||
    !s.math ||
    !Array.isArray(s.runs)
  ) {
    throw Error("Dit bestand bevat geen herkenbare workshopsessie.");
  }
  if (
    s.runs.some(
      (r) => !r || typeof r.id !== "string" || !r.params || !r.evaluation,
    )
  )
    throw Error("Een trainingsrun mist gegevens.");
  return s;
}
export function normalizeGrade(raw) {
  const g = obj(raw);
  const textMap = (v) =>
    Object.fromEntries(
      Object.entries(obj(v)).filter(
        ([k, x]) => idOK(k) && typeof x === "string",
      ),
    );
  return {
    levels: textMap(g.levels),
    mathFeedback: textMap(g.mathFeedback),
    mathLevels: textMap(g.mathLevels),
    reflectionFeedback: textMap(g.reflectionFeedback),
    feedback: typeof g.feedback === "string" ? g.feedback : "",
    complete: g.complete === true,
    archived: g.archived === true,
    updatedAt: g.updatedAt || null,
  };
}
export function parseImport(raw) {
  if (raw?.format === "dobble-scoreboard-v1" && Array.isArray(raw.sessions)) {
    const sessions = raw.sessions.map(validateSession);
    return {
      sessions,
      grades: Object.fromEntries(
        sessions
          .filter((s) => raw.grades?.[s.id])
          .map((s) => [s.id, normalizeGrade(raw.grades[s.id])]),
      ),
      rounds: list(raw.rounds).filter(
        (r) => r && idOK(r.id) && typeof r.name === "string",
      ),
    };
  }
  return { sessions: [validateSession(raw)], grades: {}, rounds: [] };
}
export function backup(data, sessions = data.sessions) {
  const ids = new Set(sessions.map((s) => s.id));
  const roundIds = new Set(sessions.map((s) => s.workshopId));
  return {
    format: "dobble-scoreboard-v1",
    exportedAt: new Date().toISOString(),
    sessions,
    grades: Object.fromEntries(
      Object.entries(data.grades).filter(([key]) => ids.has(key)),
    ),
    rounds: data.rounds.filter(
      (r) => roundIds.has(r.id) || sessions === data.sessions,
    ),
  };
}
export function saveFile(value, file, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([value], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csvCell = (val) => {
  let value = String(val ?? "");
  if (/^[\t\r\n]|^\s*[=+@-]/.test(value)) value = "'" + value;
  return '"' + value.replaceAll('"', '""') + '"';
};
export function resultsCsv(data, sessions = data.sessions) {
  const keys = [
    "Ronde",
    "Sessie",
    "Namen",
    "Informatica per leerling",
    "Python",
    "Onderdeel",
    "Voortgang (%)",
    "Afgeronde opdrachten",
    "Hints",
    "Laatste activiteit",
    "Ingeleverd",
    "Nakijkstatus",
    "Run",
    "Spelconfiguratie",
    "Trainingspotjes",
    "Trainingseed",
    "Evaluatiepotjes",
    "Evaluatieseed",
    "Evaluatiewinst (%)",
    "Zoekstappen",
    "Baselinewinst (%)",
    "Baselinestappen",
    "Strategiegebruik",
    "Beloningsfunctie",
    "Wiskunde",
    "Reflectie",
    "Spelresultaten",
    "Docentbeoordeling",
    "Leerlingpogingen en hints",
    "Alle trainingspogingen",
    "Groepsonderzoek",
    "Versieherstel",
    "Afsluiting en vertrek",
    "Basisroute: kaarten, uitleg, hints, tijd en feedback per leerling",
  ];
  const rows = [keys];
  for (const s of sessions) {
    const g = data.grades[s.id];
    for (const r of runs(s).length ? runs(s) : [null]) {
      rows.push([
        s.workshopId,
        s.id,
        names(s),
        list(s.informatics).map(boolText).join(", "),
        boolText(s.python),
        s.stage,
        progress(s),
        passes(s),
        hints(s),
        s.updatedAt,
        s.submittedAt,
        review(s, g),
        r?.id,
        r ? variant(r) : "",
        r?.params.games,
        r?.params.seed,
        r?.evaluation.n,
        r?.evaluationSeed,
        r ? pct(r.evaluation.rate) : "",
        r ? nfmt(r.evaluation.avgSteps) : "",
        r ? pct(r.baseline?.rate) : "",
        r ? nfmt(r.baseline?.avgSteps) : "",
        JSON.stringify(r?.evaluation.choices),
        JSON.stringify(r?.source),
        JSON.stringify(s.math),
        JSON.stringify(s.reflection),
        JSON.stringify(s.games),
        JSON.stringify(g),
        JSON.stringify(
          (s.team?.members || [{ session: s }]).map((m) => ({
            id: m.session?.id,
            analytics: m.session?.analytics,
            history: m.session?.math?.history,
          })),
        ),
        JSON.stringify(
          (s.team?.members || [{ session: s }]).map((m) => ({
            id: m.session?.id,
            attempts: m.session?.research?.trainingAttempts,
          })),
        ),
        JSON.stringify(s.researchGroup),
        JSON.stringify(
          (s.team?.members || [{ session: s }]).map((m) => ({
            id: m.session?.id,
            recovery: m.session?.recovery,
          })),
        ),
        JSON.stringify({
          closed: s.groupClosed || s.lifecycle?.closed,
          members: (s.team?.members || [{ session: s }]).map((m) => ({
            id: m.id || s.id,
            leftAt: m.leftAt,
            lifecycle: m.session?.lifecycle,
          })),
        }),
        JSON.stringify(s.compact),
      ]);
    }
  }
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
