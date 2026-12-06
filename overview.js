import { answerGrid, answerTabs } from "./answers.js";
import {
  best,
  isClosed,
  workStatus,
  boolText,
  cohort,
  date,
  escapeHtml as h,
  hints,
  list,
  names,
  nfmt,
  passes,
  pct,
  progress,
  review,
  runs,
  strategies,
  variant,
} from "./data.js";
import { options, reward } from "./detail.js";

export const emptyArt = `<svg class="empty-art" viewBox="0 0 108 61" aria-hidden="true"><g stroke="#8faecb" stroke-width="1.6"><circle cx="39" cy="30" r="24" fill="#eef6fd"/><circle cx="68" cy="32" r="24" fill="white"/></g><g fill="#397db0"><path d="m28 16 2.3 4.7 5.3.7-3.8 3.7.9 5.2-4.7-2.5-4.7 2.5.9-5.2-3.8-3.7 5.3-.7z"/><path d="m62 17 2.3 4.7 5.3.7-3.8 3.7.9 5.2-4.7-2.5-4.7 2.5.9-5.2-3.8-3.7 5.3-.7z"/></g><circle cx="73" cy="38" r="4.5" fill="#e4a34f"/><path d="m27 36 9 7-8 4z" fill="#65a790"/></svg>`;
const count = (v, word, plural) => v + " " + (v === 1 ? word : plural);
export function roundOptions(data) {
  const m = new Map(data.sessions.map((s) => [s.workshopId, s.workshopId]));
  for (const r of data.rounds) m.set(r.id, r.name);
  return [...m].sort((a, b) => a[1].localeCompare(b[1], "nl"));
}
function milestones(s) {
  const members = s.team?.members || [],
    f = s.researchGroup;
  if (!members.length) return "";
  const joined = members.filter((m) => !m.leftAt),
    ready = joined.filter((m) => m.ready).length;
  return (
    '<div class="group-milestones"><span>Individueel klaar: ' +
    ready +
    "/" +
    joined.length +
    "</span><span>Bewijs: " +
    (s.math?.passed?.[3] ? "klaar" : "nog bezig") +
    "</span>" +
    (f
      ? [1, 2, 3]
          .map((e) => {
            const tasks = f.tasks.filter((t) => t.experiment === e);
            if (!tasks.length)
              return "<span>E" + e + ": nog niet gestart</span>";
            return (
              "<span>E" +
              e +
              ": " +
              tasks.filter((t) => f.selected[t.id]).length +
              "/" +
              (tasks.length || "nog niet gestart") +
              (f.conclusions[e] ? " · besproken" : "") +
              "</span>"
            );
          })
          .join("")
      : "") +
    (members.some((m) => m.leftAt)
      ? "<span>" +
        members.filter((m) => m.leftAt).length +
        " uit groepje</span>"
      : "") +
    "</div>"
  );
}
const statusTag = (str, style = "") =>
  `<span class="tag ${style}">${h(str)}</span>`;
