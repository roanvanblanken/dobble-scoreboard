import { escapeHtml as h, pct, nfmt, date } from './data.js';

export function compactDetail(s, tab) {
  const c = s.compact;
  const revised = c.edition === 2;
  const minutes = c.timing.map(v => (v / 60000).toFixed(1));
  const answer = v => h(v || 'Nog niet ingevuld');
  const head = '<p class="goal"><strong>Basisroute · 20 minuten</strong> · Eén laptop per groepje. Open antwoorden vragen beoordeling door de docent.</p>';
  if (tab === 0) return head + `<div class="details-grid"><section class="box"><h2>Waar kan ik helpen?</h2>
    <p>Huidige stap: ${h(s.stage)}.</p><p>Oefenparen: ${c.matchRound}/3 · Kaarten ingedeeld: ${c.groupChecked ? 'ja' : 'nog niet'} · ${revised ? 'Telverband' : 'Telling'} gecontroleerd: ${c.formulaChecked ? 'ja' : 'nog niet'}.</p>
    <p>${s.runs.length}/2 agents getraind · ${c.exit.filter(e => e.math && e.ai).length}/${s.names.length} eigen terugblikken ingevuld.</p>
    <p>${c.hints.length} hints geopend · ${c.attempts.filter(e => !e.correct).length} onvolledige of onjuiste controles.</p>
    <p>Vraag: “Waarom horen deze kaarten bij elkaar?” of “Welk getal in de tabel ondersteunt je conclusie?”</p></section>
    <section class="box"><h2>Actieve tijd per stap</h2><p>${['Start', 'Oefenrondje', 'Kaarten', 'Telverband', 'AI-proef', 'Terugblik'].map((t, i) => h(t) + ': ' + minutes[i] + ' min').join('<br>')}</p>
    <p><strong>Totaal: ${nfmt(c.timing.reduce((a, b) => a + b, 0) / 60000)} minuten.</strong> Verborgen tabbladen en het hulpvenster tellen niet mee. De browser meet actieve tijd; dit bewijst geen beheersing.</p>
    <p>Richtlijn: 1 + 2 + 4 + 3 + 6 + 2 minuten, plus 2 minuten reserve.</p>
    <p><a href="leskaart.html" target="_blank" rel="noopener">Open de leskaart en het korte presentatiescript</a></p></section></div>`;
  if (tab === 1) return head + `<section class="box"><h2>${revised ? 'Kaartstructuur en telverband' : 'Eerdere poging · de telling'}</h2>
    <p>Indeling: ${Object.entries(c.groups).map(([k, v]) => 'kaart ' + (+k + 1) + ' → ' + h(['ster', 'maan', 'hart'][v] || 'onbekend')).join(' · ')}</p>
    <p>Groepjes: ${answer(c.formula.groups)} · Kaarten per groepje: ${answer(c.formula.perGroup)}</p>
    ${revised ? `<p>Toepassing bij S = 4: ${answer(c.formula.total)} kaarten.</p><h3>Waarom geen tweede gedeeld symbool in één groep?</h3>` : '<h3>Opgeslagen uitleg van de startkaart</h3>'}
    <p>${answer(c.formula.extra)}</p><p class="goal">${revised
      ? 'Beoordeel of de leerling het groeperen verbindt met precies één gedeeld symbool. Twee groepskaarten delen al hun groepssymbool; een extra gedeeld symbool schendt de spelregel. Het verband geeft bij S = 4 maximaal 13 kaarten. Het volledige bewijs van de bovengrens is verdieping.'
      : 'Deze eerdere versie vroeg naar de losgehouden startkaart: 3 × 2 + 1 = 7. Eerdere antwoorden blijven onder die oorspronkelijke vraag bewaard.'}</p>
    <h3>Gebruikte steun</h3>${c.hints.map(e => '<p>' + h(e.id) + ' · ' + date(e.at) + '</p>').join('') || '<p>Geen hints geopend.</p>'}</section>`;
  if (tab === 2) return head + `<section class="box"><h2>Eén gecontroleerde AI-proef</h2><h3>Voorspelling</h3><p>${answer(c.prediction)}</p>
    <div class="table-scroll"><table><thead><tr><th>Agent</th><th>Snelheidsbonus</th><th>Potjes gewonnen</th><th>Zoekstappen</th></tr></thead><tbody>${s.runs.map((r, i) => `<tr><th>${i ? 'B' : 'A'}</th><td>${h(r.params.rules.find(x => x.id === 'quick')?.points)}</td><td>${pct(r.evaluation.rate)}</td><td>${nfmt(r.evaluation.avgSteps)}</td></tr>`).join('')}</tbody></table></div>
    <h3>Conclusie</h3><p>${answer(c.conclusion)}</p><p class="goal">Beoordeel of de conclusie een eigen meetwaarde gebruikt en onderscheid maakt tussen een meting en een algemene claim. De agent leert voorkeuren voor vaste zoekstrategieën.</p>
    <p>Beide agents: 1.500 trainingspotjes, 4 symbolen, 13 kaarten, dezelfde seeds; 350 afzonderlijke testpotjes. Alleen de snelheidsbonus verschilt.</p></section>`;
  return head + `<h2>Eigen uitleg per leerling</h2>${s.names.map((name, i) => {
    const e = c.exit[i] || {};
    return `<section class="box"><h3>${h(name)}</h3><p><strong>${revised ? 'Kaartstructuur en tellen' : 'Startkaart (eerdere vraag)'}:</strong> ${answer(e.math)}</p><p><strong>${revised ? 'Leren en de AI-proef' : 'Wat leert de agent?'}:</strong> ${answer(e.ai)}</p><p><strong>Wat was nog onduidelijk?</strong> ${answer(e.feedback)}</p></section>`;
  }).join('')}<p class="goal">Vraag bij een vaag antwoord door: “Welke kaarten horen bij elkaar?” of “Welke meting zie je?” Gebruik het tabblad Beoordeling om feedback vast te leggen.</p>`;
}
