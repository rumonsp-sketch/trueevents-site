/* Site feed. Uses shared/core.js. Works only when JS is on. */
(function () {
  const root = document.querySelector("[data-feed]");
  if (!root || typeof isAnnouncedCurrentEdition !== "function") return;

  const lang = document.documentElement.lang === "en" ? "en" : "ru";
  const strings = window.TRUEEVENTS_STRINGS || {};
  const today = root.dataset.today || todayKey();
  const prefix = lang === "en" ? "/en" : "";

  const state = {
    tab: root.dataset.tab || "upcoming",
    spec: "all",
    country: "all",
    format: "all",
    period: "all",
    eventType: "all",
    language: "all",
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
      cleOnly: state.cleOnly,
      freeOnly: state.freeOnly,
      tab: state.tab,
    };
    localStorage.setItem("trueevents.ui", JSON.stringify(ui));
  }

  function parseHash() {
    const raw = String(location.hash || "").replace(/^#/, "");
    const params = new URLSearchParams(raw);
    if (params.get("spec")) state.spec = params.get("spec");
    if (params.get("country")) state.country = params.get("country");
    if (params.get("format")) state.format = params.get("format");
    if (params.get("period")) state.period = params.get("period");
    if (params.get("type")) state.eventType = params.get("type");
    if (params.get("lang")) state.language = params.get("lang");
    state.cleOnly = params.get("cle") === "1";
    state.freeOnly = params.get("free") === "1";
    if (params.get("tab")) state.tab = params.get("tab");
  }

  function writeHash() {
    const params = new URLSearchParams();
    if (state.spec !== "all") params.set("spec", state.spec);
    if (state.country !== "all") params.set("country", state.country);
    if (state.format !== "all") params.set("format", state.format);
    if (state.period !== "all") params.set("period", state.period);
    if (state.eventType !== "all") params.set("type", state.eventType);
    if (state.language !== "all") params.set("lang", state.language);
    if (state.cleOnly) params.set("cle", "1");
    if (state.freeOnly) params.set("free", "1");
    if (state.tab && state.tab !== (root.dataset.tab || "upcoming")) params.set("tab", state.tab);
    const next = params.toString();
    const hash = next ? `#${next}` : "";
    if (location.hash !== hash) history.replaceState(null, "", `${location.pathname}${location.search}${hash}`);
  }

  function pageUrl(event) {
    if (isCourse(event)) return `${prefix}/learn/${event.id}/`;
    return `${prefix}/events/${event.id}/`;
  }

  function visibleEvents() {
    return state.events.filter((event) => {
      if (isCourse(event)) return false;
      if (!isAnnouncedCurrentEdition(event, { today })) return false;
      if (state.hiddenIds.includes(event.id)) return false;
      if (!matchesLanguage(event, state.language)) return false;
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
      if (!matchesCountry(course, state.country)) return false;
      if (!matchesCle(course, state.cleOnly)) return false;
      if (!matchesFree(course, state.freeOnly)) return false;
      return true;
    });
  }

  function card(event) {
    const saved = state.savedIds.includes(event.id);
    const date = isUndated(event) ? t("date.tbd") : String(event.start_at || "").slice(0, 10);
    const place = event.format === "online" ? (lang === "en" ? "Online" : "Онлайн") : displayCity(event) || countryKey(event);
    return `<article class="card" data-id="${escapeHtml(event.id)}">
      <p class="meta">${escapeHtml(date)}${place ? " · " + escapeHtml(place) : ""}</p>
      <h2><a href="${escapeHtml(pageUrl(event))}">${escapeHtml(event.title)}</a></h2>
      <div class="card-actions">
        <button type="button" data-save="${escapeHtml(event.id)}">${escapeHtml(saved ? t("action.unsave") : t("action.save"))}</button>
        ${isArchive(event) ? "" : `<button type="button" data-hide="${escapeHtml(event.id)}">${escapeHtml(t("action.hide"))}</button>`}
      </div>
    </article>`;
  }

  function render() {
    const list = root.querySelector("[data-feed-list]");
    const notice = root.querySelector("[data-feed-notice]");
    if (!list) return;
    let html = "";
    if (state.tab === "learn") {
      const groups = groupCourses(visibleCourses(), lang);
      html = groups.length
        ? groups
            .map((group) => {
              const names = window.TRUEEVENTS_COUNTRIES || {};
              const label = group.code === "INT" ? t("learn.anyCountry") : ((names[group.code] || {})[lang] || group.code);
              return `<h2 class="learn-group">${escapeHtml(label)}</h2>` + group.courses.map(card).join("");
            })
            .join("")
        : `<p class="empty">${escapeHtml(t("empty"))}</p>`;
    } else if (state.tab === "archive") {
      const items = sortArchive(visibleEvents());
      html = items.length ? items.map(card).join("") : `<p class="empty">${escapeHtml(t("empty"))}</p>`;
    } else if (state.tab === "saved") {
      const items = visibleEvents().concat(visibleCourses());
      html = items.length ? items.map(card).join("") : `<p class="empty">${escapeHtml(t("empty"))}</p>`;
    } else {
      const upcoming = visibleEvents().filter((event) => !isArchive(event));
      const { dated, undated } = sortUpcoming(upcoming);
      html = dated.concat(undated).map(card).join("") || `<p class="empty">${escapeHtml(t("empty"))}</p>`;
    }
    list.innerHTML = html;
    if (notice && !notice.dataset.keep) notice.hidden = true;
    writeHash();
    writeUi();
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
  }

  root.hidden = false;
  document.documentElement.classList.add("js");
  const ui = readUi();
  if (ui.filters && !location.hash) {
    Object.assign(state, {
      spec: ui.filters.spec || "all",
      country: ui.filters.country || "all",
      format: ui.filters.format || "all",
      period: ui.filters.period || "all",
      eventType: ui.filters.eventType || "all",
      language: ui.filters.language || "all",
      cleOnly: Boolean(ui.filters.cleOnly),
      freeOnly: Boolean(ui.filters.freeOnly),
    });
  }
  parseHash();
  fillFilters();

  const toggle = root.querySelector("[data-filter-toggle]");
  const panel = root.querySelector("[data-filter-panel]");
  if (toggle && panel) {
    toggle.addEventListener("click", () => {
      const open = panel.hasAttribute("hidden");
      if (open) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  root.addEventListener("change", () => {
    state.spec = (root.querySelector("[name=spec]") || {}).value || "all";
    state.country = (root.querySelector("[name=country]") || {}).value || "all";
    state.format = (root.querySelector("[name=format]") || {}).value || "all";
    state.period = (root.querySelector("[name=period]") || {}).value || "all";
    state.eventType = (root.querySelector("[name=type]") || {}).value || "all";
    state.language = (root.querySelector("[name=language]") || {}).value || "all";
    state.cleOnly = Boolean((root.querySelector("[name=cle]") || {}).checked);
    state.freeOnly = Boolean((root.querySelector("[name=free]") || {}).checked);
    render();
  });

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      state.tab = tab.dataset.tab;
      root.querySelectorAll("[data-tab]").forEach((node) => node.classList.toggle("active", node === tab));
      render();
      return;
    }
    const saveId = event.target.closest("[data-save]") && event.target.closest("[data-save]").dataset.save;
    const hideId = event.target.closest("[data-hide]") && event.target.closest("[data-hide]").dataset.hide;
    if (saveId) {
      state.savedIds = state.savedIds.includes(saveId)
        ? state.savedIds.filter((id) => id !== saveId)
        : state.savedIds.concat(saveId);
      writeList("trueevents.saved", state.savedIds);
      render();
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
      render();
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
      render();
    }
  });

  fetch("/data/events.json")
    .then((response) => response.json())
    .then((payload) => {
      state.events = payload.events || [];
      state.courses = payload.courses || [];
      const staticList = document.querySelector("[data-static-list]");
      if (staticList) staticList.hidden = true;
      render();
    })
    .catch(() => {
      root.hidden = true;
    });
})();
