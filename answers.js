import {
  escapeHtml as h,
  mathResponse,
  names,
  progress,
  nfmt,
} from "./data.js";

const math = (key, label, width = 180) => ({
  key: "math:" + key,
  label,
  width,
});
const reflection = (index, label) => ({
  key: "reflection:" + index,
  label,
  width: 240,
});
export const worksheets = [
  {id:'basis', label:'Basisroute · 20 min', columns:[
    {key:'compact:formula',label:'Kaartonderzoek: eigen uitleg',width:260},
    {key:'compact:prediction',label:'Voorspelling',width:240},
    {key:'compact:conclusion',label:'Meting en conclusie',width:280},
    {key:'compact:exit',label:'Eigen uitleg per leerling',width:380},
  ]},
  {
    id: "ordering",
    label: "Ordenen",
    columns: [
      math("startGroups", "Aantal groepen", 110),
      math("sort", "Kaartindeling", 200),
      math("whyGroup", "Waarom één groep?", 280),
    ],
  },
  {
    id: "group",
    label: "Groepsgrootte",
    columns: [
      math("groupSymbols", "Symbolen per kaart", 100),
      math("outsideStart", "Overlap startkaart", 110),
      math("groupOverlap", "Overlap groepskaart", 110),
      math("availableSymbols", "Overige symbolen", 110),
      math("limit", "Maximum per groep", 110),
      math("whyLimit", "Toelichting", 240),
    ],
  },
  {
    id: "trials",
    label: "Keuzes kaart A",
    columns: [1, 3, 5, "new"].map((id, index) => ({
      key: "trial:" + id,
      label: id === "new" ? "Nieuwe symbolen" : "Keuze " + (index + 1),
      width: 220,
    })),
  },
  {
    id:"mini",label:"Mini-Dobble",columns:[math("miniTotal","Totaal aantal kaarten",180)],
  },
  {
    id: "formula",
    label: "Formule",
    columns: [
      math("groups", "Groepen bij S", 120),
      math("perGroup", "Kaarten per groep", 130),
      math("formula", "Bovengrens N", 180),
      math("example", "Rekenvoorbeeld", 150),
    ],
  },
  {
    id: "proof",
    label: "Bewijs",
    columns: [
      math("proofGroups", "Waarom zoveel groepen?", 260),
      math("proofPerGroup", "Waarom deze groepsgrootte?", 260),
      math("proofTotal", "Hoe tel je het totaal?", 260),
      math("proof", "Eerder opgeslagen bewijs", 260),
    ],
  },
  {
    id: "reflection",
    label: "Reflectie",
    columns: [
      reflection(0, "Beloningsregels"),
      reflection(3, "Winkans en zoekstappen"),
      reflection(6, "Vaste tactiek en leren"),
    ],
  },
  {
    id: "extra",
    label: "Verdieping",
    columns: [
      reflection(1, "Minder goede regels"),
      reflection(2, "Meest gekozen tactiek"),
      reflection(4, "Andere spelinstellingen"),
      reflection(5, "Andere spelvarianten"),
    ],
  },
];

function columnsFor(groups, sheet) {
  const columns = (
    worksheets.find((item) => item.id === sheet) || worksheets[0]
  ).columns;
  if (sheet !== "proof") return columns;
  const available = columns.filter((column) => {
    const key = column.key.slice(5);
    return groups.some((s) =>
      key === "proof"
        ? s.math?.answers?.proof
        : s.math?.questions?.[key] || s.math?.answers?.[key],
    );
  });
  return available.length ? available : [math("proof", "Bewijs", 360)];
}