const cols = [
  ["Namen", (s) => names(s)],
  ["Voortgang", (s) => progress(s)],
  ["Onderdeel", (s) => s.stage],
  ["Inleverstatus", (s) => (s.submittedAt ? "Ingeleverd" : "Actief")],
  ["Nakijkstatus", (s, g) => review(s, g)],
  ["Wiskunde", (s) => passes(s)],
  ["Trainingsruns", (s) => runs(s).length],
  ["Beste winkans", (s) => best(s)?.evaluation.rate],
  ["Zoekstappen¹", (s) => best(s)?.evaluation.avgSteps],
  ["Hints", (s) => hints(s)],
  ["Informatica", (s) => list(s.informatics).filter((v) => v === true).length],
  ["Python-ervaring", (s) => boolText(s.python)],
  ["Laatste activiteit", (s) => s.updatedAt],
];
export function answerRows(data, filters, sheet = "ordering") {
  return answerGrid(visibleSessions(data, filters), sheet);
}
export function answersOverview(data, filters, sheet = "ordering") {
  return (
    '<section class="answer-sheet"><div class="sheet-heading"><h1 tabindex="-1">Antwoorden</h1><div class="toolbar"><label class="search">Groepje zoeken<input id="search" type="search" value="' +
    h(filters.search) +
    '"></label><label>Workshopronde<select id="round">' +
    options([["", "Alle rondes"], ...roundOptions(data)], filters.round) +
    '</select></label><label>Status<select id="status">' +
    options(
      [
        ["", "Alle statussen"],
        ["active", "Actief"],
        ["closed", "Afgesloten"],
        ["submitted", "Ingeleverd"],
        ["pending", "Na te kijken"],
        ["done", "Beoordeeld"],
        ["archive", "Gearchiveerd"],
      ],
      filters.status,
    ) +
    "</select></label></div></div>" +
    answerTabs(sheet) +
    '<div id="rows">' +
    answerRows(data, filters, sheet) +
    "</div></section>"
  );
}
function visibleSessions(data, filters) {
  return data.sessions.filter((s) => {
    const g = data.grades[s.id] || {};
    return (
      (filters.status === "archive" ? g.archived : !g.archived) &&
      (!filters.round || s.workshopId === filters.round) &&
      (!filters.search ||
        [names(s), s.workshopId, s.id]
          .join(" ")
          .toLocaleLowerCase("nl")
          .includes(filters.search.toLocaleLowerCase("nl"))) &&
      (filters.status !== "submitted" || s.submittedAt) &&
      (filters.status !== "active" || (!s.submittedAt && !isClosed(s))) &&
      (filters.status !== "closed" || isClosed(s)) &&
      (filters.status !== "pending" || (s.submittedAt && !g.complete)) &&
      (filters.status !== "done" || g.complete)
    );
  });
}
export function overviewTable(data, filters, local) {
  const rows = visibleSessions(data, filters);
  if (!rows.length) {
    const connect = local && !data.sessions.length && globalThis.DOBBLE_PROXY;
    const prompt = data.sessions.length
      ? "Pas je zoekterm of filters aan."
      : connect
        ? "Verbind met de schoolopslag om je groepjes op te halen, of open een workshopbestand."
        : local
          ? "Open de JSON-export van een groepje om de antwoorden te bekijken."
          : "Zodra een groepje de voortgang synchroniseert, verschijnt de workshop hier.";
    const actions = data.sessions.length
      ? '<button data-action="clear">Filters wissen</button>'
      : connect
        ? '<button data-action="login" class="primary">Inloggen als docent</button> <button data-action="import">Sessies importeren</button>'
        : local
          ? '<button data-action="import" class="primary">Sessies importeren</button>'
          : "";
    return `<div class="blank">${emptyArt}<h3>${data.sessions.length ? "Geen groepjes gevonden" : "Nog geen groepjes"}</h3><p>${prompt}</p>${actions}</div>`;
  }
  const col = cols[filters.col][1];
  rows.sort((a, b) => {
    const x = col(a, data.grades[a.id]),
      y = col(b, data.grades[b.id]);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    const diff =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), "nl", { numeric: true });
    return filters.desc ? -diff : diff;
  });
  const headings = [
    ["Groepje", 0],
    ["Voortgang", 1],
    ["Status", 4],
    ["Opdrachten", 5],
    ["Agent", 7],
    ["Activiteit", 12],
  ];
  return `<div class="table-scroll group-list" role="region" aria-label="Groepjes"><table class="group-table"><colgroup><col style="width:23%"><col style="width:23%"><col style="width:15%"><col style="width:14%"><col style="width:12%"><col style="width:13%"></colgroup><thead><tr>${headings.map(([title, i]) => `<th scope="col" ${filters.col === i ? 'aria-sort="' + (filters.desc ? "descending" : "ascending") + '"' : ""}><button data-sort="${i}">${title} ${filters.col === i ? (filters.desc ? "↓" : "↑") : ""}</button></th>`).join("")}</tr></thead><tbody>${rows
    .map((s) => {
      const r = best(s),
        g = data.grades[s.id] || {};
      const cells = [
        '<div class="progress-cell"><progress max="100" value="' +
          progress(s) +
          '" aria-label="Voortgang van ' +
          h(names(s)) +
          '"></progress><span>' +
          nfmt(progress(s)) +
          "%</span></div><small>" +
          h(s.stage || "—") +
          "</small>" +
          milestones(s),
        statusTag(
          isClosed(s)
            ? "Afgesloten"
            : s.submittedAt
              ? "Ingeleverd"
              : s.researchGroup?.phase === "experiment-individual"
                ? "Wacht op " +
                  s.researchGroup.tasks.filter(
                    (t) =>
                      t.experiment === s.researchGroup.experiment &&
                      !s.researchGroup.selected[t.id] &&
                      !s.researchGroup.waivers[t.id],
                  ).length +
                  " varianten"
                : s.researchGroup?.phase === "experiment-shared"
                  ? "Samen vergelijken"
                  : "Actief",
          s.submittedAt ? "good" : "",
        ) +
          "<br>" +
          statusTag(
            review(s, g),
            g.complete ? "good" : s.submittedAt ? "wait" : "",
          ),
        s.compact ? "<span>Basisroute · " + (s.compact.formulaChecked ? "telling klaar" : "telling bezig") + "</span><small>" + runs(s).length + "/2 trainingen · " + s.compact.hints.length + " hints</small>" : "<span>Wiskunde " +
          passes(s) +
          " / 4</span><small>" +
          runs(s).length +
          " trainingen · " +
          (hints(s) ?? "onbekend") +
          " hints</small>",
        r
          ? "<strong>" +
            pct(r.evaluation.rate) +
            "</strong><small>" +
            nfmt(r.evaluation.avgSteps) +
            " zoekstappen¹</small>"
          : "<small>Nog geen training</small>",
        date(s.updatedAt),
      ];
      const background =
        list(s.informatics).filter((value) => value === true).length +
        " / " +
        s.names.length +
        " informatica · Python " +
        boolText(s.python);
      return `<tr><th scope="row"><button class="link group-name" data-group="${h(s.id)}"><span>${h(names(s))}</span></button><small>${h(background)}</small>${!local ? `<button class="link lifecycle-row-action" data-action="${isClosed(s) ? "request-reopen" : "request-close"}" data-lifecycle-target="${h(s.id)}">${isClosed(s) ? "Heropenen" : "Afsluiten"}</button><button class="link lifecycle-row-action danger" data-action="request-reset" data-lifecycle-target="${h(s.id)}">Verwijderen / resetten</button>` : ""}</th>${cells.map((v, i) => `<td data-label="${headings[i + 1][0]}">${v}</td>`).join("")}</tr>`;
    })
    .join(
      "",
    )}</tbody></table></div><p class="meta">${count(rows.length, "groepje", "groepjes")} · ¹ Gemiddeld aantal zoekstappen in de run met de beste geëvalueerde winkans.</p>`;
}
export function overview(data, filters, local) {
  const active = data.sessions.filter(
    (s) =>
      !data.grades[s.id]?.archived &&
      (!filters.round || s.workshopId === filters.round),
  );
  const submitted = active.filter((s) => s.submittedAt);
  const metrics = [
    [
      "Actieve groepjes",
      active.filter((s) => !s.submittedAt && !isClosed(s)).length,
    ],
    ["Afgesloten", active.filter(isClosed).length],
    ["Ingeleverd", submitted.length],
    [
      "Gem. voortgang",
      active.length
        ? nfmt(active.reduce((n, s) => n + progress(s), 0) / active.length) +
          "%"
        : "—",
    ],
    [
      "Na te kijken",
      submitted.filter((s) => !data.grades[s.id]?.complete).length,
    ],
    ["Beoordeeld", active.filter((s) => data.grades[s.id]?.complete).length],
  ];
  return `<section class="group-overview"><h1 tabindex="-1">Groepjes</h1>
    <dl class="metrics">${metrics.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <div class="toolbar">
      <label class="search">Zoeken<input type="search" id="search" placeholder="Naam of sessie" value="${h(filters.search)}"></label>
      <label>Workshopronde<select id="round">${options([["", "Alle rondes"], ...roundOptions(data)], filters.round)}</select></label>
      <label>Status<select id="status">${options(
        [
          ["", "Alle statussen"],
          ["active", "Actief"],
          ["closed", "Afgesloten"],
          ["submitted", "Ingeleverd"],
          ["pending", "Na te kijken"],
          ["done", "Beoordeeld"],
          ["archive", "Gearchiveerd"],
        ],
        filters.status,
      )}</select></label>
      <label>Sorteren<select id="group-sort">${options(
        cols.map(([label], i) => [i, label]),
        filters.col,
      )}</select></label>
      <button type="button" data-sort="${filters.col}">${filters.desc ? "Aflopend ↓" : "Oplopend ↑"}</button>
    </div>${!local ? `<div class="actions group-close-all"><button data-action="request-close" data-lifecycle-scope="${filters.round ? "round" : "all"}" data-lifecycle-round="${h(filters.round)}">${filters.round ? "Deze hele ronde afsluiten" : "Alle workshops afsluiten"}</button><button class="danger" data-action="request-reset" data-lifecycle-scope="${filters.round ? "round" : "all"}" data-lifecycle-round="${h(filters.round)}">${filters.round ? "Groepjes in deze ronde verwijderen en resetten" : "Alle groepjes verwijderen en resetten"}</button></div>` : ""}<div id="rows">${overviewTable(data, filters, local)}</div></section>`;
}
export function leaderboard(data, current, round) {
  const groups = new Map();
  for (const s of data.sessions) {
    if (data.grades[s.id]?.archived || (round && s.workshopId !== round))
      continue;
    for (const run of runs(s)) {
      const key = cohort(run);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ s, run });
    }
  }
  const key = groups.has(current) ? current : groups.keys().next().value;
  const label = (r) =>
    variant(r) +
    " · " +
    r.evaluation.n +
    " evaluatiepotjes · seed " +
    r.evaluationSeed +
    " · model " +
    r.modelVersion;
  let content = `<div class="blank">${emptyArt}<h3>Nog geen vergelijkbare runs</h3><p>De tabel gebruikt runs met een bekende spelvariant, modelversie, evaluatieseed en aantal evaluatiepotjes.</p></div>`;
  if (key) {
    const ordered = groups
      .get(key)
      .slice()
      .sort(
        (a, b) =>
          b.run.evaluation.rate - a.run.evaluation.rate ||
          a.run.evaluation.avgSteps - b.run.evaluation.avgSteps,
      );
    const bestByGroup = new Map();
    ordered.forEach((row) => {
      if (!bestByGroup.has(row.s.id)) bestByGroup.set(row.s.id, row);
    });
    content = `<div class="table-scroll" role="region" tabindex="0" aria-label="Agentprestaties per groepje"><table><thead><tr>${["Groepje", "Run", "Winkans", "Zoekstappen", "Baseline", "Meest gebruikt", "Beloningsfunctie"].map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${[
      ...bestByGroup.values(),
    ]
      .map(({ s, run: r }) => {
        const distribution = list(r.evaluation.choices);
        const max = Math.max(...distribution);
        const common = strategies
          .filter((st, i) => distribution[i] === max)
          .join(", ");
        return `<tr><th scope="row"><button class="link" data-group="${h(s.id)}">${h(names(s))}</button></th><td>${runs(s).findIndex((x) => x.id === r.id) + 1}</td><td>${pct(r.evaluation.rate)}</td><td>${nfmt(r.evaluation.avgSteps)}</td><td>${pct(r.baseline?.rate)}</td><td>${h(common || "—")} · ${pct(max)}</td><td><details><summary>Bekijken</summary>${reward(r)}</details></td></tr>`;
      })
      .join("")}</tbody></table></div>`;
  }
  return `<h1 tabindex="-1">Agentvergelijking</h1><p class="lead">Bekijk de beste run per groepje binnen dezelfde test. Bij een gelijke winkans staat de agent met de minste zoekstappen bovenaan.</p>
    <div class="toolbar"><label>Workshopronde<select id="leader-round">${options([["", "Alle rondes"], ...roundOptions(data)], round)}</select></label><label>Spelvariant en evaluatie<select id="cohort" ${key ? "" : "disabled"}>${options(groups.size ? [...groups].map(([k, rows]) => [k, label(rows[0].run)]) : [["", "Geen runs beschikbaar"]], key)}</select></label></div>${content}`;
}
export function management(data, local) {
  const rounds = roundOptions(data);
  return `<h1 tabindex="-1">Workshopbeheer</h1><p class="lead">Beheer workshoprondes, inzendingen en bestanden voor je eigen administratie.</p>
  <div class="manage section-stack"><section class="box"><h2>Resultaten exporteren</h2><p class="muted">CSV bevat een regel per trainingsrun. JSON bewaart ook de volledige sessies en bijbehorende docentfeedback.</p><div class="actions"><button data-action="all-csv" ${data.sessions.length ? "" : "disabled"}>Alle resultaten als CSV</button><button data-action="all-json" ${data.sessions.length || data.rounds.length ? "" : "disabled"}>Volledige JSON-export</button></div></section>
    <section class="box"><h2>Workshoprondes</h2>${
      rounds.length
        ? `<ul class="round-management">${rounds
            .map(([id, name]) => {
              const closed = data.rounds.find((r) => r.id === id)?.closed;
              return `<li><div><strong>${h(name)}</strong><small>${h(id)} · ${closed ? "Afgesloten" : "Open"}</small></div>${!local ? `<button data-action="${closed ? "request-reopen" : "request-close"}" data-lifecycle-scope="round" data-lifecycle-round="${h(id)}">${closed ? "Ronde heropenen" : "Ronde afsluiten"}</button><button class="danger" data-action="request-reset" data-lifecycle-scope="round" data-lifecycle-round="${h(id)}">Groepjes verwijderen en resetten</button>` : ""}</li>`;
            })
            .join("")}</ul>`
        : '<p class="muted">Er zijn nog geen workshoprondes.</p>'
    }<button data-action="new-round">Ronde aanmaken</button></section>
    ${!local ? '<section class="box"><h2>Alles afsluiten</h2><p>Stop alle huidige workshops en sluit de bestaande rondes. Het werk blijft bewaard.</p><button data-action="request-close" data-lifecycle-scope="all">Alle workshops afsluiten</button></section>' : ""}
    ${!local ? '<section class="box"><h2>Groepjes verwijderen en resetten</h2><p>Verwijder alle groepjes, antwoorden en beoordelingen en laat de leerlingen opnieuw beginnen.</p><button class="danger" data-action="request-reset" data-lifecycle-scope="all">Alle groepjes verwijderen en resetten</button></section>' : ""}
    <section class="box"><h2>Archief</h2><p class="muted">Gearchiveerde groepjes blijven beschikbaar met alle antwoorden en beoordelingen.</p><button data-action="show-archive">Gearchiveerde groepjes</button></section>
    <section class="box"><h2>${local ? "Lokale bestanden" : "Schoolopslag"}</h2><p class="muted">${local ? "Open een workshopbestand of een eerder bewaarde dashboardexport. Bewaar je beoordeling als bestand voordat je dit tabblad sluit." : "De sessielijst wordt elke minuut bijgewerkt zolang dit tabblad zichtbaar is."}</p><button data-action="${local ? "import" : "refresh"}">${local ? "Sessies importeren" : "Nu verversen"}</button></section></div>`;
}
