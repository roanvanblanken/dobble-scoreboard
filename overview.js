import {
  best,
  boolText,
  cohort,
  date,
  escapeHtml as h,
  hints,
  list,
  names,
  mathResponse,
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
export function answerRows(data,filters) {
  const groups=visibleSessions(data,filters);
  if (!groups.length) return '<p class="blank">Er zijn geen groepjes voor deze selectie.</p>';
  return groups.map(s=>{
    const math=s.math || {}, reflection=s.reflection || {};
    const answers=Object.entries(math.questions || {}).map(([key,question])=>{
      const answer=key==='sort'
        ? Object.entries(math.sort || {}).map(([i,symbol])=>'Kaart '+String.fromCharCode(65+Number(i))+' → '+(math.symbolNames?.[symbol] ?? symbol)).join('\n')
        : mathResponse(math,key);
      return '<tr><th scope="row">'+h(question)+'</th><td class="answer-text">'+h(answer || 'Nog geen antwoord.')+'</td></tr>';
    }).join('');
    const reflections=list(reflection.questions).map((question,i)=>'<tr><th scope="row">'+h(question)+'</th><td class="answer-text">'+h(reflection.answers?.[i] || 'Nog geen antwoord.')+'</td></tr>').join('');
    return '<section class="answer-group"><div class="section-head"><h2>'+h(names(s))+'</h2><button data-group="'+h(s.id)+'">Nakijken en feedback</button></div><div class="group-progress"><span>'+h(s.stage)+'</span><progress max="100" value="'+progress(s)+'" aria-label="Workshopvoortgang"></progress><strong>'+nfmt(progress(s))+'%</strong></div><h3>Wiskunde</h3><div class="table-scroll"><table class="answer-table"><thead><tr><th>Vraag</th><th>Antwoord van het groepje</th></tr></thead><tbody>'+answers+'</tbody></table></div><h3>Reflectie</h3><div class="table-scroll"><table class="answer-table"><thead><tr><th>Vraag</th><th>Antwoord van het groepje</th></tr></thead><tbody>'+reflections+'</tbody></table></div></section>';
  }).join('');
}
export function answersOverview(data,filters) {
  return '<h1 tabindex="-1">Antwoorden van de groepjes</h1><div class="toolbar"><label class="search">Zoek een groepje<input id="search" type="search" value="'+h(filters.search)+'"></label><label>Workshopronde<select id="round">'+options([['','Alle rondes'],...roundOptions(data)],filters.round)+'</select></label></div><div id="rows">'+answerRows(data,filters)+'</div>';
}
function visibleSessions(data,filters) {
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
      (filters.status !== "active" || !s.submittedAt) &&
      (filters.status !== "pending" || (s.submittedAt && !g.complete)) &&
      (filters.status !== "done" || g.complete)
    );
  });
}
export function overviewTable(data, filters, local) {
  const rows = visibleSessions(data,filters);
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
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Groepjes, schuif horizontaal voor alle kolommen"><table class="wide"><thead><tr>${cols.map(([title], i) => `<th scope="col" ${i === 0 ? 'class="frozen"' : ""} ${filters.col === i ? 'aria-sort="' + (filters.desc ? "descending" : "ascending") + '"' : ""}><button data-sort="${i}">${title} ${filters.col === i ? (filters.desc ? "↓" : "↑") : ""}</button></th>`).join("")}</tr></thead><tbody>${rows
    .map((s) => {
      const r = best(s),
        g = data.grades[s.id] || {};
      const cells = [
        '<div class="progress-cell"><progress max="100" value="'+progress(s)+'" aria-label="Voortgang van '+h(names(s))+'"></progress><span>'+nfmt(progress(s))+'%</span></div>',
        h(s.stage || "—"),
        statusTag(
          s.submittedAt ? "Ingeleverd" : "Actief",
          s.submittedAt ? "good" : "",
        ),
        statusTag(
          review(s, g),
          g.complete ? "good" : s.submittedAt ? "wait" : "",
        ),
        passes(s) + " / 4",
        runs(s).length,
        pct(r?.evaluation.rate),
        nfmt(r?.evaluation.avgSteps),
        hints(s),
        list(s.informatics)
          .map((v, i) => h(s.names[i] || "Leerling") + " · " + boolText(v))
          .join("<br>") || "—",
        boolText(s.python),
        date(s.updatedAt),
      ];
      return `<tr><th class="frozen" scope="row"><button class="link" data-group="${h(s.id)}">${h(names(s))}</button></th>${cells.map((v) => `<td>${v}</td>`).join("")}</tr>`;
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
    ["Actieve groepjes", active.length - submitted.length],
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
  return `<h1 tabindex="-1">Workshopoverzicht</h1><p class="lead">Volg de groepjes en bekijk hun bewijzen, experimenten en reflecties.</p>
    <dl class="metrics">${metrics.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <div class="section-head"><h2>Groepjes</h2></div><div class="toolbar">
      <label class="search">Zoeken<input type="search" id="search" placeholder="Naam of sessie" value="${h(filters.search)}"></label>
      <label>Workshopronde<select id="round">${options([["", "Alle rondes"], ...roundOptions(data)], filters.round)}</select></label>
      <label>Status<select id="status">${options(
        [
          ["", "Alle statussen"],
          ["active", "Actief"],
          ["submitted", "Ingeleverd"],
          ["pending", "Na te kijken"],
          ["done", "Beoordeeld"],
          ["archive", "Gearchiveerd"],
        ],
        filters.status,
      )}</select></label>
    </div><div id="rows">${overviewTable(data, filters, local)}</div>`;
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
    <section class="box"><h2>Workshoprondes</h2>${rounds.length ? `<ul>${rounds.map(([id, name]) => `<li>${h(name)}${id === name ? "" : " · " + h(id)}</li>`).join("")}</ul>` : '<p class="muted">Er zijn nog geen workshoprondes.</p>'}<button data-action="new-round">Ronde aanmaken</button></section>
    <section class="box"><h2>Archief</h2><p class="muted">Gearchiveerde groepjes blijven beschikbaar met alle antwoorden en beoordelingen.</p><button data-action="show-archive">Gearchiveerde groepjes</button></section>
    <section class="box"><h2>${local ? "Lokale bestanden" : "Schoolopslag"}</h2><p class="muted">${local ? "Open een workshopbestand of een eerder bewaarde dashboardexport. Bewaar je beoordeling als bestand voordat je dit tabblad sluit." : "De sessielijst wordt elke minuut bijgewerkt zolang dit tabblad zichtbaar is."}</p><button data-action="${local ? "import" : "refresh"}">${local ? "Sessies importeren" : "Nu verversen"}</button></section></div>`;
}
