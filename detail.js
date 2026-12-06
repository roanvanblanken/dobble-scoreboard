import {
  assignments,
  isClosed,
  workStatus,
  boolText,
  cohort,
  date,
  escapeHtml as h,
  goals,
  hints,
  levels,
  list,
  names,
  mathResponse,
  nfmt,
  obj,
  passes,
  pct,
  progress,
  review,
  runs,
  strategies,
  variant,
} from "./data.js";
import { learning, research } from "./analytics.js";
import { compactDetail } from "./compact.js";

const text = (value) =>
  h(
    typeof value === "object" && value !== null
      ? JSON.stringify(value, null, 2)
      : (value ?? "—"),
  );
const answerKeysOpen = new Set([
  "whyGroup",
  "whyLimit",
  "proof",
  "proofGroups",
  "proofPerGroup",
  "proofTotal",
]);
export const options = (values, selected) =>
  values
    .map(
      ([v, label]) =>
        `<option value="${h(v)}"${String(v) === String(selected) ? " selected" : ""}>${h(label)}</option>`,
    )
    .join("");
const facts = (pairs) =>
  `<dl class="facts">${pairs.map(([k, v]) => `<dt>${h(k)}</dt><dd>${text(v)}</dd>`).join("")}</dl>`;
const graphic = (label, ratio, value) =>
  `<div class="mini-bar"><span>${h(label)}</span><progress max="1" value="${Math.min(1, Math.max(0, Number(ratio) || 0))}" aria-label="${h(label)}"></progress><span>${h(value)}</span></div>`;
const gradeField = (section, key, label, value, type) =>
  type === "level"
    ? `<label>${h(label)}<select data-grade="${section}" data-key="${h(key)}">${options(
        levels.map((l) => [l, l]),
        value || levels[0],
      )}</select></label>`
    : `<label>${h(label)}<textarea data-grade="${section}" data-key="${h(key)}" rows="2" maxlength="6000">${h(value)}</textarea></label>`;
const saveGrade = (local) =>
  `<button class="primary" type="button" data-action="save-grade">${local ? "Beoordeling lokaal bewaren" : "Beoordeling opslaan"}</button>`;

