/* Site feed. Uses shared/core.js. Works only when JS is on. */
(function () {
  const root = document.querySelector("[data-feed]");
  if (!root || typeof isAnnouncedCurrentEdition !== "function") return;

  const lang = document.documentElement.lang === "en" ? "en" : "ru";
  const strings = window.TRUEEVENTS_STRINGS || {};
  const today = resolveSiteToday({
    queryToday: new URLSearchParams(location.search).get("today"),
    override: root.dataset.todayOverride,
  });
  const prefix = lang === "en" ? "/en" : "";

  const state = {
    tab: root.dataset.tab || "upcoming",
    spec: "all",
    country: "all",
    format: "all",
    period: "all",
    eventType: "all",
    language: "all",
    query: "",
    city: "",
    cleOnly: false,
    freeOnly: false,
    savedIds: readList("trueevents.saved"),
    hiddenIds: readList("trueevents.hidden"),
    events: [],
    courses: [],
  };

  function t(key) {
    return strings[key] || key;
  }

  function readList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function writeList(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function readUi() {
    try {
      return JSON.parse(localStorage.getItem("trueevents.ui") || "{}") || {};
    } catch (_err) {
      return {};
    }
  }

  function writeUi() {
    const ui = readUi();
    ui.lang = lang;
    ui.filters = {
      spec: state.spec,
      country: state.country,
      format: state.format,
      period: state.period,
      eventType: state.eventType,
      language: state.language,
      query: state.query,
      city: state.city,
      cleOnly: state.cleOnly,
      freeOnly: state.freeOnly,
      tab: state.tab,
    };
    localStorage.setItem("trueevents.ui", JSON.stringify(ui));
  }

  function readParams() {
    const query = new URLSearchParams(location.search);
    const hash = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
    const params = new URLSearchParams(hash);
    query.forEach((value, key) => params.set(key, value));
    return params;
  }

  function urlHasFilters() {
    const params = readParams();
    return ["spec", "country", "format", "period", "type", "lang", "cle", "free", "q", "city", "tab"].some((key) => params.get(key));
  }

  function parseHash() {
    const params = readParams();
    state.spec = params.get("spec") || "all";
    state.country = params.get("country") || "all";
    state.format = params.get("format") || "all";
    state.period = params.get("period") || "all";
    state.eventType = params.get("type") || "all";
    state.language = params.get("lang") || "all";
    state.query = params.get("q") || "";
    state.city = params.get("city") || "";
    state.cleOnly = params.get("cle") === "1";
    state.freeOnly = params.get("free") === "1";
    if (params.get("tab")) state.tab = params.get("tab");
    else state.tab = root.dataset.tab || "upcoming";
  }

  function filterParams() {
    const params = new URLSearchParams();
    const todayParam = new URLSearchParams(location.search).get("today");
    if (todayParam) params.set("today", todayParam);
    if (state.spec !== "all") params.set("spec", state.spec);
    if (state.country !== "all") params.set("country", state.country);
    if (state.format !== "all") params.set("format", state.format);
    if (state.period !== "all") params.set("period", state.period);
    if (state.eventType !== "all") params.set("type", state.eventType);
    if (state.language !== "all") params.set("lang", state.language);
    if (state.query) params.set("q", state.query);
    if (state.city) params.set("city", state.city);
    if (state.cleOnly) params.set("cle", "1");
    if (state.freeOnly) params.set("free", "1");
    if (state.tab && state.tab !== (root.dataset.tab || "upcoming")) params.set("tab", state.tab);
    return params;
  }

  function writeUrl(mode) {
    const next = filterParams().toString();
    const url = `${location.pathname}${next ? `?${next}` : ""}`;
    const current = `${location.pathname}${location.search}`;
    if (current === url && !location.hash) return;
    if (mode === "push") history.pushState(null, "", url);
    else history.replaceState(null, "", url);
  }

  function pageUrl(event) {
    if (isCourse(event)) return `${prefix}/learn/${event.id}/`;
    return `${prefix}/events/${event.id}/`;
  }

  function refreshUpcomingCount() {
    const line = document.querySelector("[data-home-updated]");
    if (!line) return;
    const count = state.events.filter((event) => isUpcomingOnDay(event, today)).length;
    const stamp = line.dataset.updated || "";
    line.textContent = t("home.updated").replace("{n}", String(count)).replace("{date}", stamp);
  }

  function filtersActive() {
    return (
      state.spec !== "all" ||
      state.country !== "all" ||
      state.format !== "all" ||
      state.period !== "all" ||
      state.eventType !== "all" ||
      state.language !== "all" ||
      Boolean(state.query) ||
      Boolean(state.city) ||
      state.cleOnly ||
      state.freeOnly
    );
  }

  function currentFilters(extra) {
    return Object.assign(
      {
        spec: state.spec,
        country: state.country,
        format: state.format,
        period: state.period,
        eventType: state.eventType,
        language: state.language,
        query: state.query,
        city: state.city,
        cleOnly: state.cleOnly,
        freeOnly: state.freeOnly,
        today: today,
      },
      extra || {}
    );
  }

  function catalogForCounts() {
    return state.events.filter((event) => {
      if (isCourse(event)) return false;
      if (!isAnnouncedCurrentEdition(event, { today })) return false;
      if (state.hiddenIds.includes(event.id)) return false;
      if (state.tab === "saved") return state.savedIds.includes(event.id);
      if (state.tab === "archive") return isArchive(event) || isPastOnDay(event, today);
      if (state.tab !== "learn" && (isArchive(event) || isPastOnDay(event, today))) return false;
      return true;
    });
  }

  function visibleEvents() {
    return state.events.filter((event) => {
      if (isCourse(event)) return false;
      if (!isAnnouncedCurrentEdition(event, { today })) return false;
      if (state.hiddenIds.includes(event.id)) return false;
      if (!matchesLanguage(event, state.language)) return false;
      if (!matchesSearch(event, state.query)) return false;
      if (!matchesCityName(event, state.city)) return false;
      if (state.tab === "saved") return state.savedIds.includes(event.id);
      if (state.tab === "archive") return isArchive(event) || isPastOnDay(event, today);
      if (isArchive(event) || isPastOnDay(event, today)) return false;
      const typeOk = state.eventType !== "hackathon" || isHackathon(event);
      return (
        matchesSpec(event, state.spec) &&
        matchesCountry(event, state.country) &&
        matchesFormat(event, state.format) &&
        matchesCle(event, state.cleOnly) &&
        matchesFree(event, state.freeOnly) &&
        matchesPeriod(event, state.period, today) &&
        typeOk
      );
    });
  }

  function visibleCourses() {
    return state.courses.filter((course) => {
      if (!isOnDemandCourse(course)) return false;
      if (state.hiddenIds.includes(course.id)) return false;
      if (state.tab === "saved") return state.savedIds.includes(course.id);
      if (!matchesLanguage(course, state.language)) return false;
      if (!matchesSearch(course, state.query)) return false;
      if (!matchesCountry(course, state.country)) return false;
      if (!matchesCle(course, state.cleOnly)) return false;
      if (!matchesFree(course, state.freeOnly)) return false;
      return true;
    });
  }

  function dateHtml(event) {
    const parts = cardDateParts(event, lang);
    const time = parts.datetime
      ? `<time datetime="${escapeHtml(parts.datetime)}"><span class="card-day">${escapeHtml(parts.day)}</span><span class="card-month">${escapeHtml(parts.month)}</span></time>`
      : parts.month
        ? `<span class="card-day">${escapeHtml(parts.month)}</span>`
        : "";
    const until = parts.until ? `<span class="card-until">${escapeHtml(parts.until)}</span>` : "";
    const note = parts.estimated
      ? `<span class="card-tbd">${escapeHtml(parts.estimated)}</span>`
      : parts.tbd
        ? `<span class="card-tbd">${escapeHtml(parts.tbd)}</span>`
        : "";
    const now = isHappeningNow(event, today) ? `<span class="happening">${escapeHtml(t("status.now"))}</span>` : "";
    return `<div class="card-date">${time}${until}${note}<span class="te-sr">${escapeHtml(parts.full)}</span>${now}</div>`;
  }

  function cityHref(event) {
    const pages = window.TRUEEVENTS_CITY_PAGES || [];
    const slug = event.city_slug || (typeof citySlug === "function" ? citySlug(event.city_display || event.city || "") : "");
    if (slug && pages.indexOf(slug) !== -1) return `${prefix}/city/${slug}/`;
    const city = event.city_display || displayCity(event);
    if (!city) return "";
    return `${prefix}/events/?city=${encodeURIComponent(city)}`;
  }

  function factsHtml(event) {
    const bits = [];
    const planned = cardDateParts(event, lang).planned;
    if (planned) bits.push(escapeHtml(planned));
    if (event.format === "online") bits.push(escapeHtml(lang === "en" ? "Online" : "Онлайн"));
    else {
      const city = event.city_display || displayCity(event);
      if (event.format === "hybrid") bits.push(escapeHtml(lang === "en" ? "Hybrid" : "Гибрид"));
      if (city) {
        const href = cityHref(event);
        bits.push(href ? `<a href="${escapeHtml(href)}">${escapeHtml(city)}</a>` : escapeHtml(city));
      }
    }
    const language = eventLanguageFact(event, lang);
    if (language) bits.push(escapeHtml(language));
    const price = eventPriceFact(event, lang);
    if (price) bits.push(escapeHtml(price));
    const cle = eventCleFact(event);
    if (cle) bits.push(escapeHtml(cle));
    const organizer = event.organizer && event.organizer.name ? String(event.organizer.name).trim() : "";
    if (organizer) bits.push(escapeHtml(organizer));
    (event.specializations || []).forEach((spec) => {
      const label = ((window.TRUEEVENTS_SPECS || {})[spec] || spec);
      bits.push(`<a href="${escapeHtml(prefix)}/topic/${escapeHtml(spec)}/">${escapeHtml(label)}</a>`);
    });
    if (!bits.length) return "";
    return `<p class="facts-line">${bits.join(' <span aria-hidden="true">·</span> ')}</p>`;
  }

  function card(event) {
    const saved = state.savedIds.includes(event.id);
    const site = safeHttpUrl(event.source_url);
    const title = escapeHtml(event.title);
    const calendar = !isUndated(event) && !isArchive(event) && event.date_status !== "cancelled"
      ? `<a class="btn calendar" href="${escapeHtml(pageUrl(event))}event.ics">${escapeHtml(t("action.calendar"))}<span class="te-sr"> ${title}</span></a>`
      : "";
    const organizer = site
      ? `<a class="btn" href="${escapeHtml(site)}" rel="noopener noreferrer">${escapeHtml(t("action.organizer"))}<span class="te-sr"> ${title}</span></a>`
      : "";
    return `<article class="card" data-id="${escapeHtml(event.id)}">
      ${dateHtml(event)}
      <div class="card-body">
        <h2><a href="${escapeHtml(pageUrl(event))}">${title}</a></h2>
        ${factsHtml(event)}
        <div class="card-actions">
          ${organizer}
          ${calendar}
          <button type="button" class="textish" data-save="${escapeHtml(event.id)}" aria-pressed="${saved ? "true" : "false"}">${escapeHtml(saved ? t("action.unsave") : t("action.save"))}<span class="te-sr"> ${title}</span></button>
          ${isArchive(event) ? "" : `<button type="button" class="textish" data-hide="${escapeHtml(event.id)}">${escapeHtml(t("action.hide"))}<span class="te-sr"> ${title}</span></button>`}
        </div>
      </div>
    </article>`;
  }

  function groupedCards(items) {
    const groups = [];
    const index = {};
    items.forEach((event) => {
      const label = monthGroupLabel(event, lang);
      if (!index[label]) {
        index[label] = { label, items: [] };
        groups.push(index[label]);
      }
      index[label].items.push(event);
    });
    return groups.map((group) => `<h2 class="month-group">${escapeHtml(group.label)}</h2>` + group.items.map(card).join("")).join("");
  }

  function emptyHtml() {
    const suggest = root.dataset.suggestHref || `${prefix}/suggest/`;
    return `<div class="empty-state"><p>${escapeHtml(t("empty.none"))}</p><p class="card-actions"><button type="button" data-filter-reset>${escapeHtml(t("empty.reset"))}</button><a class="suggest-link" href="${escapeHtml(suggest)}">${escapeHtml(t("nav.suggest"))}</a></p></div>`;
  }

  function foundCount() {
    if (state.tab === "learn") return visibleCourses().length;
    if (state.tab === "saved") return visibleEvents().length + visibleCourses().length;
    return visibleEvents().length;
  }

  function optionLabel(select, value) {
    const option = select && select.querySelector(`option[value="${CSS.escape(value)}"]`);
    return option ? option.dataset.label || option.textContent : value;
  }

  function renderStatus() {
    const box = root.querySelector("[data-filter-status]");
    if (!box) return;
    const pills = [];
    const addPill = (key, label) => {
      pills.push(
        `<button type="button" class="filter-pill" data-clear="${escapeHtml(key)}">${escapeHtml(label)} <span aria-hidden="true">×</span><span class="te-sr"> ${escapeHtml(t("filter.remove"))}</span></button>`
      );
    };
    if (state.query) addPill("query", state.query);
    if (state.city) addPill("city", state.city);
    if (state.spec !== "all") addPill("spec", optionLabel(root.querySelector("[name=spec]"), state.spec));
    if (state.country !== "all") addPill("country", optionLabel(root.querySelector("[name=country]"), state.country));
    if (state.format !== "all") addPill("format", optionLabel(root.querySelector("[name=format]"), state.format));
    if (state.period !== "all") addPill("period", optionLabel(root.querySelector("[name=period]"), state.period));
    if (state.eventType !== "all") addPill("eventType", optionLabel(root.querySelector("[name=type]"), state.eventType));
    if (state.language !== "all") addPill("language", optionLabel(root.querySelector("[name=language]"), state.language));
    if (state.cleOnly) addPill("cleOnly", t("filter.cleShort") || "CLE/CPD");
    if (state.freeOnly) addPill("freeOnly", t("filter.free"));
    const reset = filtersActive()
      ? `<button type="button" data-filter-reset>${escapeHtml(t("filter.resetAll"))}</button>`
      : "";
    box.innerHTML = `<p class="found-count">${escapeHtml(t("filter.found").replace("{n}", String(foundCount())))}</p><div class="filter-pills">${pills.join("")}${reset}</div>`;
  }

  function refreshCounts() {
    const catalog = catalogForCounts();
    root.querySelectorAll("select").forEach((select) => {
      const facet = select.name === "type" ? "eventType" : select.name === "language" ? "language" : select.name;
      Array.from(select.options).forEach((option) => {
        const label = option.dataset.label || option.textContent.replace(/\s+\(\d+\)$/, "");
        option.dataset.label = label;
        const count = countFacet(catalog, currentFilters(), facet, option.value);
        option.textContent = option.value === "all" ? label : `${label} (${count})`;
        option.classList.toggle("is-empty", count === 0);
      });
    });
    document.querySelectorAll("[data-chip]").forEach((chip) => {
      const kind = chip.dataset.chip;
      let extra = {};
      if (kind.indexOf("country:") === 0) extra = { country: kind.slice(8) };
      else if (kind === "online") extra = { format: "online" };
      else if (kind === "cle") extra = { cleOnly: true };
      else if (kind.indexOf("cityslug:") === 0) {
        const slug = kind.slice(9);
        const count = catalog.filter((event) => {
          const eventSlug = event.city_slug || (typeof citySlug === "function" ? citySlug(event.city_display || event.city || "") : "");
          return eventSlug === slug && eventMatchesSiteFilters(event, currentFilters());
        }).length;
        const label = chip.dataset.label || chip.textContent.replace(/\s+\(\d+\)$/, "");
        chip.dataset.label = label;
        chip.textContent = `${label} (${count})`;
        chip.classList.toggle("is-empty", count === 0);
        return;
      }
      const count = catalog.filter((event) => eventMatchesSiteFilters(event, currentFilters(extra))).length;
      const label = chip.dataset.label || chip.textContent.replace(/\s+\(\d+\)$/, "");
      chip.dataset.label = label;
      chip.textContent = `${label} (${count})`;
      chip.classList.toggle("is-empty", count === 0);
    });
  }

  function render(historyMode) {
    const list = root.querySelector("[data-feed-list]");
    const notice = root.querySelector("[data-feed-notice]");
    if (!list) return;
    let html = "";
    let count = 0;
    if (state.tab === "learn") {
      const groups = groupCourses(visibleCourses(), lang);
      count = visibleCourses().length;
      html = groups.length
        ? groups
            .map((group) => {
              const names = window.TRUEEVENTS_COUNTRIES || {};
              const label = group.code === "INT" ? t("learn.anyCountry") : ((names[group.code] || {})[lang] || group.code);
              return `<h2 class="learn-group">${escapeHtml(label)}</h2>` + group.courses.map(card).join("");
            })
            .join("")
        : emptyHtml();
    } else if (state.tab === "archive") {
      const items = sortArchive(visibleEvents());
      count = items.length;
      html = items.length ? items.map(card).join("") : emptyHtml();
    } else if (state.tab === "saved") {
      const items = visibleEvents().concat(visibleCourses());
      count = items.length;
      html = items.length ? items.map(card).join("") : emptyHtml();
    } else {
      const upcoming = visibleEvents().filter((event) => !isArchive(event));
      const { dated, undated } = sortUpcoming(upcoming);
      const items = dated.concat(undated);
      count = items.length;
      if (!items.length) {
        html = emptyHtml();
      } else if (lang === "ru" && root.dataset.homeSplit === "1" && !filtersActive()) {
        const local = items.filter(isRuLocalEvent).slice(0, 6);
        const localIds = {};
        local.forEach((event) => {
          localIds[event.id] = true;
        });
        const world = items.filter((event) => !localIds[event.id]);
        html =
          `<h2 class="month-group">${escapeHtml(t("home.local"))}</h2>` +
          local.map(card).join("") +
          `<h2 class="month-group">${escapeHtml(t("home.world"))}</h2>` +
          groupedCards(world);
      } else {
        html = groupedCards(items);
      }
    }
    const invite = root.dataset.suggestHref && count
      ? `<aside class="suggest-invite">${escapeHtml(t("suggest.invite.prefix"))}<a href="${escapeHtml(root.dataset.suggestHref)}">${escapeHtml(t("suggest.invite.link"))}</a>${escapeHtml(t("suggest.invite.suffix"))}</aside>`
      : "";
    list.innerHTML = html + invite;
    renderStatus();
    refreshCounts();
    if (notice && !notice.dataset.keep) notice.hidden = true;
    writeUrl(historyMode || "replace");
    writeUi();
    return count;
  }

  function fillFilters() {
    const spec = root.querySelector("[name=spec]");
    const country = root.querySelector("[name=country]");
    if (spec) spec.value = state.spec;
    if (country) country.value = state.country;
    const format = root.querySelector("[name=format]");
    const period = root.querySelector("[name=period]");
    const type = root.querySelector("[name=type]");
    const language = root.querySelector("[name=language]");
    if (format) format.value = state.format;
    if (period) period.value = state.period;
    if (type) type.value = state.eventType;
    if (language) language.value = state.language;
    const cle = root.querySelector("[name=cle]");
    const free = root.querySelector("[name=free]");
    if (cle) cle.checked = state.cleOnly;
    if (free) free.checked = state.freeOnly;
    const search = root.querySelector("[name=q]");
    if (search) search.value = state.query;
  }

  function resetFilters() {
    state.spec = "all";
    state.country = "all";
    state.format = "all";
    state.period = "all";
    state.eventType = "all";
    state.language = "all";
    state.query = "";
    state.city = "";
    state.cleOnly = false;
    state.freeOnly = false;
    fillFilters();
    updateFilterToggle();
    render("push");
  }

  function updateFilterToggle() {
    const toggle = root.querySelector("[data-filter-toggle]");
    if (!toggle) return;
    let count = 0;
    if (state.spec !== "all") count += 1;
    if (state.country !== "all") count += 1;
    if (state.format !== "all") count += 1;
    if (state.period !== "all") count += 1;
    if (state.eventType !== "all") count += 1;
    if (state.language !== "all") count += 1;
    if (state.query) count += 1;
    if (state.city) count += 1;
    if (state.cleOnly) count += 1;
    if (state.freeOnly) count += 1;
    toggle.textContent = count ? `${t("filter.open")} (${count})` : t("filter.open");
  }

  root.hidden = false;
  document.documentElement.classList.add("js");
  const ui = readUi();
  if (ui.filters && !urlHasFilters()) {
    Object.assign(state, {
      spec: ui.filters.spec || "all",
      country: ui.filters.country || "all",
      format: ui.filters.format || "all",
      period: ui.filters.period || "all",
      eventType: ui.filters.eventType || "all",
      language: ui.filters.language || "all",
      query: ui.filters.query || "",
      city: ui.filters.city || "",
      cleOnly: Boolean(ui.filters.cleOnly),
      freeOnly: Boolean(ui.filters.freeOnly),
    });
  } else {
    parseHash();
  }
  fillFilters();
  updateFilterToggle();

  const toggle = root.querySelector("[data-filter-toggle]");
  const panel = root.querySelector("[data-filter-panel]");
  if (toggle && panel) {
    if (window.matchMedia("(max-width: 1024px)").matches) panel.setAttribute("hidden", "");
    else panel.removeAttribute("hidden");
    toggle.addEventListener("click", () => {
      const open = panel.hasAttribute("hidden");
      if (open) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  root.addEventListener("click", (event) => {
    if (event.target.closest("[data-filter-reset]")) {
      resetFilters();
      return;
    }
    const pill = event.target.closest("[data-clear]");
    if (!pill) return;
    const key = pill.dataset.clear;
    if (key === "cleOnly" || key === "freeOnly") state[key] = false;
    else if (key === "query" || key === "city") state[key] = "";
    else state[key] = "all";
    fillFilters();
    updateFilterToggle();
    render("push");
  });

  let searchTimer = 0;
  const search = root.querySelector("[name=q]");
  if (search) {
    search.addEventListener("input", () => {
      state.query = search.value.trim();
      updateFilterToggle();
      render("replace");
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => writeUrl("push"), 400);
    });
  }

  root.addEventListener("change", (event) => {
    if (event.target && event.target.name === "q") return;
    state.spec = (root.querySelector("[name=spec]") || {}).value || "all";
    state.country = (root.querySelector("[name=country]") || {}).value || "all";
    state.format = (root.querySelector("[name=format]") || {}).value || "all";
    state.period = (root.querySelector("[name=period]") || {}).value || "all";
    state.eventType = (root.querySelector("[name=type]") || {}).value || "all";
    state.language = (root.querySelector("[name=language]") || {}).value || "all";
    state.cleOnly = Boolean((root.querySelector("[name=cle]") || {}).checked);
    state.freeOnly = Boolean((root.querySelector("[name=free]") || {}).checked);
    updateFilterToggle();
    render("push");
  });

  window.addEventListener("popstate", () => {
    parseHash();
    fillFilters();
    updateFilterToggle();
    render("replace");
  });

  document.addEventListener("click", (event) => {
    const saveId = event.target.closest("[data-save]") && event.target.closest("[data-save]").dataset.save;
    const hideId = event.target.closest("[data-hide]") && event.target.closest("[data-hide]").dataset.hide;
    if (saveId) {
      state.savedIds = state.savedIds.includes(saveId)
        ? state.savedIds.filter((id) => id !== saveId)
        : state.savedIds.concat(saveId);
      writeList("trueevents.saved", state.savedIds);
      render("replace");
    }
    if (hideId) {
      if (!state.hiddenIds.includes(hideId)) state.hiddenIds = state.hiddenIds.concat(hideId);
      writeList("trueevents.hidden", state.hiddenIds);
      const notice = root.querySelector("[data-feed-notice]");
      if (notice) {
        notice.hidden = false;
        notice.dataset.keep = "1";
        notice.innerHTML = `${escapeHtml(t("hide.done"))} <button type="button" data-undo="${escapeHtml(hideId)}">${escapeHtml(t("hide.undo"))}</button>`;
      }
      render("replace");
    }
    const undo = event.target.closest("[data-undo]");
    if (undo) {
      state.hiddenIds = state.hiddenIds.filter((id) => id !== undo.dataset.undo);
      writeList("trueevents.hidden", state.hiddenIds);
      const notice = root.querySelector("[data-feed-notice]");
      if (notice) {
        notice.hidden = true;
        delete notice.dataset.keep;
      }
      render("replace");
    }
  });

  fetch("/data/events.json")
    .then((response) => response.json())
    .then((payload) => {
      state.events = payload.events || [];
      state.courses = payload.courses || [];
      const staticList = document.querySelector("[data-static-list]");
      if (staticList) staticList.hidden = true;
      refreshUpcomingCount();
      render("replace");
    })
    .catch(() => {
      root.hidden = true;
    });
})();
