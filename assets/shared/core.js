/* TrueEvents shared core. Classic script: popup, site pages, and node tests. */
const SPECIALIZATIONS = [
  "bankruptcy",
  "arbitration",
  "criminal",
  "corporate",
  "tax",
  "ip",
  "ai_legaltech",
  "labor",
  "general",
];

const COUNTRY_ALIASES = {
  RU: "RU",
  US: "US",
  CA: "CA",
  Canada: "CA",
  INT: "INT",
  International: "INT",
  GB: "GB",
  AE: "AE",
  CH: "CH",
  DK: "DK",
  HK: "HK",
  NL: "NL",
  QA: "QA",
  SA: "SA",
  DE: "DE",
  JP: "JP",
  SE: "SE",
  EE: "EE",
  Japan: "JP",
  Sweden: "SE",
  Estonia: "EE",
  FR: "FR",
  IT: "IT",
  RO: "RO",
  SG: "SG",
  IN: "IN",
  ES: "ES",
  LV: "LV",
  KZ: "KZ",
  AT: "AT",
  BE: "BE",
  CN: "CN",
};

const WARNING_MARK = "\u26A0\uFE0F";
const WARNING_MARK_BARE = "\u26A0";

function safeHttpUrl(raw) {
  try {
    const parsed = new URL(String(raw || "").trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch (_err) {
    return "";
  }
  return "";
}

function safeMailtoUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "mailto:") return "";
    const address = decodeURIComponent(parsed.pathname || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return "";
    return value;
  } catch (_err) {
    return "";
  }
}

function safeRemoteFeedUrl(raw) {
  const href = safeHttpUrl(raw);
  if (!href) return "";
  try {
    const parsed = new URL(href);
    if (parsed.protocol === "https:") return parsed.href;
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol === "http:" && local) return parsed.href;
  } catch (_err) {
    return "";
  }
  return "";
}

function isHackathon(event) {
  return Boolean(event && event.event_type === "hackathon");
}

function stripWarningMarks(text) {
  return String(text || "")
    .replaceAll(WARNING_MARK, "")
    .replaceAll(WARNING_MARK_BARE, "")
    .replaceAll("\uFE0F", "");
}

function plainText(text) {
  return stripWarningMarks(text)
    .replaceAll("\u2014", "-")
    .replaceAll("\u2013", "-");
}