function summary(s, g) {
  return `<div class="details-grid"><section class="box"><h2>Groepje</h2>${facts(list(s.names).map((n, i) => [n, "Volgt informatica · " + boolText(s.informatics?.[i])]))}
    ${facts([
      ["Python-ervaring", boolText(s.python)],
      ["Programmeeromgeving", s.mode === "code" ? "Python-stijl" : "Blokken"],
      ["Workshopronde", s.workshopId],
      ["Workshopversie", s.version],
    ])}</section>
    <section class="box"><h2>Voortgang</h2><progress max="100" value="${progress(s)}" aria-label="Workshopvoortgang"></progress>${facts(
      [
        ["Onderdeel", s.stage],
        ["Afgerond", nfmt(progress(s)) + "%"],
        ["Wiskunde", passes(s) + " van 4 opdrachten"],
        ["Gebruikte hints", hints(s)],
        ["Trainingsruns", runs(s).length],
        ["Gespeelde spellen", list(s.games).length],
        ["Gestart", date(s.startedAt)],
        ["Laatste activiteit", date(s.updatedAt)],
        ["Ingeleverd", date(s.submittedAt)],
        ["Nakijkstatus", review(s, g)],
      ],
    )}</section></div>`;
}
function config(math) {
  const symbol = (id) => math.symbolNames?.[id] ?? String(id);
  const card = (ids) => list(ids).map(symbol).join(" · ") || "—";
  const cards = obj(math.cards);
  return `<details open><summary>Kaartconfiguratie van dit groepje</summary>${facts(
    [
      ["Startkaart", card(cards.start)],
      ...list(cards.group).map((c, i) => [
        "Kaart " + String.fromCharCode(65 + i),
        card(c),
      ]),
      ["Buitenstaander", card(cards.outside)],
      [
        "Geprobeerd op kaart A",
        list(math.tried)
          .map((k) => (k === "new" ? "Nieuwe symbolen" : symbol(k)))
          .join(", ") || "—",
      ],
      ["Aantal symbolen in het rekenvoorbeeld", math.example],
    ],
  )}</details>`;
}
function mathematics(s, g, models, local, scope = {}) {
  const m = obj(s.math);
  const symbol = (id) => m.symbolNames?.[id] ?? String(id);
  const shownHints = (i) => {
    const seen =
      m.usedHintTexts?.[i] ||
      list(m.hintTexts?.[i]).slice(0, m.hints?.[i] || 0);
    return seen.length
      ? `<details><summary>Gebruikte hints</summary><ol>${seen.map((item) => `<li>${text(item)}</li>`).join("")}</ol></details>`
      : "";
  };
  const pastAttempts = (i) => {
    const attempts = list(m.history).filter((row) => row?.exercise === i);
    return attempts.length
      ? `<details><summary>Bekijk antwoordpogingen (${attempts.length})</summary>${attempts
          .map(
            (row, n) =>
              `<h4>Poging ${n + 1}</h4><p class="small muted">${h(date(row.at))} · ${row.completed ? "Afgerond" : "Nog open"}</p>${facts(
                Object.entries(obj(row.answers)).map(([k, v]) => [
                  m.questions?.[k] || k,
                  k === "sort"
                    ? Object.entries(obj(v))
                        .map(
                          ([j, x]) =>
                            "Kaart " +
                            String.fromCharCode(65 + Number(j)) +
                            " → " +
                            symbol(x),
                        )
                        .join(", ")
                    : v,
                ]),
              )}`,
          )
          .join("")}</details>`
      : "";
  };
  const extraKeys = scope.shared
    ? []
    : Object.keys(obj(m.answers)).filter(
        (key) => key === "startGroups" || key.startsWith("trial"),
      );
  const extraAnswers = extraKeys.length
    ? "<section><h3>Startkaart en onderzochte keuzes</h3>" +
      facts(
        extraKeys.map((key) => [
          m.questions?.[key] || key,
          mathResponse(m, key),
        ]),
      ) +
      '<p class="small">' +
      (m.startAttempts || 0) +
      " controles bij de startkaart · " +
      (m.startHints || 0) +
      " hints</p>" +
      list(m.startHintTexts)
        .slice(0, m.startHints || 0)
        .map((hint) => '<p class="small">' + text(hint) + "</p>")
        .join("") +
      "</section>"
    : "";
  const adaptive = list(m.adaptiveHints).length
    ? "<details><summary>Hints bij het totale aantal kaarten</summary>" +
      list(m.adaptiveHints)
        .map(
          (hint) =>
            "<p>Bij antwoord " +
            text(hint.answer) +
            ". " +
            text(hint.text) +
            "</p>",
        )
        .join("") +
      "</details>"
    : "";
  return `<h2>${scope.prefix ? "Zelfstandige antwoorden van " + h(names(s)) : scope.shared ? "Samenwerkdeel" : "Wiskundige opdrachten"}</h2>${config(m)}${extraAnswers}${adaptive}${assignments
    .map(([title, keys], i) =>
      (scope.shared && i !== 3) || (scope.prefix && i === 3)
        ? ""
        : `<section><div class="section-head"><h3>${h(title)}</h3><span class="meta" data-live-stats="${h(s.id + ":" + i)}">${nfmt(m.attempts?.[i] ?? 0)} pogingen · ${nfmt(m.hints?.[i] ?? 0)} hints · ${m.passed?.[i] ? "Afgerond" : "Open"}</span></div>${shownHints(i)}${pastAttempts(i)}${keys
            .map((k) => {
              const response =
                k === "sort"
                  ? Object.entries(obj(m.sort))
                      .map(
                        ([index, id]) =>
                          "Kaart " +
                          String.fromCharCode(65 + Number(index)) +
                          " → " +
                          symbol(id),
                      )
                      .join("\n")
                  : m.answers?.[k];
              const check = answerKeysOpen.has(k)
                ? "Open redenering · beoordeling door docent"
                : m.checks?.[k] === true
                  ? "Automatische controle geslaagd"
                  : m.checks?.[k] === false
                    ? "Automatische controle vraagt verbetering"
                    : "Nog geen automatische controle";
              const gradeKey = (scope.prefix || "") + k;
              return `<article class="answer"><h4>${h(m.questions?.[k] || k)}</h4><p class="response" data-live-answer="${h(s.id + ":" + k)}">${text(response || "Nog geen antwoord.")}</p><p class="small muted" data-live-check="${h(s.id + ":" + k)}">${h(check)}</p>${models[k] ? `<div class="model-answer"><h4>Modelantwoord</h4><p class="wrap">${text(models[k])}</p></div>` : ""}
      <div class="section-stack">${answerKeysOpen.has(k) ? gradeField("mathLevels", gradeKey, "Beoordeling van de redenering", g.mathLevels[gradeKey], "level") : ""}${gradeField("mathFeedback", gradeKey, "Feedback bij deze vraag", g.mathFeedback[gradeKey])}</div></article>`;
            })
            .join("")}</section>`,
    )
    .join("")}
    <div class="actions">${saveGrade(local)}</div>`;
}
function curve(series) {
  const points = list(series).filter(
    (p) => Number.isFinite(p.games) && Number.isFinite(p.rate),
  );
  if (!points.length) return "";
  const max = Math.max(...points.map((p) => p.games), 1);
  const coords = points
    .map((p) =>
      [
        (42 + (p.games / max) * 310).toFixed(1),
        (94 - Math.max(0, Math.min(1, p.rate)) * 76).toFixed(1),
      ].join(","),
    )
    .join(" ");
  return `<h4>Ontwikkeling tijdens training</h4><svg class="chart" viewBox="0 0 372 120" role="img" aria-label="Leercurve. Winstaandeel van 0 tot 100 procent over ${max} gespeelde potjes"><path d="M42 18H352 M42 56H352 M42 94H352" fill="none" stroke="#ccdeed"/><g fill="#47627d" font-size="10"><text x="4" y="21">100%</text><text x="14" y="97">0%</text><text x="40" y="111">0</text><text x="352" y="111" text-anchor="end">${max} potjes</text></g><polyline points="${coords}" fill="none" stroke="#2468a8" stroke-width="3"/></svg>
    <details><summary>Leercurve in cijfers</summary>${facts(points.map((p) => [nfmt(p.games) + " potjes", pct(p.rate)]))}</details>`;
}
export function reward(run) {
  if (run.source?.mode === "code")
    return `<pre>${h(run.source.code || "Geen code ingevoerd.")}</pre>`;
  const rules = list(run.source?.blocks ?? run.params.rules).filter(
    (r) => r && r.enabled !== false,
  );
  return rules.length
    ? rules
        .map(
          (r) =>
            `<div class="rule">Als ${h(r.label || r.id)} · pas punten aan met ${r.points > 0 ? "+" : ""}${nfmt(r.points)}</div>`,
        )
        .join("")
    : '<p class="small muted">Geen actieve beloningsblokken.</p>';
}
export function runData(run) {
  const { evaluation: e, baseline: b = {}, params: p } = run;
  return `<p class="small muted">${h(variant(run))}</p>
    ${graphic("Winkans", e.rate, pct(e.rate))}${graphic("Baseline", b.rate, pct(b.rate))}
    ${graphic("Zoekstappen", e.avgSteps / p.k, nfmt(e.avgSteps))}${graphic("Baselinestappen", b.avgSteps / p.k, nfmt(b.avgSteps))}
    ${facts([
      ["Trainingspotjes", nfmt(p.games)],
      ["Trainingseed", p.seed],
      ["Evaluatiepotjes", nfmt(e.n)],
      ["Evaluatieseed", run.evaluationSeed],
      ["Winstpartijen", e.wins],
      ["Exploratie (ε)", p.epsilon],
      ["Leersnelheid (α)", p.alpha],
      ["Modelversie", run.modelVersion],
      ["Uitgevoerd", date(run.createdAt)],
    ])}
    <h4>Strategiegebruik bij evaluatie</h4>${strategies.map((st, i) => graphic(st, e.choices?.[i], pct(e.choices?.[i]))).join("")}
    <details open><summary>Beloningsfunctie · ${run.source?.mode === "code" ? "Python-stijl" : "Blokken"}</summary>${reward(run)}</details>${curve(run.series)}`;
}
const runLabel = (r, i) => "Run " + (i + 1) + " · " + variant(r);
function informatics(s, pair) {
  const rs = runs(s);
  const selected = [
    rs.find((r) => r.id === pair[0]) || rs[0],
    rs.find((r) => r.id === pair[1]) || rs[1],
  ].filter(Boolean);
  const opts = rs.map((r, i) => [r.id, runLabel(r, i)]);
  const games = list(s.games);
  return `<h2>Trainingsruns vergelijken</h2>${rs.length ? `<div class="compare section-stack">${selected.map((r, i) => `<article class="box"><label>${i ? "Tweede" : "Eerste"} run<select data-run="${i}">${options(opts, r.id)}</select></label>${runData(r)}</article>`).join("")}</div>${selected.length === 2 && (!cohort(selected[0]) || cohort(selected[0]) !== cohort(selected[1])) ? '<p class="muted">Deze runs hebben verschillende of onbekende evaluatieomstandigheden. Bekijk per run de vergelijking met de eigen baseline.</p>' : ""}` : '<p class="muted">Dit groepje heeft nog geen trainingsruns opgeslagen.</p>'}
  <div class="section-head"><h2>Spellen tegen de agent</h2></div>${games.length ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Spelresultaten"><table><thead><tr>${["Tijd", "Agent", "Spelmodus", "Uitslag", "Groepje", "Agent", "Fouten"].map((v) => `<th>${v}</th>`).join("")}</tr></thead><tbody>${games.map((g) => `<tr>${[date(g.createdAt), rs.some((r) => r.id === g.runId) ? "Run " + (rs.findIndex((r) => r.id === g.runId) + 1) : g.runId, g.mode, g.winner === "human" ? "Groepje wint" : g.winner === "bot" ? "Agent wint" : "—", g.humanWins, g.botWins, g.mistakes].map((v) => `<td>${text(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : '<p class="muted">Er is nog geen spel uitgespeeld.</p>'}`;
}
function reflection(s, g, local) {
  const ref = obj(s.reflection);
  const rs = runs(s),
    chosen = rs.filter((r) => list(ref.selected).includes(r.id));
  const questions = list(ref.questions);
  return `<h2>Reflectie op de experimenten</h2>${chosen.length ? `<details open><summary>Geselecteerde trainingsresultaten</summary>${chosen.map((r) => `<p>Run ${rs.indexOf(r) + 1} · ${h(variant(r))} · ${pct(r.evaluation.rate)} gewonnen · ${nfmt(r.evaluation.avgSteps)} zoekstappen</p>`).join("")}</details>` : '<p class="small muted">Het groepje heeft nog geen trainingsruns bij de reflectie gekozen.</p>'}
    ${questions.length ? questions.map((q, i) => `<article class="answer"><h3>${text(q)}</h3><p class="response">${text(ref.answers?.[i] || "Nog geen antwoord.")}</p>${gradeField("reflectionFeedback", String(i), "Feedback bij dit antwoord", g.reflectionFeedback[i])}</article>`).join("") : '<p class="muted">Er zijn nog geen reflectievragen opgeslagen.</p>'}
    <div class="actions">${saveGrade(local)}</div>`;
}
function grading(g, local, selectedGoals = goals) {
  return `<h2>Formatieve beoordeling</h2><div class="section-stack">${Object.entries(
    selectedGoals,
  )
    .map(([id, label]) =>
      gradeField("levels", id, label, g.levels[id], "level"),
    )
    .join("")}
    ${gradeField("feedback", "", "Algemene feedback", g.feedback)}<label class="check"><input type="checkbox" data-grade="complete" ${g.complete ? "checked" : ""}>Markeer deze workshop als volledig beoordeeld</label></div><div class="actions">${saveGrade(local)}</div>`;
}
export const detailTabs = [
  "Overzicht",
  "Wiskunde",
  "Informatica",
  "Reflectie",
  "Beoordeling",
];
export function detail(s, g, tab, pair, models, local, pupilId = "") {
  const pupil = s.team?.members.find(
    (member) => member.id === pupilId && member.session,
  );
  const teamInfo = s.team
    ? '<section class="team-summary" data-team-live><strong>' +
      h(
        isClosed(s)
          ? "Groepje afgesloten"
          : s.team.phase === "together"
            ? "Samen op het scherm van " + s.team.leaderName
            : "Eerst zelfstandig, daarna samen",
      ) +
      "</strong><ul>" +
      s.team.members
        .map(
          (member) =>
            "<li>" +
            h(member.name) +
            " <span>" +
            (member.leftAt
              ? "Groepje verlaten"
              : !member.session
                ? "Nog niet aangemeld"
                : isClosed(s)
                  ? "Afgesloten"
                  : member.ready
                    ? "Zelfstandig deel klaar"
                    : "Nog zelfstandig bezig") +
            "</span></li>",
        )
        .join("") +
      "</ul></section>"
    : "";
  const pupilSelect = s.team
    ? '<label class="pupil-picker">Antwoorden bekijken<select id="pupil-work">' +
      options(
        [
          ["", "Gezamenlijk werk"],
          ...s.team.members
            .filter((member) => member.session)
            .map((member) => [member.id, member.name + " · zelfstandig"]),
        ],
        pupilId,
      ) +
      "</select></label>"
    : "";
  const sections = [
    () => teamInfo + research(s, local) + summary(s, g) + learning(s),
    () =>
      pupilSelect +
      mathematics(
        pupil?.session || s,
        g,
        models,
        local,
        s.team ? (pupil ? { prefix: pupil.id + "_" } : { shared: true }) : {},
      ),
    () => research(s, local) + informatics(s, pair),
    () => reflection(s, g, local),
    () => grading(g, local),
  ];
  if (s.compact?.version === 1) {
    sections[0] = () => compactDetail(s, 0);
    sections[1] = () => compactDetail(s, 1);
    sections[2] = () => compactDetail(s, 2);
    sections[3] = () => compactDetail(s, 3);
    sections[4] = () => grading(g, local, {reason:s.compact.edition===2?'Kaartstructuur en telverband verklaren en toepassen':'De losse startkaart en de +1 uitleggen (eerdere vraag)',reward:'Uitleggen wat de agent leert en wat vaststaat',compare:'Een proef en conclusie met eigen meetwaarden onderbouwen'});
  }
  return `<button data-action="back" class="link backlink">Terug naar groepjes</button>
    <h1 tabindex="-1">${h(names(s))}</h1><p class="meta" data-lifecycle-live="status">${h(s.workshopId)} · ${workStatus(s)}${g.archived ? " · Gearchiveerd" : ""}</p>
    <div class="group-progress"><span>${h(s.stage)}</span><progress max="100" value="${progress(s)}" aria-label="Workshopvoortgang"></progress><strong>${nfmt(progress(s))}%</strong></div><nav class="tabs" aria-label="Onderdelen van dit groepje">${detailTabs.map((t, i) => `<button data-tab="${i}" ${tab === i ? 'aria-current="page"' : ""}>${t}</button>`).join("")}</nav>
    ${sections[tab]()}<div class="section-head"><h2>Sessiebeheer</h2></div><div class="actions" data-lifecycle-live="actions">${!local ? `<button data-action="${isClosed(s) ? "request-reopen" : "request-close"}" data-lifecycle-target="${h(s.id)}">${isClosed(s) ? "Groepje heropenen" : "Groepje afsluiten"}</button>` : ""}<button data-action="group-json">Groepje als JSON</button><button data-action="group-csv">Groepje als CSV</button><button data-action="archive">${g.archived ? "Terugzetten uit archief" : "Groepje archiveren"}</button>${!local ? `<button class="danger" data-action="request-reset" data-lifecycle-target="${h(s.id)}">Groepje verwijderen en leerlingen resetten</button>` : ""}</div>`;
}
