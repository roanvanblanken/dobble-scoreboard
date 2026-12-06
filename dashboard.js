import {
  backup,
  emptyData,
  escapeHtml as h,
  idOK,
  list,
  names,
  normalizeGrade,
  obj,
  parseImport,
  resultsCsv,
  saveFile,
  validateSession,
} from "./data.js";
import { detail } from "./detail.js";
import { answerCell } from "./answers.js";
import { watchChanges } from "./live.js";
import {
  leaderboard,
  management,
  overview,
  overviewTable,
  answersOverview,
  answerRows,
} from "./overview.js";

const $ = (id) => document.getElementById(id);
const newFilters = () => ({
  search: "",
  status: "",
  round: "",
  col: 12,
  desc: true,
});
const filters = newFilters();
const pages = ["Groepjes", "Antwoorden", "Agentvergelijking", "Beheer"];
let offline = false;
let answerSheet = "ordering";
let pupilId = "",
  stopLive = () => {},
  livePending = false;
let localData = emptyData(),
  data = localData,
  token = "",
  page = 0,
  selected = "",
  tab = 0,
  pair = [],
  cohort = "",
  leaderRound = "";
let lastRead = "",
  loading = false,
  busy = false,
  epoch = 0;
const drafts = new Map();
let lifecycleRequest = null;
const local = () => !token;
const group = () => data.sessions.find((s) => s.id === selected);
const grade = () =>
  drafts.get(selected) || normalizeGrade(data.grades[selected]);
