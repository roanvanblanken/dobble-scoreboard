/* Gedeeld contract voor leerling, dashboard en proxy. Kopieën moeten bytegelijk blijven. */
(function (root) {
  "use strict";
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const baseRules = [
    { id: "win", label: "Ronde gewonnen", points: 3, enabled: true },
    { id: "lose", label: "Ronde verloren", points: -3, enabled: true },
    {
      id: "quick",
      label: "Match binnen 2 zoekstappen",
      points: 2,
      enabled: true,
    },
  ];
  const base = {
    k: 6,
    cards: 13,
    overlap: 1,
    games: 1500,
    epsilon: 0.2,
    alpha: 0.12,
    seed: 42,
    evaluationSeed: 981733,
    evaluationN: 350,
    curveSeed: 137901,
    curveN: 90,
    rules: baseRules,
  };
  const titles = {
    1: "Het aantal positieve beloningen",
    2: "De hoogte van een beloning",
    3: "Het aantal symbolen per kaart",
  };
  const questions = {
    1: "Wat verandert er als je één positieve beloningsvoorwaarde toevoegt of weglaat?",
    2: "Wat verandert er als je één beloning minder of meer punten geeft?",
    3: "Wat verandert er als er meer symbolen op een kaart staan?",
  };
  const variants = {
    reference: "Referentie",
    remove: "Eén positieve voorwaarde minder",
    add: "Eén positieve voorwaarde extra",
    lower: "Lagere puntenwaarde",
    higher: "Hogere puntenwaarde",
    four: "4 symbolen",
    six: "6 symbolen",
    eight: "8 symbolen",
    repeat: "Herhaling van de referentie",
  };
  const names = {
    win: "Ronde gewonnen",
    lose: "Ronde verloren",
    quick: "Match binnen 2 zoekstappen",
    slow: "Minstens 6 afbeeldingen bekeken",
    streak: "3 rondes achter elkaar gewonnen",
    big: "Gewonnen met minstens 3 grote afbeeldingen",
    game: "Hele potje gewonnen",
  };
  function experiments(flow = {}) {
    if (
      Array.isArray(flow.plan) &&
      flow.plan.length &&
      flow.plan.every((e) => [1, 2, 3].includes(e))
    )
      return [...flow.plan];
    return flow.experiment === 1 &&
      String(flow.phase || "").startsWith("experiment-")
      ? [1, 3]
      : [2, 3];
  }
  function tasks(members, plan = [1, 2, 3]) {
    const out = [];
    for (let e = 1; e <= 3; e++) {
      if (!plan.includes(e)) continue;
      const vs =
        e === 1
          ? ["reference", "remove", "add"]
          : e === 2
            ? ["reference", "lower", "higher"]
            : ["four", "six", "eight"];
      vs.forEach((variant, i) =>
        out.push({
          id: `e${e}-${variant}`,
          experiment: e,
          variant,
          ownerId: members[i % members.length].sessionId,
          required: true,
        }),
      );
      if (members.length === 4)
        out.push({
          id: `e${e}-repeat`,
          experiment: e,
          variant: "repeat",
          ownerId: members[3].sessionId,
          required: true,
        });
    }
    return out;
  }
  const canonical = (rules) =>
    JSON.stringify(
      (rules || [])
        .filter((r) => r.enabled !== false)
        .map((r) => ({ id: r.id, points: r.points }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    );
  function configuration(task, choice = {}, condition = "quick") {
    const cfg = clone(base);
    cfg.experiment = task.experiment;
    cfg.variant = task.variant;
    if (task.experiment === 1 && task.variant === "remove") {
      const id = choice.condition || "quick";
      if (!["win", "quick"].includes(id))
        throw Error("Laat precies één positieve referentievoorwaarde weg.");
      cfg.rules = cfg.rules.filter((r) => r.id !== id);
      cfg.choice = { condition: id };
    }
    if (task.experiment === 1 && task.variant === "add") {
      const id = choice.condition || "streak";
      if (!["streak", "big", "game"].includes(id))
        throw Error("Kies een nog niet gebruikte positieve voorwaarde.");
      cfg.rules.push({ id, label: names[id], points: 2, enabled: true });
      cfg.choice = { condition: id };
    }
    if (task.experiment === 2) {
      if (!["win", "quick"].includes(condition))
        throw Error("Kies een positieve referentiebeloning.");
      const r = cfg.rules.find((r) => r.id === condition);
      if (task.variant === "lower") {
        const p = Number(choice.points ?? r.points / 2);
        if (!Number.isFinite(p) || p <= 0 || p >= r.points)
          throw Error("Kies minder positieve punten dan de referentie.");
        r.points = p;
      }
      if (task.variant === "higher") {
        const p = Number(choice.points ?? r.points * 2);
        if (!Number.isFinite(p) || p <= r.points || p > 1000000)
          throw Error("Kies meer positieve punten dan de referentie.");
        r.points = p;
      }
      cfg.choice = { condition, points: r.points };
    }
    if (task.experiment === 3)
      cfg.k = { four: 4, six: 6, eight: 8, repeat: 6 }[task.variant];
    return cfg;
  }
  function validateParameters(task, p, condition = "quick") {
    if (
      !p.rules?.every(
        (r) => r && Object.hasOwn(names, r.id) && Number.isFinite(r.points),
      ) ||
      new Set(p.rules.filter((r) => r.enabled !== false).map((r) => r.id))
        .size !== p.rules.filter((r) => r.enabled !== false).length
    )
      throw Error("Gebruik elke beloningsvoorwaarde hoogstens één keer.");
    let choice = {};
    if (task.experiment === 1 && task.variant === "remove") {
      const missing = baseRules.filter(
        (b) => !p.rules.some((r) => r.id === b.id && r.enabled !== false),
      );
      if (missing.length !== 1)
        throw Error("Laat precies één positieve voorwaarde weg.");
      choice.condition = missing[0].id;
    }
    if (task.experiment === 1 && task.variant === "add") {
      const extra = p.rules.filter(
        (r) => r.enabled !== false && !baseRules.some((b) => b.id === r.id),
      );
      if (extra.length !== 1)
        throw Error("Voeg precies één positieve voorwaarde toe.");
      choice.condition = extra[0].id;
    }
    if (task.experiment === 2)
      choice.points = p.rules.find(
        (r) => r.id === condition && r.enabled !== false,
      )?.points;
    const cfg = configuration(task, choice, condition);
    for (const key of [
      "k",
      "cards",
      "overlap",
      "games",
      "epsilon",
      "alpha",
      "seed",
    ])
      if (p[key] !== cfg[key])
        throw Error("Houd " + key + " gelijk aan de afgesproken instellingen.");
    if (canonical(p.rules) !== canonical(cfg.rules))
      throw Error("Verander alleen de beloning die bij jouw variant hoort.");
    return cfg;
  }
  function validateRun(task, run, condition = "quick") {
    if (
      !run?.params ||
      !run.q ||
      run.modelVersion !== 2 ||
      !Array.isArray(run.series) ||
      !run.series.length
    )
      throw Error("Kies een geldige afgeronde training met opgeslagen model.");
    const p = run.params,
      cfg = validateParameters(task, p, condition);
    if (
      run.evaluationSeed !== base.evaluationSeed ||
      run.evaluation?.n !== base.evaluationN ||
      run.baseline?.n !== base.evaluationN
    )
      throw Error("Gebruik dezelfde onafhankelijke evaluatie.");
    for (const v of [run.evaluation, run.baseline])
      if (
        !Number.isFinite(v.rate) ||
        v.rate < 0 ||
        v.rate > 1 ||
        !Number.isFinite(v.avgSteps) ||
        v.avgSteps < 1 ||
        v.avgSteps > p.k
      )
        throw Error("Deze evaluatie is niet geldig.");
    if (
      !Object.keys(run.q).length ||
      Object.values(run.q).some(
        (v) =>
          !Array.isArray(v) ||
          v.length !== 6 ||
          v.some((x) => !Number.isFinite(x)),
      )
    )
      throw Error("De modeltoestand ontbreekt of is ongeldig.");
    return cfg;
  }
  function changes(task, cfg) {
    if (task.experiment === 1)
      return task.variant === "reference" || task.variant === "repeat"
        ? "Geen wijziging"
        : (task.variant === "remove" ? "Weggelaten: " : "Toegevoegd: ") +
            names[cfg.choice.condition];
    if (task.experiment === 2)
      return names[cfg.choice.condition] + ": " + cfg.choice.points + " punten";
    return cfg.k + " symbolen per kaart; 13 kaarten";
  }
  function hintRows(session) {
    const events = session?.analytics?.events;
    if (Array.isArray(events)) {
      const map = new Map(),
        legacy = session.analytics.legacyHints;
      for (const e of [
        ...(legacy || []),
        ...events.filter((e) => e.type === "hint"),
      ]) {
        const text =
          e.text && e.text !== "Hinttekst niet geregistreerd"
            ? e.text
            : e.hintId;
        map.set(`${e.scope || "individual"}:${e.taskId}:${text}`, e);
      }
      if (!session.analytics.fromStart && legacy === null && !map.size)
        return null;
      return [...map.values()];
    }
    const m = session?.math;
    if (!m) return null;
    const rows = [];
    let known = false;
    const add = (task, text, id) =>
      rows.push({
        type: "hint",
        scope: "individual",
        taskId: task,
        hintId: id,
        text,
        legacy: true,
      });
    if (Number.isInteger(m.startHints)) {
      known = true;
      for (let i = 0; i < m.startHints; i++)
        add(
          "ordering",
          m.startHintTexts?.[i] || "Hinttekst niet geregistreerd",
          "start-" + i,
        );
    }
    for (let i = 0; i < 4; i++) {
      const used =
        m.usedHintTexts?.[i] || m.hintTexts?.[i]?.slice(0, m.hints?.[i] || 0);
      if (used) {
        known = true;
        [...new Set(used)].forEach((t, n) =>
          add(
            ["ordering", "groups", "mini", "generalise"][i],
            t,
            "legacy-" + i + "-" + n,
          ),
        );
      } else if (m.hints?.[i] > 0) {
        known = true;
        for (let n = 0; n < m.hints[i]; n++)
          add(
            ["ordering", "groups", "mini", "generalise"][i],
            "Hinttekst niet geregistreerd",
            "count-" + i + "-" + n,
          );
      }
    }
    if (Array.isArray(m.adaptiveHints)) {
      known = true;
      for (const a of m.adaptiveHints)
        if (!rows.some((r) => r.text === a.text && r.taskId === "mini"))
          add("mini", a.text, "adaptive-" + a.text);
    }
    return known ? rows : null;
  }
  root.DobbleProtocol = {
    version: 2,
    base,
    titles,
    questions,
    variants,
    names,
    tasks,
    experiments,
    configuration,
    validateParameters,
    validateRun,
    canonical,
    changes,
    hintRows,
    clone,
  };
})(globalThis);