export function answerCell(session, key) {
  const column = worksheets
    .flatMap((sheet) => sheet.columns)
    .find((item) => item.key === key);
  if (!column) return null;
  const [section, id] = key.split(":");
  const m = session.math || {};
  if(section==='compact') {
    const c=session.compact;
    const answer=!c?'Deze groep volgt de uitgebreide route.':id==='formula'?c.formula.extra:id==='exit'?session.names.map((n,i)=>n+': '+(c.exit[i]?.math||'Nog geen uitleg')+' / '+(c.exit[i]?.ai||'Nog geen uitleg')).join('\n'):c[id];
    return {question:column.label,answer:answer||'',tab:id==='exit'?3:id==='formula'?1:2};
  }
  if (section === "reflection")
    return {
      question: session.reflection?.questions?.[Number(id)] || column.label,
      answer: session.reflection?.answers?.[id] || "",
      tab: 3,
    };
  if (section === "trial") {
    const label =
      id === "new"
        ? "twee nieuwe symbolen"
        : m.symbolNames?.[Number(id)] || column.label;
    const parts = ["Rule", "Card", "Overlap"]
      .map((part) => mathResponse(m, "trial" + part + "_" + id))
      .filter(Boolean);
    return {
      question: "Kaart A met " + label,
      answer: parts.join("\n"),
      tab: 1,
    };
  }
  const answer =
    id === "sort"
      ? Object.entries(m.sort || {})
          .map(
            ([card, symbol]) =>
              "Kaart " +
              String.fromCharCode(65 + Number(card)) +
              " → " +
              (m.symbolNames?.[symbol] ?? symbol),
          )
          .join("\n")
      : mathResponse(m, id);
  return {
    question: m.questions?.[id] || column.label,
    answer: answer || "",
    modelKey: id,
    tab: 1,
  };
}

export function answerTabs(selected) {
  return (
    '<nav class="worksheet-tabs" aria-label="Opdrachten">' +
    worksheets
      .map(
        (sheet) =>
          '<button type="button" data-sheet="' +
          sheet.id +
          '" ' +
          (sheet.id === selected ? 'aria-current="page"' : "") +
          ">" +
          sheet.label +
          "</button>",
      )
      .join("") +
    "</nav>"
  );
}

export function answerGrid(groups, sheet) {
  const individual=["ordering","group","trials","mini"].includes(sheet);
  groups=groups.flatMap(session=>individual && session.team?
    session.team.members.filter(member=>member.session).map(member=>({...member.session,names:[member.name],parentGroupId:session.id,memberId:member.id,teamLabel:session.team.label})):[session]);
  if (!groups.length)
    return '<p class="blank">Er zijn geen groepjes voor deze selectie.</p>';
  const columns = columnsFor(groups, sheet);
  const minimum = 280 + columns.reduce((sum, column) => sum + column.width, 0);
  const heading =
    '<thead><tr><th scope="col" class="sheet-group">'+(individual?'Leerling / groepje':'Groepje')+'</th><th scope="col">Voortgang</th>' +
    columns
      .map((column) => '<th scope="col">' + h(column.label) + "</th>")
      .join("") +
    "</tr></thead>";
  const rows = [...groups]
    .sort((a, b) => names(a).localeCompare(names(b), "nl"))
    .map((session) => {
      const cells = columns
        .map((column) => {
          const cell = answerCell(session, column.key);
          return (
            '<td><button type="button" class="answer-cell ' +
            (!cell.answer ? "empty-cell" : "") +
            '" data-answer-session="' +
            h(session.parentGroupId||session.id) +
            '" data-answer-member="'+h(session.memberId||'')+'" data-answer-key="' +
            column.key +
            '" aria-label="' +
            h(names(session)) +
            " · " +
            h(cell.question) +
            '"><span>' +
            h(cell.answer || "—") +
            "</span></button></td>"
          );
        })
        .join("");
      return (
        '<tr><th scope="row" class="sheet-group"><button type="button" class="sheet-name" data-group="' +
        h(session.parentGroupId||session.id) +
        '"><span>' +
        h(names(session)) +
        '</span></button>'+(session.teamLabel?'<small>'+h(session.teamLabel)+'</small>':'')+'</th><td class="sheet-progress"><progress max="100" value="' +
        progress(session) +
        '" aria-label="Voortgang van ' +
        h(names(session)) +
        '"></progress><span>' +
        nfmt(progress(session)) +
        "%</span></td>" +
        cells +
        "</tr>"
      );
    })
    .join("");
  return (
    '<div class="answer-grid-scroll" role="region" aria-label="Antwoordenraster" tabindex="0"><table class="answer-grid" style="min-width:' +
    minimum +
    'px"><colgroup><col style="width:190px"><col style="width:90px">' +
    columns
      .map((column) => '<col style="width:' + column.width + 'px">')
      .join("") +
    "</colgroup>" +
    heading +
    "<tbody>" +
    rows +
    '</tbody></table></div><p class="sheet-caption">' +
    groups.length +
    (individual?" leerling(en) / groepje(s). ":" groepje(s). ")+"Open een cel voor het volledige antwoord.</p>"
  );
}
