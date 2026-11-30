import "./protocol.js";
import { escapeHtml as h, list, date, pct, nfmt } from "./data.js";
const P = globalThis.DobbleProtocol;
export const members = (s) =>
  s.team?.members?.filter((m) => m.session) || [
    { id: s.id, name: s.names.join(", "), session: s },
  ];
export function uniqueHints(s) {
  const individual = [],
    shared = new Map();
  let unknown = false;
  for (const m of members(s)) {
    const rows = P.hintRows(m.session);
    if (rows === null) {
      unknown = true;
      continue;
    }
    for (const x of rows) {
      if (x.scope === "shared")
        shared.set(x.taskId + ":" + (x.text || x.hintId), x);
      else individual.push({ ...x, studentId: m.id });
    }
  }
  return { individual, shared: [...shared.values()], unknown };
}
const taskNames = {
  ordering: "Kaarten ordenen",
  groups: "Groepsgrootte en kaart A",
  mini: "Mini-Dobble",
  generalise: "Algemeen bewijs",
  rules: "Spelvoorwaarden",
  "final-reflection": "Eindreflectie",
};
const label = (id) =>
  taskNames[id] ||
  (/^e[123]-/.test(id)
    ? "Experiment " + id[1] + ": " + (P.variants[id.slice(3)] || id.slice(3))
    : id);