const notice = (msg) => {
  $("notice").textContent = msg;
};
function render(focus = false) {
  const signedOut = local() && !offline;
  $("login-screen").hidden = !signedOut;
  $("content").hidden = signedOut;
  if (signedOut) return;
  $("main-nav").innerHTML = pages
    .map(
      (title, i) =>
        `<button data-page="${i}" ${i === page ? 'aria-current="page"' : ""}>${title}</button>`,
    )
    .join("");
  const s = group();
  $("view").innerHTML = s
    ? detail(s, grade(), tab, pair, data.models, local(), pupilId)
    : page === 0
      ? overview(data, filters, local())
      : page === 1
        ? answersOverview(data, filters, answerSheet)
        : page === 2
          ? leaderboard(data, cohort, leaderRound)
          : management(data, local());
  $("source").textContent = local()
    ? "Lokale bestanden op dit apparaat"
    : "Verbonden met schoolopslag · " + lastRead;
  $("connection").textContent = local() ? "Inloggen als docent" : "Uitloggen";
  $("connection").dataset.action = local() ? "login" : "logout";
  if (s && page === 1)
    $("view").querySelector('[data-action="back"]').textContent =
      "Terug naar antwoorden";
  if (focus) $("view").querySelector("h1")?.focus();
}
function openDialog(title, body) {
  const dialog = $("dialog");
  $("dialog-content").innerHTML =
    `<h2 id="dialog-title">${h(title)}</h2>${body}`;
  if (!dialog.open) dialog.showModal();
}
function baseUrl() {
  const url = new URL(String(globalThis.DOBBLE_PROXY || ""));
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  )
    throw Error("De docentproxy vereist HTTPS.");
  if (url.username || url.password || url.search || url.hash)
    throw Error("Controleer het publieke proxyadres in config.js.");
  return url.href.replace(/\/$/, "");
}
async function api(path, method = "GET", body, auth = token) {
  let response;
  try {
    response = await fetch(baseUrl() + path, {
      method,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + auth,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(18000),
    });
  } catch {
    throw Error(
      "De schoolopslag is onbereikbaar. Controleer de verbinding en het proxyadres.",
    );
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw Error("Toegang geweigerd. Controleer je docenttoegang.");
    if (response.status === 429)
      throw Error(
        "De opslag is even druk. Probeer het over een minuut opnieuw.",
      );
    if (response.status === 409)
      throw Error(
        "De gegevens zijn intussen gewijzigd. Ververs de sessielijst.",
      );
    throw Error(
      "Opslaan of ophalen is mislukt (HTTP " + response.status + ").",
    );
  }
  return method === "GET" ? response.json() : null;
}
function serverData(value) {
  if (!Array.isArray(value?.sessions))
    throw Error("Onbekende gegevens ontvangen van de docentproxy.");
  const sessions = value.sessions.map(validateSession);
  return {
    sessions,
    rounds: list(value.rounds).filter(
      (r) => idOK(r?.id) && typeof r.name === "string",
    ),
    grades: Object.fromEntries(
      sessions
        .filter((s) => value.grades?.[s.id])
        .map((s) => [s.id, normalizeGrade(value.grades[s.id])]),
    ),
    models: obj(value.models),
  };
}
function stamp() {
  return (
    "bijgewerkt om " +
    new Date().toLocaleTimeString("nl-NL", {
      hour: "2-digit",
      minute: "2-digit",
    })
  );
}
function renderIncoming() {
  if (selected && !group()) {
    drafts.delete(selected);
    selected = "";
    pupilId = "";
    render(true);
    return;
  }
  if (selected) {
    const s = group();
    if (!s) return;
    const temporary = document.createElement("div");
    temporary.innerHTML = detail(
      s,
      grade(),
      tab,
      pair,
      data.models,
      local(),
      pupilId,
    );
    for (const attribute of [
      "data-live-answer",
      "data-live-check",
      "data-live-stats",
      "data-live-extra",
      "data-team-live",
      "data-lifecycle-live",
    ]) {
      for (const target of $("view").querySelectorAll("[" + attribute + "]")) {
        const source = [
          ...temporary.querySelectorAll("[" + attribute + "]"),
        ].find(
          (node) =>
            node.getAttribute(attribute) === target.getAttribute(attribute),
        );
        if (source) target.innerHTML = source.innerHTML;
      }
    }
    for (const attribute of ["data-research-live", "data-analytics-live"]) {
      const target = $("view").querySelector("[" + attribute + "]"),
        source = temporary.querySelector("[" + attribute + "]");
      if (target && source && !target.contains(document.activeElement)) {
        const opened = [...target.querySelectorAll("details")].map(
          (d) => d.open,
        );
        target.innerHTML = source.innerHTML;
        target
          .querySelectorAll("details")
          .forEach((d, i) => (d.open = opened[i] ?? d.open));
      }
    }
    const picker = $("pupil-work"),
      fresh = temporary.querySelector("#pupil-work");
    if (picker && fresh && picker !== document.activeElement)
      picker.innerHTML = fresh.innerHTML;
    const progress = $("view").querySelector(".group-progress"),
      freshProgress = temporary.querySelector(".group-progress");
    if (progress && freshProgress) progress.innerHTML = freshProgress.innerHTML;
  } else if ($("rows")) {
    const container = $("rows").querySelector(
      ".answer-grid-scroll,.group-list",
    );
    const scroll = container
      ? { left: container.scrollLeft, top: container.scrollTop }
      : null;
    const focused = document.activeElement?.closest(".answer-cell");
    const focus = focused
      ? {
          session: focused.dataset.answerSession,
          member: focused.dataset.answerMember,
          key: focused.dataset.answerKey,
        }
      : null;
    $("rows").innerHTML =
      page === 1
        ? answerRows(data, filters, answerSheet)
        : overviewTable(data, filters, local());
    const replacement = $("rows").querySelector(
      ".answer-grid-scroll,.group-list",
    );
    if (replacement && scroll) {
      replacement.scrollLeft = scroll.left;
      replacement.scrollTop = scroll.top;
    }
    if (focus)
      [...$("rows").querySelectorAll(".answer-cell")]
        .find(
          (cell) =>
            cell.dataset.answerSession === focus.session &&
            cell.dataset.answerMember === focus.member &&
            cell.dataset.answerKey === focus.key,
        )
        ?.focus({ preventScroll: true });
    if (page === 0) {
      const temporary = document.createElement("div");
      temporary.innerHTML = overview(data, filters, local());
      const metrics = $("view").querySelector(".metrics");
      if (metrics)
        metrics.innerHTML = temporary.querySelector(".metrics").innerHTML;
    }
  } else if (!drafts.size && !$("dialog").open) render();
  const modal = $("dialog").querySelector("[data-dialog-session]");
  if (modal) {
    const parent = data.sessions.find(
      (session) => session.id === modal.dataset.dialogSession,
    );
    const session =
      parent?.team?.members.find(
        (member) => member.id === modal.dataset.dialogMember,
      )?.session || parent;
    if (session)
      modal.textContent =
        answerCell(session, modal.dataset.dialogKey)?.answer ||
        "Nog geen antwoord.";
  }
  $("source").textContent = "Verbonden met schoolopslag · " + lastRead;
}
async function refresh(manual = false, live = false) {
  const editing = document.activeElement?.matches("input, select, textarea");
  if (
    local() ||
    loading ||
    busy ||
    (!manual && document.hidden) ||
    (!manual &&
      !live &&
      (document.hidden ||
        $("dialog").open ||
        drafts.size ||
        selected ||
        editing))
  ) {
    if (live && !local()) livePending = true;
    return;
  }
  loading = true;
  const expected = epoch,
    expectedToken = token;
  try {
    const incoming = serverData(await api("/teacher/sessions"));
    if (expected !== epoch || expectedToken !== token) return;
    data = incoming;
    lastRead = stamp();
    if (live) renderIncoming();
    else render();
    if (manual) notice("De sessielijst is bijgewerkt.");
  } catch (e) {
    if (expected === epoch)
      notice(e.message + " De laatst opgehaalde sessies blijven beschikbaar.");
  } finally {
    loading = false;
  }
}
function exportData(type, sessions) {
  const subset = sessions || data.sessions;
  const name =
    subset.length === 1 ? "dobble-" + subset[0].id : "dobble-scoreboard";
  if (type === "csv")
    saveFile(resultsCsv(data, subset), name + ".csv", "text/csv;charset=utf-8");
  else saveFile(JSON.stringify(backup(data, subset), null, 2), name + ".json");
}
async function putGrade(id, next) {
  next.updatedAt = new Date().toISOString();
  if (!local())
    await api(
      "/teacher/sessions/" + encodeURIComponent(id) + "/grade",
      "PUT",
      next,
    );
  epoch++;
  data.grades[id] = next;
  drafts.delete(id);
  if (local()) exportData("json", [data.sessions.find((s) => s.id === id)]);
}
function guardedLeave() {
  if (!drafts.size) return true;
  return confirm(
    "Er zijn nog niet bewaarde beoordelingen. Wil je deze wijzigingen achterlaten?",
  );
}
async function applyLifecycle(request) {
  busy = true;
  epoch++;
  try {
    await api("/teacher/lifecycle", "POST", request);
    data = serverData(await api("/teacher/sessions"));
    lastRead = stamp();
    if (request.action === "delete") {
      for (const id of drafts.keys())
        if (!data.sessions.some((s) => s.id === id)) drafts.delete(id);
      if (selected && !data.sessions.some((s) => s.id === selected)) {
        selected = "";
        pupilId = "";
      }
    }
    $("dialog").close();
    render();
  } finally {
    busy = false;
  }
  notice(
    request.action === "delete"
      ? "Groepjes en bijbehorende gegevens verwijderd. De leerlingen beginnen opnieuw."
      : request.action === "close"
        ? "Afgesloten. Antwoorden en de werkelijk behaalde voortgang blijven bewaard."
        : request.scope === "round"
          ? "De ronde staat weer open voor nieuwe starts. Heropen de gewenste groepjes om bestaand werk te hervatten."
          : "Heropend. De opgeslagen voortgang is behouden.",
  );
}
async function action(key, button) {
  const s = group();
  if (
    key === "request-close" ||
    key === "request-reopen" ||
    key === "request-reset"
  ) {
    if (local()) return;
    const target = data.sessions.find(
        (x) => x.id === button.dataset.lifecycleTarget,
      ),
      scope = target
        ? target.team
          ? "group"
          : "session"
        : button.dataset.lifecycleScope || "all",
      workshopId = button.dataset.lifecycleRound;
    if (button.hasAttribute("data-lifecycle-target") && !target) {
      notice("Dit groepje bestaat niet meer. Het overzicht wordt vernieuwd.");
      await refresh(true);
      return;
    }
    const request = {
      action:
        key === "request-reset"
          ? "delete"
          : key === "request-close"
            ? "close"
            : "reopen",
      scope,
      actionId: crypto.randomUUID(),
      ...(target?.team
        ? { groupId: target.team.id }
        : target
          ? { sessionId: target.id }
          : { workshopId }),
    };
    if (request.action === "reopen") {
      await applyLifecycle({ ...request, reason: "Heropend door de docent" });
      return;
    }
    const affected = target
        ? [target]
        : data.sessions.filter(
            (x) => scope === "all" || x.workshopId === workshopId,
          ),
      title = target
        ? names(target)
        : scope === "all"
          ? "Alle workshops"
          : "De volledige ronde " + workshopId;
    lifecycleRequest = request;
    if (request.action === "delete") {
      openDialog(
        title + " verwijderen en resetten",
        "<p>Dit verwijdert de betrokken groepjes en leerlingpogingen, inclusief antwoorden, hints, trainingen, spelresultaten en beoordelingen. De gekoppelde leerlingen gaan automatisch naar een lege nieuwe poging zodra er verbinding is.</p><p><strong>" +
          affected.length +
          ' groepje(s) / losse poging(en)</strong></p><ul class="lifecycle-preview">' +
          affected.map((x) => "<li>" + h(names(x)) + "</li>").join("") +
          '</ul><p>Dit kan niet ongedaan worden gemaakt. Download eventueel eerst een JSON-back-up.</p><div class="actions"><button data-action="all-json">JSON-back-up downloaden</button></div><label>Typ VERWIJDER om te bevestigen<input id="reset-confirm" autocomplete="off" spellcheck="false"></label><p id="lifecycle-error" role="alert"></p><div class="actions"><button data-action="close" autofocus>Annuleren</button><button class="danger" data-action="confirm-lifecycle">Definitief verwijderen en resetten</button></div>',
      );
      return;
    }
    openDialog(
      title + " afsluiten",
      "<p>Leerlingen kunnen hierna geen wijzigingen meer opslaan. Hun antwoorden, trainingen, beoordelingen en huidige voortgang blijven beschikbaar.</p>" +
        (scope === "all" || scope === "round"
          ? "<p>Ook nieuwe starts in " +
            (scope === "all" ? "de bestaande rondes" : "deze ronde") +
            " worden geblokkeerd totdat je de ronde heropent.</p>"
          : "") +
        "<p><strong>" +
        affected.length +
        ' groepje(s) / losse poging(en)</strong></p><ul class="lifecycle-preview">' +
        affected
          .map(
            (x) =>
              "<li>" +
              h(names(x)) +
              " · " +
              Math.round(x.progress || 0) +
              "% · " +
              h(x.stage) +
              "</li>",
          )
          .join("") +
        '</ul><label>Reden (optioneel)<textarea id="lifecycle-reason" maxlength="1000"></textarea></label><p id="lifecycle-error" role="alert"></p><div class="actions"><button data-action="close" autofocus>Terug</button><button class="primary" data-action="confirm-lifecycle">Afsluiten en werk bewaren</button></div>',
    );
    return;
  }
  if (key === "confirm-lifecycle" && lifecycleRequest && $("dialog").open) {
    if (
      lifecycleRequest.action === "delete" &&
      $("reset-confirm")?.value.trim() !== "VERWIJDER"
    ) {
      $("lifecycle-error").textContent =
        "Typ VERWIJDER om deze groepjes definitief te verwijderen.";
      return;
    }
    try {
      await applyLifecycle({
        ...lifecycleRequest,
        ...(lifecycleRequest.action === "delete"
          ? { confirm: "VERWIJDER" }
          : {}),
        reason:
          $("lifecycle-reason")?.value.trim() || "Afgesloten door de docent",
      });
    } catch (e) {
      if ($("lifecycle-error")) $("lifecycle-error").textContent = e.message;
      else throw e;
    }
    return;
  }
  if (key === "offline") {
    offline = true;
    render();
    $("files").click();
    return;
  }
  if (key === "close") {
    $("dialog").close();
    return;
  }
  if (key === "import") {
    $("files").click();
    return;
  }
  if (key === "clear") {
    Object.assign(filters, newFilters());
    render();
    return;
  }
  if (key === "back") {
    selected = "";
    render(true);
    return;
  }
  if (key === "refresh") {
    await refresh(true);
    return;
  }
  if (key === "show-archive") {
    selected = "";
    page = 0;
    Object.assign(filters, newFilters(), { status: "archive" });
    render(true);
    return;
  }
  if (["all-json", "all-csv", "group-json", "group-csv"].includes(key)) {
    exportData(
      key.endsWith("json") ? "json" : "csv",
      key.startsWith("group") ? [s] : undefined,
    );
    return;
  }
  if (key === "login") {
    if (!globalThis.DOBBLE_PROXY) {
      openDialog(
        "Schoolopslag aansluiten",
        '<p>Vul het openbare adres van je docentproxy in het bestand <code>config.js</code> van dit scoreboard in. Tot die tijd kun je workshopbestanden importeren en lokaal nakijken.</p><div class="actions"><button class="primary" data-action="close">Sluiten</button></div>',
      );
      return;
    }
    if (!guardedLeave()) return;
    offline = false;
    render();
    $("username").focus();
    return;
  }
  if (key === "logout") {
    if (!guardedLeave()) return;
    try {
      await api("/teacher/logout", "POST", {});
    } catch {}
    stopLive();
    epoch++;
    token = "";
    offline = false;
    data = localData;
    selected = "";
    page = 0;
    drafts.clear();
    Object.assign(filters, newFilters());
    render(true);
    notice("Je bent uitgelogd.");
    return;
  }
  if (key === "new-round") {
    openDialog(
      "Workshopronde aanmaken",
      '<form id="round-form"><label>Naam van de ronde<input name="roundName" maxlength="80" required autofocus placeholder="Bijvoorbeeld 6 vwo november"></label><label>Ronde-ID voor de leerlinglink<input name="roundId" maxlength="48" pattern="[a-z0-9][a-z0-9\\-]*" required placeholder="6vwo-november"></label><p class="small" id="form-status" role="status"></p><div class="actions"><button class="primary">Ronde aanmaken</button><button type="button" data-action="close">Annuleren</button></div></form>',
    );
    return;
  }
  if (!s) return;
  if (key.startsWith("research-") && !local() && s.team?.flow) {
    const reason = $("group-action-reason").value.trim();
    if (!reason) {
      notice("Vul de reden voor deze docentactie in.");
      return;
    }
    busy = true;
    try {
      await api("/teacher/groups/" + s.team.id + "/actions", "POST", {
        action: key.slice(9),
        actionId: crypto.randomUUID(),
        groupRevision: s.team.revision,
        studentId: $("group-action-pupil").value,
        taskId: $("group-action-task").value,
        reason,
      });
    } finally {
      busy = false;
    }
    await refresh(true);
    notice("De docentactie is opgeslagen in de groepsgeschiedenis.");
    return;
  }
  if (key === "delete" && !local() && s.isTest === true) {
    openDialog(
      "Testinzending verwijderen",
      `<p>Wil je de testinzending van <strong>${h(names(s))}</strong> inclusief de beoordeling definitief verwijderen?</p><div class="actions"><button data-action="close" autofocus>Behouden</button><button class="danger" data-action="confirm-delete">Definitief verwijderen</button></div>`,
    );
    return;
  }
  busy = true;
  try {
    if (
      key === "confirm-delete" &&
      !local() &&
      s.isTest === true &&
      $("dialog").open
    ) {
      await api("/teacher/sessions/" + encodeURIComponent(s.id), "DELETE", {
        confirm: s.id,
      });
      epoch++;
      data.sessions = data.sessions.filter((item) => item.id !== s.id);
      delete data.grades[s.id];
      drafts.delete(s.id);
      selected = "";
      $("dialog").close();
      render(true);
      notice("De testinzending is verwijderd.");
    }
    if (key === "save-grade" || key === "archive") {
      const next = structuredClone(grade());
      if (key === "archive") next.archived = !next.archived;
      const fields = [...$("view").querySelectorAll("[data-grade]")];
      fields.forEach((field) => (field.disabled = true));
      try {
        await putGrade(s.id, next);
      } finally {
        fields.forEach((field) => (field.disabled = false));
      }
      render();
      notice(
        local()
          ? "De beoordeling is bewaard in de gedownloade groepsbackup."
          : "De beoordeling is opgeslagen in de schoolopslag.",
      );
    }
  } finally {
    busy = false;
  }
}
document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled || busy) return;
  try {
    if (button.dataset.sheet) {
      answerSheet = button.dataset.sheet;
      render();
      $("view")
        .querySelector('[data-sheet="' + answerSheet + '"]')
        .focus({ preventScroll: true });
    } else if (button.dataset.answerSession) {
      const parent = data.sessions.find(
        (s) => s.id === button.dataset.answerSession,
      );
      const member = parent?.team?.members.find(
        (item) => item.id === button.dataset.answerMember,
      );
      const session = member?.session || parent;
      if (!session) return;
      const cell = answerCell(session, button.dataset.answerKey);
      if (!cell) return;
      const model = cell.modelKey && data.models[cell.modelKey];
      openDialog(
        names(session),
        "<h3>" +
          h(cell.question) +
          '</h3><p class="wrap cell-full-answer">' +
          h(cell.answer || "Nog geen antwoord.") +
          "</p>" +
          (model
            ? '<div class="model-answer"><h4>Modelantwoord</h4><p class="wrap">' +
              h(model) +
              "</p></div>"
            : "") +
          '<div class="actions"><button type="button" data-review-group="' +
          h(parent.id) +
          '" data-review-member="' +
          h(member?.id || "") +
          '" data-review-tab="' +
          cell.tab +
          '">Groepje nakijken</button><button type="button" class="primary" data-action="close">Sluiten</button></div>',
      );
      Object.assign($("dialog").querySelector(".cell-full-answer").dataset, {
        dialogSession: parent.id,
        dialogMember: member?.id || "",
        dialogKey: button.dataset.answerKey,
      });
    } else if (button.dataset.reviewGroup) {
      selected = button.dataset.reviewGroup;
      pupilId = button.dataset.reviewMember || "";
      tab = Number(button.dataset.reviewTab);
      pair = [];
      $("dialog").close();
      render(true);
    } else if (button.dataset.page !== undefined) {
      selected = "";
      page = Number(button.dataset.page);
      notice("");
      render(true);
    } else if (button.dataset.tab !== undefined) {
      tab = Number(button.dataset.tab);
      render();
      $("view")
        .querySelector('[data-tab="' + tab + '"]')
        .focus();
    } else if (button.dataset.sort !== undefined) {
      const i = Number(button.dataset.sort);
      filters.desc = filters.col === i ? !filters.desc : false;
      filters.col = i;
      render();
      $("view")
        .querySelector('[data-sort="' + i + '"]')
        ?.focus();
    } else if (button.dataset.group) {
      selected = button.dataset.group;
      pupilId = "";
      if (page !== 1) page = 0;
      tab = 0;
      pair = [];
      notice("");
      render(true);
    } else if (button.dataset.action)
      await action(button.dataset.action, button);
  } catch (e) {
    notice(e.message);
    if ($("dialog").open && button.dataset.action === "confirm-delete")
      $("dialog").close();
  }
});
document.addEventListener("input", (e) => {
  const field = e.target;
  if (field.id === "search") {
    filters.search = field.value;
    $("rows").innerHTML =
      page === 1
        ? answerRows(data, filters, answerSheet)
        : overviewTable(data, filters, local());
    return;
  }
  if (
    field.form?.id === "round-form" &&
    field.name === "roundName" &&
    !field.form.elements.roundId.dataset.manual
  ) {
    field.form.elements.roundId.value = field.value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
  }
  if (field.form?.id === "round-form" && field.name === "roundId")
    field.dataset.manual = "yes";
  if (!field.dataset.grade || !group()) return;
  const g = grade(),
    section = field.dataset.grade;
  if (section === "feedback") g.feedback = field.value;
  else if (section === "complete") g.complete = field.checked;
  else g[section][field.dataset.key] = field.value;
  drafts.set(selected, g);
  notice("De beoordeling bevat onopgeslagen wijzigingen.");
});
document.addEventListener("keydown", (event) => {
  const cell = event.target.closest(".answer-cell");
  if (
    !cell ||
    !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
  )
    return;
  const rows = [...cell.closest("tbody").rows];
  const row = rows.indexOf(cell.closest("tr"));
  const column = [...rows[row].querySelectorAll(".answer-cell")].indexOf(cell);
  const nextRow = Math.max(
    0,
    Math.min(
      rows.length - 1,
      row + (event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0),
    ),
  );
  const cells = [...rows[nextRow].querySelectorAll(".answer-cell")];
  const nextColumn = Math.max(
    0,
    Math.min(
      cells.length - 1,
      column +
        (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0),
    ),
  );
  event.preventDefault();
  cells[nextColumn].focus({ preventScroll: true });
  cells[nextColumn].scrollIntoView({ block: "nearest", inline: "nearest" });
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "pupil-work") {
    pupilId = el.value;
    render();
    $("pupil-work").focus({ preventScroll: true });
    return;
  }
  if (el.id === "group-sort") {
    filters.col = Number(el.value);
    render();
    $("group-sort").focus();
  }
  if (el.id === "status" || el.id === "round") {
    filters[el.id] = el.value;
    render();
    $(el.id)?.focus();
  }
  if (el.id === "leader-round") {
    leaderRound = el.value;
    cohort = "";
    render();
    $("leader-round").focus();
  }
  if (el.id === "cohort") {
    cohort = el.value;
    render();
    $("cohort").focus();
  }
  if (el.dataset.run !== undefined) {
    pair[Number(el.dataset.run)] = el.value;
    render();
    $("view")
      .querySelector('[data-run="' + el.dataset.run + '"]')
      .focus();
  }
});
document.addEventListener("submit", async (e) => {
  if (!["login-form", "round-form"].includes(e.target.id)) return;
  e.preventDefault();
  if (busy) return;
  busy = true;
  const form = e.target,
    values = new FormData(form),
    submit = form.querySelector("[type=submit],button.primary");
  submit.disabled = true;
  try {
    if (form.id === "login-form") {
      const response = await fetch(baseUrl() + "/teacher/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        redirect: "error",
        body: JSON.stringify({
          username: String(values.get("username")).trim(),
          password: String(values.get("password")),
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Te veel pogingen. Probeer het over een minuut opnieuw."
            : response.status === 401
              ? "Gebruikersnaam of wachtwoord klopt niet."
              : "Inloggen is mislukt. Probeer het opnieuw.",
        );
      const { accessToken: candidate } = await response.json();
      if (typeof candidate !== "string" || !candidate)
        throw Error("De server kon geen inlogsessie openen.");
      const incoming = serverData(
        await api("/teacher/sessions", "GET", undefined, candidate),
      );
      epoch++;
      token = candidate;
      stopLive();
      stopLive = watchChanges(baseUrl(), candidate, () => refresh(false, true));
      offline = false;
      form.reset();
      data = incoming;
      selected = "";
      page = 0;
      drafts.clear();
      Object.assign(filters, newFilters());
      lastRead = stamp();
      notice("");
    } else {
      const round = {
        id: String(values.get("roundId")).trim(),
        name: String(values.get("roundName")).trim(),
      };
      if (!idOK(round.id) || !round.name)
        throw Error("Vul een naam en een geldige ronde-ID in.");
      if (
        data.rounds.some((r) => r.id === round.id) ||
        data.sessions.some((s) => s.workshopId === round.id)
      )
        throw Error("Kies een andere ronde-ID. Deze is al in gebruik.");
      if (!local()) await api("/teacher/rounds", "POST", round);
      epoch++;
      data.rounds.push(round);
      if (local()) exportData("json");
      notice(
        "Workshopronde " +
          round.name +
          " is aangemaakt." +
          (local() ? " De lokale backup is gedownload." : ""),
      );
    }
    $("dialog").close();
    render(true);
  } catch (err) {
    if ($("form-status")) $("form-status").textContent = err.message;
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
$("dialog").addEventListener("close", () => {
  $("dialog-content").replaceChildren();
});
$("files").addEventListener("change", async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!local() || !files.length) return;
  const initial = epoch;
  try {
    const imports = [];
    for (const file of files) {
      if (file.size > 120 * 1024 * 1024)
        throw Error("Dit bestand is te groot om als workshopbackup te openen.");
      imports.push(parseImport(JSON.parse(await file.text())));
    }
    if (!local() || initial !== epoch) return;
    const map = new Map(data.sessions.map((s) => [s.id, s]));
    const roundMap = new Map(data.rounds.map((r) => [r.id, r]));
    for (const item of imports) {
      for (const s of item.sessions) {
        const prior = map.get(s.id);
        if (
          !prior ||
          String(s.updatedAt || "") >= String(prior.updatedAt || "")
        )
          map.set(s.id, s);
      }
      for (const [id, grade] of Object.entries(item.grades)) {
        const prior = data.grades[id];
        if (
          !prior ||
          String(grade.updatedAt || "") >= String(prior.updatedAt || "")
        )
          data.grades[id] = grade;
      }
      item.rounds.forEach((r) => roundMap.set(r.id, r));
    }
    data.sessions = [...map.values()];
    data.rounds = [...roundMap.values()];
    selected = "";
    page = 0;
    Object.assign(filters, newFilters());
    render(true);
    notice("Import voltooid. " + map.size + " groepje(s) beschikbaar.");
  } catch (e) {
    notice(
      e instanceof SyntaxError
        ? "Het bestand bevat geen geldige JSON."
        : e.message,
    );
  }
});
window.addEventListener("beforeunload", (e) => {
  if (drafts.size) {
    e.preventDefault();
    e.returnValue = "";
  }
});
setInterval(() => {
  if (livePending && !busy && !loading) {
    livePending = false;
    refresh(false, true);
  }
}, 500);
setInterval(() => refresh(false, true), 10000);
render();