function escapeHtml(text) {
  return plainText(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function matchesLanguage(event, language) {
  if (!language || language === "all") return true;
  const value = String(event.language || "").toLowerCase();
  if (language === "ru") return value.includes("ru");
  if (language === "en") return value.includes("en");
  return true;
}

function isArchive(event) {
  return Boolean(event.archive_entry);
}

function isCourse(event) {
  return Boolean(event && event.course_entry);
}

function isOnDemandCourse(event) {
  return isCourse(event) && String(event.availability || "scheduled") === "on_demand";
}

function isFlagship(event) {
  return Boolean(event.is_flagship || (event.manual_entry && !isArchive(event)));
}

function isUndated(event) {
  return event.date_status === "tbd" || !event.start_at;
}

function todayKey() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDayKey(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function resolveSiteToday(options) {
  const opts = options || {};
  const query = String(opts.queryToday || "").trim();
  if (isDayKey(query)) return query;
  const override = String(opts.override || "").trim();
  if (isDayKey(override)) return override;
  return todayKey();
}

const DATE_MONTHS_RU = [
  "",
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];
const DATE_MONTHS_EN = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DATE_MONTHS_EN_SHORT = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DATE_RANGE_DASH = "\u2013";

function formatEventDate(event, lang) {
  if (!event || event.date_status === "tbd" || !event.start_at) return "";
  const start = parseDay(event.start_at);
  if (!start) return "";
  const end = parseDay(event.end_at) || start;
  const uiLang = lang === "en" ? "en" : "ru";
  const sameDay = start.year === end.year && start.month === end.month && start.day === end.day;
  if (uiLang === "en") {
    if (sameDay) return `${DATE_MONTHS_EN[start.month]} ${start.day}, ${start.year}`;
    if (start.year === end.year && start.month === end.month) {
      return `${DATE_MONTHS_EN_SHORT[start.month]} ${start.day}${DATE_RANGE_DASH}${end.day}, ${start.year}`;
    }
    return `${DATE_MONTHS_EN_SHORT[start.month]} ${start.day}, ${start.year} ${DATE_RANGE_DASH} ${DATE_MONTHS_EN_SHORT[end.month]} ${end.day}, ${end.year}`;
  }
  if (sameDay) return `${start.day} ${DATE_MONTHS_RU[start.month]} ${start.year}`;
  if (start.year === end.year && start.month === end.month) {
    return `${start.day}${DATE_RANGE_DASH}${end.day} ${DATE_MONTHS_RU[start.month]} ${start.year}`;
  }
  return `${start.day} ${DATE_MONTHS_RU[start.month]} ${start.year} ${DATE_RANGE_DASH} ${end.day} ${DATE_MONTHS_RU[end.month]} ${end.year}`;
}

function isUpcomingOnDay(event, today) {
  if (!event || isCourse(event) || isArchive(event)) return false;
  if (!isAnnouncedCurrentEdition(event, { today })) return false;
  return !isPastOnDay(event, today);
}

function fieldUnverified(event, field) {
  return Boolean(event && (event.unverified_fields || []).includes(field));
}

function eventPlaceFact(event, lang) {
  if (!event) return "";
  if (event.format === "online") return lang === "en" ? "Online" : "Онлайн";
  const city = displayCity(event);
  const country = countryKey(event);
  if (city && country) return `${city}, ${country}`;
  return city || country || "";
}

function eventLanguageFact(event, lang) {
  const raw = String((event && event.language) || "").trim().toLowerCase();
  if (!raw) return "";
  const ru = {
    ru: "на русском",
    en: "на английском",
    ar: "на арабском",
    fr: "на французском",
    zh: "на китайском",
    "ru/en": "на русском и английском",
    "fr/en": "на французском и английском",
  };
  const en = {
    ru: "in Russian",
    en: "in English",
    ar: "in Arabic",
    fr: "in French",
    zh: "in Chinese",
    "ru/en": "in Russian and English",
    "fr/en": "in French and English",
  };
  const table = lang === "en" ? en : ru;
  return table[raw] || "";
}

function publishedPriceNote(note) {
  const text = publicPriceNote(note);
  if (!text) return "";
  if (/\d/.test(text) && /(usd|eur|rub|gbp|\$|€|₽|руб)/i.test(text)) return text;
  return "";
}

function eventPriceFact(event, lang) {
  if (!event) return "";
  if (event.price_type === "free" || (isCourse(event) && (event.cost_type === "free" || event.cost_type === "free_audit"))) {
    return lang === "en" ? "Free" : "Бесплатно";
  }
  if (fieldUnverified(event, "price_from") || event.price_type === "unknown") return "";
  if (event.price_from != null && event.price_from !== "") {
    return `${event.price_from} ${event.currency || ""}`.trim();
  }
  return publishedPriceNote(event.price_note);
}

function eventCleFact(event) {
  if (!event || event.cle_cpd !== true) return "";
  if (fieldUnverified(event, "cle_cpd")) return "";
  if (event.cle_cpd_hours != null && event.cle_cpd_hours !== "") return `CLE/CPD ${event.cle_cpd_hours}`;
  return "CLE/CPD";
}

function eventFactsLine(event, lang) {
  if (!event) return "";
  const date = isUndated(event) ? (lang === "en" ? "date TBA" : "дата уточняется") : formatEventDate(event, lang);
  const organizer = event.organizer && event.organizer.name ? String(event.organizer.name).trim() : "";
  const language = eventLanguageFact(event, lang);
  return [date, eventPlaceFact(event, lang), eventPriceFact(event, lang), eventCleFact(event), language, organizer]
    .filter(Boolean)
    .join(" · ");
}

const DATE_MONTHS_RU_SHORT = ["", "янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

function eventCardPlaceFact(event, lang) {
  if (!event) return "";
  if (event.format === "online") return lang === "en" ? "Online" : "Онлайн";
  const city = displayCity(event);
  if (event.format === "hybrid") {
    const hybrid = lang === "en" ? "Hybrid" : "Гибрид";
    return city ? `${hybrid} · ${city}` : hybrid;
  }
  return city || "";
}

function eventCardFactsLine(event, lang) {
  if (!event) return "";
  const organizer = event.organizer && event.organizer.name ? String(event.organizer.name).trim() : "";
  return [eventCardPlaceFact(event, lang), eventLanguageFact(event, lang), eventPriceFact(event, lang), eventCleFact(event), organizer]
    .filter(Boolean)
    .join(" · ");
}

function isHappeningNow(event, today) {
  if (!event || isUndated(event) || event.date_status === "cancelled") return false;
  const start = String(event.start_at || "").slice(0, 10);
  const end = String(event.end_at || event.start_at || "").slice(0, 10);
  const pivot = String(today || todayKey()).slice(0, 10);
  return Boolean(start && end && start < end && start <= pivot && pivot <= end);
}

function isRuLocalEvent(event) {
  if (!event) return false;
  if (String(event.country_code || event.country || "").toUpperCase() === "RU") return true;
  const language = String(event.language || "").trim().toLowerCase();
  return event.format === "online" && (language === "ru" || language.indexOf("ru/") === 0);
}

function cardDateParts(event, lang) {
  const uiLang = lang === "en" ? "en" : "ru";
  const months = uiLang === "en" ? DATE_MONTHS_EN_SHORT : DATE_MONTHS_RU_SHORT;
  if (!event || event.date_status === "tbd" || !event.start_at) {
    const month = String((event && event.estimated_month) || "");
    const monthNum = month.length === 7 ? Number(month.slice(5, 7)) : 0;
    const year = monthNum ? month.slice(0, 4) : "";
    const monthNames = uiLang === "en"
      ? ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
      : ["", "январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
    const planned = monthNum
      ? (uiLang === "en"
        ? `Planned for ${monthNames[monthNum]} ${year} (estimated from previous years), date TBA`
        : `Запланировано на ${monthNames[monthNum]} ${year} (ориентировочно, по прошлым годам), дата уточняется`)
      : "";
    return {
      datetime: "",
      day: "",
      month: monthNum ? months[monthNum] : "",
      until: "",
      estimated: monthNum ? (uiLang === "en" ? "estimated" : "ориентировочно") : "",
      tbd: monthNum ? "" : (uiLang === "en" ? "date TBA" : "дата уточняется"),
      full: planned || (uiLang === "en" ? "date TBA" : "дата уточняется"),
      planned,
    };
  }
  const start = parseDay(event.start_at);
  if (!start) {
    return { datetime: "", day: "", month: "", until: "", estimated: "", tbd: uiLang === "en" ? "date TBA" : "дата уточняется", full: "", planned: "" };
  }
  const end = parseDay(event.end_at) || start;
  const sameDay = start.year === end.year && start.month === end.month && start.day === end.day;
  const sameMonth = start.year === end.year && start.month === end.month;
  return {
    datetime: `${start.year}-${String(start.month).padStart(2, "0")}-${String(start.day).padStart(2, "0")}`,
    day: sameMonth && !sameDay ? `${start.day}-${end.day}` : String(start.day),
    month: months[start.month],
    until: sameMonth ? "" : (uiLang === "en" ? `until ${months[end.month]} ${end.day}, ${end.year}` : `до ${end.day} ${months[end.month]} ${end.year}`),
    tbd: "",
    estimated: "",
    planned: "",
    full: formatEventDate(event, lang),
  };
}

function monthGroupLabel(event, lang) {
  const start = String((event && event.start_at) || "");
  if (start.length < 7) return lang === "en" ? "Date TBA" : "Дата уточняется";
  const year = start.slice(0, 4);
  const monthNum = Number(start.slice(5, 7));
  const name = lang === "en" ? DATE_MONTHS_EN[monthNum] : ["", "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"][monthNum];
  return `${name} ${year}`;
}

function isPastEvent(event) {
  if (isArchive(event)) return true;
  if (isUndated(event)) return false;
  const pivot = String(event.end_at || event.start_at).slice(0, 10);
  return Boolean(pivot) && pivot < todayKey();
}

function countryKey(event) {
  const raw = String(event.country || "").trim();
  return COUNTRY_ALIASES[raw] || "";
}

function matchesCountry(event, country) {
  if (!country || country === "all") return true;
  return countryKey(event) === country;
}

function hasConfirmedCle(event) {
  if (!event || event.cle_cpd !== true) return false;
  const unverified = event.unverified_fields || [];
  return !unverified.includes("cle_cpd");
}

function matchesCle(event, cleOnly) {
  if (!cleOnly) return true;
  return Boolean(event && event.cle_cpd === true);
}

function matchesFree(event, freeOnly) {
  if (!freeOnly) return true;
  if (!event) return false;
  if (event.price_type === "free") return true;
  if (isCourse(event) && (event.cost_type === "free" || event.cost_type === "free_audit")) return true;
  return false;
}

function matchesFormat(event, format) {
  if (!format || format === "all") return true;
  const value = event.format;
  if (format === "online") return value === "online" || value === "hybrid";
  if (format === "offline") return value === "offline" || value === "hybrid";
  return true;
}

function matchesSpec(event, spec) {
  if (!spec || spec === "all") return true;
  return (event.specializations || []).includes(spec);
}

function normalizeSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/\s+/g, " ")
    .trim();
}

function eventSearchHaystack(event) {
  if (!event) return "";
  const organizer = event.organizer && event.organizer.name ? event.organizer.name : "";
  const city = event.city_display || event.city || "";
  return normalizeSearchText([event.title, organizer, city].filter(Boolean).join(" "));
}

function matchesSearch(event, query) {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return eventSearchHaystack(event).includes(needle);
}

function matchesCityName(event, city) {
  const needle = normalizeSearchText(city);
  if (!needle) return true;
  const value = normalizeSearchText((event && (event.city_display || event.city)) || "");
  return Boolean(value) && value === needle;
}

function countFacet(events, filters, facet, value) {
  const next = Object.assign({}, filters || {}, { [facet]: value });
  return (events || []).filter((event) => eventMatchesSiteFilters(event, next)).length;
}

function eventMatchesSiteFilters(event, filters) {
  const state = filters || {};
  if (!matchesSearch(event, state.query || "")) return false;
  if (!matchesCityName(event, state.city || "")) return false;
  if (!matchesSpec(event, state.spec || "all")) return false;
  if (!matchesCountry(event, state.country || "all")) return false;
  if (!matchesFormat(event, state.format || "all")) return false;
  if (!matchesCle(event, Boolean(state.cleOnly))) return false;
  if (!matchesFree(event, Boolean(state.freeOnly))) return false;
  if (!matchesPeriod(event, state.period || "all", state.today)) return false;
  if (!matchesLanguage(event, state.language || "all")) return false;
  if ((state.eventType || "all") === "hackathon" && !isHackathon(event)) return false;
  return true;
}

const GENERIC_PRICE_NOTES = {
  бесплатно: "price.free",
  free: "price.free",
  "цена уточняется": "price.tbd",
  "price to be confirmed": "price.tbd",
  "цена не проверена": "price.unverified",
  "price not verified": "price.unverified",
  "цена на официальной странице не указана": "price.unlisted",
  "price is not listed on the official page": "price.unlisted",
  "по запросу": "price.onRequest",
  "on request": "price.onRequest",
  "\u26A0\uFE0F уточняется: стоимость участия на официальной странице 2027 не указана": "price.tbd",
  "\u26A0\uFE0F to be confirmed: 2027 attendance fee is not listed on the official page": "price.tbd",
  "\u26A0\uFE0F уточняется: стоимость участия на странице не указана": "price.unlisted",
  "\u26A0\uFE0F to be confirmed: attendance fee is not listed on the page": "price.unlisted",
  "\u26A0\uFE0F уточняется: участие по заявке (apply to attend), стоимость на странице не указана": "price.apply",
  "\u26A0\uFE0F to be confirmed: apply to attend, fee is not listed on the page": "price.apply",
};

function genericPriceNoteKey(note) {
  const value = String(note || "")
    .replaceAll(WARNING_MARK, "")
    .trim()
    .toLowerCase()
    .replaceAll("ё", "е");
  if (!value) return "";
  if (GENERIC_PRICE_NOTES[String(note || "").trim().toLowerCase()]) {
    return GENERIC_PRICE_NOTES[String(note || "").trim().toLowerCase()];
  }
  if (GENERIC_PRICE_NOTES[value]) return GENERIC_PRICE_NOTES[value];
  if (/^от\s+\d[\d\s]*\s*(руб|usd|eur|₽|\$)/i.test(value)) return "price.from";
  return "";
}

function publicPriceNote(note) {
  return stripWarningMarks(note).replace(/\s+/g, " ").trim();
}

function addDaysKey(dayKey, days) {
  const match = String(dayKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function weekEndKey(dayKey) {
  const match = String(dayKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const weekday = date.getUTCDay();
  const toSunday = weekday === 0 ? 0 : 7 - weekday;
  return addDaysKey(dayKey, toSunday);
}

function matchesPeriod(event, period, today) {
  if (!period || period === "all") return true;
  if (isUndated(event)) return false;
  const start = String(event.start_at || "").slice(0, 10);
  if (!start) return false;
  const pivot = today || todayKey();
  if (start < pivot) return false;
  if (period === "week") return start <= weekEndKey(pivot);
  if (period === "month") return start <= addDaysKey(pivot, 29);
  return true;
}

function sharedSpecialization(left, right) {
  const other = new Set(right.specializations || []);
  return (left.specializations || []).some((item) => other.has(item));
}

function isPastOnDay(event, today) {
  if (isArchive(event)) return true;
  if (isUndated(event)) return false;
  const pivot = String(event.end_at || event.start_at).slice(0, 10);
  return Boolean(pivot) && pivot < (today || todayKey());
}

function findRelatedEvent(source, events, options) {
  if (!source || !Array.isArray(events)) return null;
  const hiddenIds = (options && options.hiddenIds) || [];
  const language = (options && options.language) || "all";
  const today = (options && options.today) || todayKey();
  const candidates = events.filter((event) => {
    if (!event || event.id === source.id) return false;
    if (hiddenIds.includes(event.id)) return false;
    if (isArchive(event) || isPastOnDay(event, today) || isUndated(event)) return false;
    if (!matchesLanguage(event, language)) return false;
    if (String(event.start_at || "").slice(0, 10) < today) return false;
    return sharedSpecialization(source, event);
  });
  candidates.sort((a, b) => {
    const byDate = String(a.start_at || "").localeCompare(String(b.start_at || ""));
    if (byDate) return byDate;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  return candidates[0] || null;
}

function materialTypeKey(item) {
  const raw = String((item && item.type) || "").trim().toLowerCase();
  if (raw) return raw;
  const blob = `${(item && item.title) || ""} ${(item && item.url) || ""}`.toLowerCase();
  if (/(youtube|rutube|vimeo|video|запись)/.test(blob)) return "video";
  if (/(slide|presentation|презентац|\.ppt)/.test(blob)) return "presentation";
  if (/(interview|интервью)/.test(blob)) return "interview";
  if (/(press|сми)/.test(blob)) return "press";
  if (/(article|статья)/.test(blob)) return "article";
  return "summary";
}

function sortUpcoming(events) {
  const dated = [];
  const undated = [];
  for (const event of events) {
    if (isUndated(event)) undated.push(event);
    else dated.push(event);
  }
  dated.sort((a, b) => String(a.start_at || "").localeCompare(String(b.start_at || "")));
  undated.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ru"));
  return { dated, undated };
}

function sortArchive(events) {
  return [...events].sort((a, b) => String(b.start_at || "").localeCompare(String(a.start_at || "")));
}

function sortCourses(courses) {
  return [...courses].sort((a, b) => {
    const byAdded = String(b.added_at || "").localeCompare(String(a.added_at || ""));
    if (byAdded) return byAdded;
    return String(a.title || "").localeCompare(String(b.title || ""), "en");
  });
}

function isNewCourse(course, today) {
  const added = String((course && course.added_at) || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(added)) return false;
  const pivot = today || todayKey();
  const oldest = addDaysKey(pivot, -30);
  return Boolean(oldest) && added >= oldest && added <= pivot;
}

function normalizeUiLang(value) {
  const raw = String(value || "").trim().toLowerCase();
  return raw === "ru" || raw === "en" ? raw : "";
}

const REMOTE_LANGUAGE_RE = /^[a-z]{2}(\/[a-z]{2})?$/i;
const REMOTE_MAX_BYTES = 3 * 1024 * 1024;
const REMOTE_STRING_FIELDS = [
  "id",
  "title",
  "source_url",
  "summary_short",
  "summary_ru",
  "summary_en",
  "city",
  "country",
  "language",
  "duration_text",
  "organizer_type",
  "checked_at",
  "added_at",
  "start_at",
  "end_at",
  "price_note",
];

function isOptionalString(value) {
  return value == null || typeof value === "string";
}

function isValidRemoteEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return false;
  if (typeof event.id !== "string" || !event.id.trim()) return false;
  if (typeof event.title !== "string" || !event.title.trim()) return false;
  if (typeof event.source_url !== "string" || !safeHttpUrl(event.source_url)) return false;
  if (event.language != null && event.language !== "") {
    if (typeof event.language !== "string" || !REMOTE_LANGUAGE_RE.test(event.language.trim())) return false;
  }
  if (event.post_materials != null && !Array.isArray(event.post_materials)) return false;
  if (event.tags != null && !Array.isArray(event.tags)) return false;
  if (event.independent_reviews != null && !Array.isArray(event.independent_reviews)) return false;
  if (event.specializations != null && !Array.isArray(event.specializations)) return false;
  for (const field of REMOTE_STRING_FIELDS) {
    if (!isOptionalString(event[field])) return false;
  }
  if (event.cle_cpd_hours != null && typeof event.cle_cpd_hours !== "number") return false;
  if (event.organizer != null) {
    if (typeof event.organizer !== "object" || Array.isArray(event.organizer)) return false;
    if (!isOptionalString(event.organizer.name)) return false;
    if (event.organizer.url != null && event.organizer.url !== "" && !safeHttpUrl(event.organizer.url)) return false;
  }
  if (Array.isArray(event.post_materials)) {
    for (const item of event.post_materials) {
      if (!item || typeof item !== "object") return false;
      if (item.url != null && !safeHttpUrl(item.url)) return false;
      if (!isOptionalString(item.title) || !isOptionalString(item.language)) return false;
    }
  }
  return true;
}

function isValidEventsPayload(payload) {
  return Boolean(payload && Array.isArray(payload.events) && payload.events.length > 0);
}

function isValidRemotePayload(payload) {
  if (!isValidEventsPayload(payload)) return false;
  if (payload.schema_version && payload.schema_version !== "1.0") return false;
  if (!payload.generated_at || !Number.isFinite(payloadGeneratedAtMs(payload))) return false;
  if (payload.courses != null && !Array.isArray(payload.courses)) return false;
  if (!payload.events.every(isValidRemoteEvent)) return false;
  if (Array.isArray(payload.courses) && payload.courses.some((course) => !isValidRemoteEvent(course))) {
    return false;
  }
  return true;
}

function payloadCourses(payload) {
  return payload && Array.isArray(payload.courses) ? payload.courses : [];
}

function payloadGeneratedAtMs(payload) {
  const value = Date.parse(String((payload && payload.generated_at) || ""));
  return Number.isFinite(value) ? value : NaN;
}

function isRemoteNotOlder(remote, bundled) {
  const remoteAt = payloadGeneratedAtMs(remote);
  const bundledAt = payloadGeneratedAtMs(bundled);
  if (!Number.isFinite(remoteAt) || !Number.isFinite(bundledAt)) return false;
  return remoteAt >= bundledAt;
}

function isFreshRemoteCache(payload, bundled) {
  return isValidRemotePayload(payload) && isRemoteNotOlder(payload, bundled);
}

const FORCE_UNANNOUNCED_IDS = ["evt_manual_singapore_convention_week_2027"];

function announcementOptions(options) {
  const next = Object.assign({}, options || {});
  if (!next.forceUnannouncedIds) next.forceUnannouncedIds = FORCE_UNANNOUNCED_IDS.slice();
  return next;
}

function announcementForcedHidden(event, hiddenIds) {
  const ids = hiddenIds || FORCE_UNANNOUNCED_IDS;
  return Boolean(event && ids.includes(event.id) && event.announcement_confirmed !== true);
}

function hasMaterialLinks(event) {
  if (!event) return false;
  if (event.has_past_materials === true) return true;
  if (Array.isArray(event.post_materials) && event.post_materials.length) return true;
  if (Array.isArray(event.independent_reviews) && event.independent_reviews.length) return true;
  return false;
}

function isPastEditionWithMaterials(event, today) {
  if (!event || isCourse(event)) return false;
  if (!hasMaterialLinks(event)) return false;
  if (isArchive(event)) return true;
  return isPastOnDay(event, today || todayKey());
}

function isAnnouncedCurrentEdition(event, options) {
  if (!event) return false;
  if (isCourse(event)) return true;
  const opts = announcementOptions(options);
  const today = opts.today || todayKey();
  if (isPastEditionWithMaterials(event, today)) return true;
  if (isArchive(event)) return true;
  if (announcementForcedHidden(event, opts.forceUnannouncedIds)) return false;
  if (event.announcement_confirmed === true) return true;
  if (event.announcement_confirmed === false) return false;
  if (event.date_status === "confirmed" && event.start_at) return true;
  if ((event.date_status === "cancelled" || event.date_status === "postponed") && event.start_at) return true;
  return false;
}

function announcementExclusionReason(event, options) {
  const opts = announcementOptions(options);
  if (isAnnouncedCurrentEdition(event, opts)) return "";
  if (event && event.announcement_confirmed === false) return "announcement_confirmed=false";
  if (announcementForcedHidden(event, opts.forceUnannouncedIds)) {
    return "strict unannounced until official confirmation";
  }
  if (event && (event.date_status === "tbd" || !event.start_at)) {
    return "tbd without announcement_confirmed=true";
  }
  return "current edition is not announced";
}

function filterAnnouncedEvents(events, options) {
  const opts = announcementOptions(options);
  const today = opts.today || todayKey();
  const catalog = { events: events || [], byId: indexEventsById(events || []) };
  return (events || []).filter((event) => {
    if (fuseShouldRemove(event, today, catalog) && !isPastEditionWithMaterials(event, today)) return false;
    return isAnnouncedCurrentEdition(event, opts);
  });
}

function courseGroupKey(course) {
  const code = countryKey(course);
  if (!code || code === "INT") return "INT";
  return code;
}

function groupCourses(courses, uiLang) {
  const lang = uiLang === "en" ? "en" : "ru";
  const primary = lang === "ru" ? "RU" : "US";
  const buckets = {};
  for (const course of sortCourses(courses || [])) {
    const key = courseGroupKey(course);
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push(course);
  }
  const others = Object.keys(buckets)
    .filter((code) => code !== primary && code !== "INT")
    .sort((a, b) => a.localeCompare(b, lang));
  const order = [];
  if (buckets[primary]) order.push(primary);
  order.push(...others);
  if (buckets.INT) order.push("INT");
  return order.map((code) => ({ code, courses: buckets[code] }));
}

function indexEventsById(events) {
  const map = {};
  for (const event of events || []) {
    if (event && event.id) map[event.id] = event;
  }
  return map;
}

function estimatedMonthKey(event, catalog) {
  if (!event) return "";
  const byId = (catalog && catalog.byId) || indexEventsById((catalog && catalog.events) || []);
  const prevId = event.previous_edition_id;
  const prev = prevId && byId[prevId] ? byId[prevId] : null;
  if (prev && prev.start_at) {
    const month = String(prev.start_at).slice(5, 7);
    const year = String(event.title || "").match(/\b(20\d{2})\b/);
    const useYear = year ? year[1] : String(Number(String(prev.start_at).slice(0, 4)) + 1);
    if (/^\d{2}$/.test(month)) return `${useYear}-${month}`;
  }
  const series = event.series_id;
  if (series) {
    const pool = ((catalog && catalog.events) || Object.values(byId)).filter((item) => {
      return item && item.id !== event.id && item.series_id === series && item.start_at;
    });
    pool.sort((a, b) => String(b.start_at || "").localeCompare(String(a.start_at || "")));
    if (pool[0] && pool[0].start_at) {
      const month = String(pool[0].start_at).slice(5, 7);
      const year = String(event.title || "").match(/\b(20\d{2})\b/);
      const useYear = year ? year[1] : String(Number(String(pool[0].start_at).slice(0, 4)) + 1);
      if (/^\d{2}$/.test(month)) return `${useYear}-${month}`;
    }
  }
  return "";
}

function monthKeyHasPassed(monthKey, today) {
  const match = String(monthKey || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return false;
  const pivot = String(today || todayKey()).slice(0, 7);
  return `${match[1]}-${match[2]}` < pivot;
}

function fuseShouldRemove(event, today, catalog) {
  if (!event || isCourse(event) || isArchive(event)) return false;
  if (isPastEditionWithMaterials(event, today) || hasMaterialLinks(event)) return false;
  if (!isUndated(event)) return false;
  const month = estimatedMonthKey(event, catalog);
  if (!month) return false;
  return monthKeyHasPassed(month, today);
}

function cityLooksLikeCountry(event) {
  const city = String((event && event.city) || "").trim();
  if (!city) return false;
  const country = countryKey(event);
  const aliases = {
    "United States": "US",
    USA: "US",
    Russia: "RU",
    Canada: "CA",
    "United Kingdom": "GB",
  };
  if (aliases[city] && (!country || aliases[city] === country)) return true;
  if (country && city.toUpperCase() === country) return true;
  return false;
}

function displayCity(event) {
  if (!event || event.format === "online") return "";
  if (cityLooksLikeCountry(event)) return "";
  const unverified = event.unverified_fields || [];
  if (unverified.includes("city")) return "";
  return String(event.city || "").trim();
}

function citySlug(city) {
  const raw = String(city || "").trim().toLowerCase();
  if (!raw) return "";
  const map = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
    и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
    с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
    ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };
  let out = "";
  for (const ch of raw) {
    if (map[ch] != null) out += map[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else out += "-";
  }
  return out.replace(/-+/g, "-").replace(/^-|-$/g, "");
}

const PUBLIC_DROP_FIELDS = [
  "notes",
  "verification",
  "quality_score",
  "unverified_note",
  "discovered_via",
  "organizer_link_verified",
  "source_kind",
];

const AGGREGATOR_HOSTS = [
  "legaltechevents.com",
  "zakon.ru",
  "shortread.ru",
  "legal500.com",
  "chinalawandpractice.com",
  "lawctopus.com",
  "scconline.com",
  "lexpert.ca",
  "iastem.org",
  "conferenceindex.org",
  "conferencealerts.info",
  "researchfora.com",
  "allinternationalconference.com",
  "icaih-etltc.org",
];
const MEDIA_HOSTS = ["youtube.com", "youtu.be", "vk.com", "rutube.ru", "vimeo.com"];

function urlHost(url) {
  try {
    return new URL(String(url || "")).hostname.toLowerCase();
  } catch (_err) {
    return "";
  }
}

function hostMatches(host, list) {
  return list.some((item) => host === item || host.endsWith("." + item));
}

function isBlockedPublicHost(url) {
  const host = urlHost(url);
  return Boolean(host) && (hostMatches(host, AGGREGATOR_HOSTS) || hostMatches(host, MEDIA_HOSTS));
}

function hasPublicOrganizerLink(event) {
  if (!event) return false;
  if (event.organizer_link_verified === false) return false;
  if (isBlockedPublicHost(event.source_url)) return false;
  return true;
}

function publicOrganizer(organizer) {
  if (!organizer || typeof organizer !== "object" || Array.isArray(organizer)) return organizer;
  const copy = { ...organizer };
  delete copy.contact_email;
  return copy;
}

function keepHttpUrl(value) {
  return safeHttpUrl(value) ? String(value).trim() : "";
}

function sanitizePublicUrls(record) {
  const copy = { ...record };
  for (const field of ["source_url", "stream_url", "partner_url", "announcement_url"]) {
    if (copy[field] != null && copy[field] !== "") copy[field] = keepHttpUrl(copy[field]) || null;
  }
  if (copy.organizer && typeof copy.organizer === "object") {
    copy.organizer = { ...copy.organizer };
    if (copy.organizer.url) copy.organizer.url = keepHttpUrl(copy.organizer.url) || null;
  }
  for (const field of ["post_materials", "independent_reviews"]) {
    if (!Array.isArray(copy[field])) continue;
    copy[field] = copy[field]
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const next = { ...item };
        if (next.url) next.url = keepHttpUrl(next.url);
        return next.url ? next : null;
      })
      .filter(Boolean);
  }
  return copy;
}

function toPublicRecord(record) {
  if (!record || typeof record !== "object") return record;
  const copy = sanitizePublicUrls(record);
  for (const field of PUBLIC_DROP_FIELDS) delete copy[field];
  if (copy.organizer) copy.organizer = publicOrganizer(copy.organizer);
  if (copy.price_note != null) copy.price_note = publicPriceNote(copy.price_note);
  return copy;
}

function toPublicPayload(payload, options) {
  const today = (options && options.today) || String((payload && payload.generated_at) || "").slice(0, 10);
  const catalogEvents = (payload && payload.events) || [];
  const catalog = { events: catalogEvents, byId: indexEventsById(catalogEvents) };
  const events = filterAnnouncedEvents(catalogEvents, { ...(options || {}), today })
    .filter(hasPublicOrganizerLink)
    .map((event) => {
      const copy = toPublicRecord(event);
      copy.estimated_month = isUndated(event) ? estimatedMonthKey(event, catalog) : "";
      return copy;
    })
    .filter((event) => Boolean(safeHttpUrl(event.source_url)));
  const courses = (payloadCourses(payload) || [])
    .map(toPublicRecord)
    .filter((event) => Boolean(safeHttpUrl(event.source_url)));
  return {
    schema_version: payload.schema_version || "1.0",
    generated_at: payload.generated_at,
    events,
    courses,
  };
}

function parseDay(value) {
  const raw = String(value || "").slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: match[1], month: Number(match[2]), day: Number(match[3]) };
}

function escapeHtmlKeepDash(text) {
  return stripWarningMarks(text)
    .replaceAll("\u2014", "-")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function usefulSummary(event, uiLang) {
  const lang = uiLang === "en" ? "en" : "ru";
  const localized = lang === "en" ? event.summary_en : event.summary_ru;
  const summary = plainText(localized || event.summary_short || "").trim();
  const title = plainText(event.title || "").trim();
  if (!summary || summary === title) return "";
  return summary;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    SPECIALIZATIONS,
    COUNTRY_ALIASES,
    isAnnouncedCurrentEdition,
    filterAnnouncedEvents,
    matchesFree,
    toPublicPayload,
    isValidRemotePayload,
  };
}