export function events(s) {
  const all = list(s.analytics?.events).slice();
  if (!s.analytics?.fromStart) {
    for (const [i, row] of list(s.math?.history).entries()) {
      if (row.id && all.some((e) => e.id === row.id)) continue;
      all.push({
        id: row.id || "legacy-" + i,
        type: "attempt",
        taskId:
          ["ordering", "groups", "mini", "generalise"][row.exercise] ||
          String(row.exercise),
        at: row.timestamp || row.at,
        answers: row.answers,
        correct: null,
        feedback:
          row.feedback ||
          "Historische poging; oorspronkelijke correctheidsregistratie beperkt.",
        legacy: true,
      });
    }
  }
  return all.sort((a, b) => String(a.at).localeCompare(String(b.at)));
}
export function learning(s) {
  const hs = uniqueHints(s);
  return (
    '<section class="box learning-analytics" data-analytics-live><h2>Pogingen, hints en voortgang</h2><p>Unieke individuele hints: ' +
    hs.individual.length +
    ". Unieke gezamenlijke hints: " +
    hs.shared.length +
    "." +
    (hs.unknown
      ? " Voor een deel van het oudere werk is hintgebruik onbekend."
      : "") +
    " Concepten en automatische opslag tellen niet als poging.</p>" +
    members(s)
      .map((m) => {
        const es = events(m.session),
          ids = [
            ...new Set([
              ...es
                .filter((e) => e.type === "attempt" || e.type === "hint")
                .map((e) => e.taskId),
              ...Object.keys(m.session.analytics?.active || {}),
            ]),
          ];
        return (
          "<details><summary>" +
          h(m.name) +
          " · " +
          es.filter((e) => e.type === "attempt").length +
          " ingediende pogingen · " +
          list(m.session.research?.trainingAttempts).length +
          " trainingen</summary>" +
          (!m.session.analytics
            ? "<p>Gedetailleerde tijdregistratie ontbrak in deze historische sessie.</p>"
            : "") +
          '<div class="table-scroll"><table><thead><tr><th>Opdracht</th><th>Pogingen</th><th>Fout vastgesteld</th><th>Unieke hints</th><th>Actieve tijd</th><th>Status</th></tr></thead><tbody>' +
          ids
            .map((id) => {
              const ts = es.filter((e) => e.taskId === id),
                as = ts.filter((e) => e.type === "attempt"),
                hints = P.hintRows(m.session)?.filter((x) => x.taskId === id),
                last = as.at(-1),
                active = m.session.analytics?.active?.[id];
              return (
                "<tr><td>" +
                h(label(id)) +
                "</td><td>" +
                as.length +
                "</td><td>" +
                as.filter((x) => x.correct === false).length +
                "</td><td>" +
                (hints?.length ?? "Onbekend") +
                "</td><td>" +
                (Number.isFinite(active)
                  ? nfmt(active / 60000) + " min"
                  : "Onbekend") +
                "</td><td>" +
                (last?.correct === true
                  ? "Gecontroleerd juist"
                  : last?.correct === false
                    ? "Nog niet juist"
                    : last
                      ? "Open antwoord ingediend"
                      : "Bezig") +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>" +
          ids
            .map(
              (id) =>
                "<details><summary>Tijdlijn: " +
                h(label(id)) +
                '</summary><ol class="event-timeline">' +
                es
                  .filter((e) => e.taskId === id)
                  .map(
                    (e) =>
                      "<li><time>" +
                      h(date(e.at)) +
                      "</time> <strong>" +
                      h(
                        {
                          open: "Opdracht geopend",
                          hint: "Hint geopend",
                          attempt: "Antwoord ingediend",
                          training: "Training",
                          recovery: "Herstelactie",
                        }[e.type] || e.type,
                      ) +
                      "</strong>" +
                      (e.correct === false
                        ? " · automatisch onjuist"
                        : e.correct === true
                          ? " · automatisch juist"
                          : "") +
                      (e.activeMs !== undefined
                        ? " · " + nfmt(e.activeMs / 60000) + " actieve min"
                        : "") +
                      (e.hintsBefore
                        ? "<p>Hints vooraf: " + e.hintsBefore.length + "</p>"
                        : "") +
                      (e.text ? "<p>" + h(e.text) + "</p>" : "") +
                      (e.answers
                        ? "<pre>" +
                          h(JSON.stringify(e.answers, null, 2)) +
                          "</pre>"
                        : "") +
                      (e.feedback
                        ? "<p>Feedback: " + h(e.feedback) + "</p>"
                        : "") +
                      (e.status ? "<p>" + h(e.status) + "</p>" : "") +
                      "</li>",
                  )
                  .join("") +
                "</ol></details>",
            )
            .join("") +
          "</details>"
        );
      })
      .join("") +
    '<p class="muted">Deze registratie beschrijft het leerproces. Veel pogingen of hints leiden niet automatisch tot een lager oordeel. Open antwoorden blijven bij de bestaande rubric.</p></section>'
  );
}
export function research(s, local) {
  const f = s.researchGroup || s.team?.flow;
  if (!f) return "";
  const missing = f.tasks.filter(
    (t) =>
      t.experiment === f.experiment && !f.selected[t.id] && !f.waivers[t.id],
  );
  const opts = s.team.members
    .filter((m) => m.id && !m.leftAt)
    .map((m) => '<option value="' + h(m.id) + '">' + h(m.name) + "</option>")
    .join("");
  return (
    '<section class="box" data-research-live><h2>Groepsonderzoek</h2><p><strong>' +
    h(s.stage) +
    "</strong> · " +
    s.team.members.length +
    " leerlingen · laatste opgeslagen wijziging " +
    h(date(s.updatedAt)) +
    "</p><p>" +
    (missing.length
      ? "Ontbrekend: " + missing.map((t) => h(P.variants[t.variant])).join(", ")
      : "Geen ontbrekende varianten in deze fase.") +
    ' Geen recente activiteit bewijst geen apparaatstoring.</p><div class="table-scroll"><table><thead><tr><th>Leerling</th><th>Actieve opdracht</th><th>Zelfstandig wiskunde</th><th>Laatste training</th><th>Laatste opgeslagen wijziging</th></tr></thead><tbody>' +
    s.team.members
      .map(
        (m) =>
          "<tr><td>" +
          h(m.name) +
          "</td><td>" +
          h(
            m.leftAt
              ? "Groepje verlaten"
              : m.session?.stage || "Nog niet aangemeld",
          ) +
          "</td><td>" +
          (m.ready ? "Afgerond" : "Nog niet afgerond") +
          "</td><td>" +
          h(
            m.session?.research?.trainingAttempts?.at(-1)?.status ||
              "Niet geregistreerd",
          ) +
          "</td><td>" +
          h(date(m.session?.updatedAt)) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    P.experiments(f)
      .map(
        (e) =>
          "<details " +
          (e === f.experiment ? "open" : "") +
          "><summary>Onderzoek " +
          (P.experiments(f).indexOf(e) + 1) +
          ": " +
          h(P.titles[e]) +
          '</summary><div class="experiment-columns">' +
          f.tasks
            .filter((t) => t.experiment === e)
            .map((t) => {
              const selected = f.selected[t.id],
                r = selected?.run;
              return (
                "<article><h3>" +
                h(P.variants[t.variant]) +
                "</h3><p>" +
                h(s.team.members.find((m) => m.id === t.ownerId)?.name) +
                "</p>" +
                (r
                  ? "<p><strong>" +
                    pct(r.evaluation.rate) +
                    "</strong> gewonnen<br>" +
                    nfmt(r.evaluation.avgSteps) +
                    " zoekstappen<br>" +
                    pct(r.evaluation.avgSteps / r.params.k) +
                    " van de symbolen bekeken<br>Baseline " +
                    pct(r.baseline.rate) +
                    '</p><progress max="1" value="' +
                    r.evaluation.rate +
                    '" aria-label="Evaluatiewinkans"></progress><p>' +
                    h(
                      r.params.rules
                        .filter((x) => x.enabled !== false)
                        .map(
                          (x) => (x.label || P.names[x.id]) + ": " + x.points,
                        )
                        .join("; "),
                    ) +
                    "</p>" +
                    curve(r.series)
                  : "<p>Resultaat ontbreekt" +
                    (f.waivers[t.id] ? ": " + h(f.waivers[t.id].reason) : "") +
                    "</p>") +
                "</article>"
              );
            })
            .join("") +
          "</div>" +
          (f.conclusions[e]
            ? "<ol>" +
              f.conclusions[e].answers
                .map((a) => "<li>" + h(a) + "</li>")
                .join("") +
              "</ol>"
            : "<p>Gezamenlijke conclusie nog niet ingediend.</p>") +
          "</details>",
      )
      .join("") +
    '<section class="box" data-learning-evidence><h2>Eigen ontwerpen en strategieonderzoek</h2>' +
    members(s)
      .map(
        (m) =>
          "<article><h3>" +
          h(m.name) +
          "</h3>" +
          list(m.session.runs)
            .filter((r) => r.taskId === "own-design")
            .map(
              (r) =>
                "<p>Eigen ontwerp: " +
                pct(r.evaluation.rate) +
                " gewonnen, " +
                nfmt(r.evaluation.avgSteps) +
                " zoekstappen. Willekeurige bot: " +
                pct(r.baseline.rate) +
                ".</p><p>" +
                h(
                  r.params.rules
                    .filter((x) => x.enabled !== false)
                    .map((x) => (x.label || P.names[x.id]) + ": " + x.points)
                    .join("; "),
                ) +
                "</p><p>Verwachting: " +
                h(r.prediction) +
                "</p><table><caption>Zoekstrategieën bij de evaluatie</caption><tbody>" +
                [
                  "Groot eerst",
                  "Klein eerst",
                  "Links naar rechts",
                  "Zeldzaam eerst",
                  "Bekend eerst",
                  "Willekeurig",
                ]
                  .map(
                    (name, i) =>
                      "<tr><th>" +
                      name +
                      "</th><td>" +
                      pct(r.evaluation.choices?.[i]) +
                      "</td></tr>",
                  )
                  .join("") +
                "</tbody></table>",
            )
            .join("") +
          "<p>Verklaring bij hetzelfde kaartenpaar: " +
          h(m.session.research?.strategyStudy?.answer || "Nog niet bewaard") +
          "</p></article>",
      )
      .join("") +
    (f.reflection
      ? "<h3>Gezamenlijke eindreflectie</h3><ol>" +
        f.reflection.answers
          .map(
            (a, i) =>
              "<li><strong>" +
              h(f.reflection.questions?.[i] || "Reflectievraag " + (i + 1)) +
              "</strong><p>" +
              h(a) +
              "</p></li>",
          )
          .join("") +
        "</ol>"
      : "") +
    "</section>" +
    "<details><summary>Alle trainingspogingen</summary>" +
    members(s)
      .map(
        (m) =>
          "<h3>" +
          h(m.name) +
          "</h3>" +
          list(m.session.research?.trainingAttempts)
            .map(
              (a) =>
                "<details><summary>" +
                h(label(a.taskId)) +
                " · poging " +
                h(a.attempt) +
                " · " +
                h(a.status) +
                (Object.values(f.selected).some((x) => x.runId === a.runId)
                  ? " · geselecteerd"
                  : "") +
                "</summary><p>Start " +
                h(date(a.startedAt)) +
                " · duur " +
                (Number.isFinite(a.durationMs)
                  ? nfmt(a.durationMs / 1000) + " s"
                  : "Niet afgerond / onbekend") +
                " · editor " +
                h(a.source?.mode) +
                " · hints vooraf " +
                (a.hintsBefore?.length ?? "Onbekend") +
                "</p><p>Verwachting: " +
                h(a.prediction) +
                "</p><pre>" +
                h(
                  JSON.stringify(
                    {
                      config: a.config,
                      referentie: a.reference,
                      verschillen: a.differences,
                    },
                    null,
                    2,
                  ),
                ) +
                "</pre></details>",
            )
            .join(""),
      )
      .join("") +
    "</details><details><summary>Herstel en uitzonderingen</summary>" +
    f.exceptions
      .map(
        (x) =>
          "<p>" + h(date(x.at) + " · " + x.kind + " · " + x.reason) + "</p>",
      )
      .join("") +
    members(s)
      .map(
        (m) =>
          "<p>" +
          h(m.name) +
          ": " +
          list(m.session.recovery?.backups).length +
          " bewaarde versieconflicten.</p>",
      )
      .join("") +
    "</details>" +
    (!local && !s.groupClosed && !s.team?.closed && f.phase !== "complete"
      ? '<details><summary>Taakverdeling of groepsleider herstellen</summary><label>Leerling<select id="group-action-pupil">' +
        opts +
        '</select></label><label>Variant<select id="group-action-task">' +
        f.tasks
          .filter((t) => t.experiment >= f.experiment)
          .map(
            (t) =>
              '<option value="' +
              t.id +
              '">Experiment ' +
              t.experiment +
              " · " +
              h(P.variants[t.variant]) +
              "</option>",
          )
          .join("") +
        '</select></label><label>Reden<textarea id="group-action-reason" maxlength="1000"></textarea></label><div class="actions"><button data-action="research-promote">Maak groepsleider</button>' +
        (f.phase === "experiment-individual"
          ? '<button data-action="research-reassign">Wijs variant opnieuw toe</button><button data-action="research-release">Verder met ontbrekende resultaten</button>'
          : "") +
        "</div></details>"
      : "") +
    "</section>"
  );
}
function curve(series) {
  return (
    '<svg viewBox="0 0 300 115" role="img" aria-label="Leercurve: winkans 0 tot 100 procent, 0 tot 1500 potjes"><path d="M10 15V95H290" fill="none" stroke="#9bafc0"/><polyline points="' +
    list(series)
      .map((p) => 10 + (280 * p.games) / 1500 + "," + (95 - 80 * p.rate))
      .join(" ") +
    '" fill="none" stroke="#2274aa" stroke-width="2"/><text x="10" y="110" font-size="9">0</text><text x="260" y="110" font-size="9">1500</text></svg>'
  );
}
