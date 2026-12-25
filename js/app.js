/*
 * app.js
 * UI layer: state, rendering and event handling. Time maths lives in
 * timezone.js and overlap.js; this file only turns results into DOM.
 */
(function () {
  "use strict";

  const { CITIES, cityNameFromZone, allTimeZones } = window.Cities;
  const MAX_CITIES = 6;
  const HOUR = 60 * 60 * 1000;
  const LOCAL_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const SAMPLE = [
    { name: "Manila", country: "Philippines", timeZone: "Asia/Manila", start: "09:00", end: "18:00" },
    { name: "Dubai", country: "United Arab Emirates", timeZone: "Asia/Dubai", start: "09:00", end: "18:00" },
    { name: "London", country: "United Kingdom", timeZone: "Europe/London", start: "09:00", end: "17:00" },
  ];

  // ---------- State ----------
  let nextId = 1;
  const state = {
    cities: [],
    durationMin: 60,
    viewZone: LOCAL_ZONE,
    dateKey: TZ.dateKeyInZone(Date.now(), LOCAL_ZONE),
    followToday: true, // keep the date on "today" until the user picks another
  };

  const $ = (sel, el) => (el || document).querySelector(sel);
  const els = {
    yourZone: $("#your-zone"),
    form: $("#add-city-form"),
    cityInput: $("#city-input"),
    cityOptions: $("#city-options"),
    addMsg: $("#add-city-msg"),
    dateInput: $("#date-input"),
    todayBtn: $("#today-btn"),
    viewZone: $("#view-zone"),
    durationGroup: $("#duration-group"),
    cityList: $("#city-list"),
    cityCount: $("#city-count"),
    citiesEmpty: $("#cities-empty"),
    resetBtn: $("#reset-btn"),
    timeline: $("#timeline"),
    timelineCaption: $("#timeline-caption"),
    results: $("#results"),
    template: $("#city-template"),
  };

  function makeCity(c) {
    return {
      id: nextId++,
      name: c.name || cityNameFromZone(c.timeZone),
      country: c.country || regionOf(c.timeZone),
      timeZone: c.timeZone,
      start: c.start || "09:00",
      end: c.end || "17:00",
    };
  }

  function regionOf(timeZone) {
    const curated = CITIES.find((c) => c.timeZone === timeZone);
    if (curated) return curated.country;
    return timeZone.includes("/") ? timeZone.split("/")[0].replace(/_/g, " ") : "";
  }

  // ---------- Init ----------
  function init() {
    const fromUrl = Store.fromUrl(location.search);
    const saved = Store.load();
    const source = fromUrl && fromUrl.cities.length ? fromUrl : saved;

    const cities = (source ? source.cities : SAMPLE).filter((c) => c && TZ.isValidTimeZone(c.timeZone));
    // If every saved city is unknown to this browser, fall back to the sample.
    const usable = cities.length || !source || !source.cities.length ? cities : SAMPLE;
    state.cities = usable.slice(0, MAX_CITIES).map(makeCity);
    if (source && source.durationMin) state.durationMin = source.durationMin;
    if (source && source.viewZone && TZ.isValidTimeZone(source.viewZone)) state.viewZone = source.viewZone;
    if (fromUrl && fromUrl.date) {
      state.dateKey = fromUrl.date;
      state.followToday = false;
    } else {
      state.dateKey = TZ.dateKeyInZone(Date.now(), state.viewZone);
    }

    els.yourZone.textContent = `Your time zone: ${LOCAL_ZONE.replace(/_/g, " ")}`;
    fillCityOptions();
    bindEvents();
    $(`#dur-${state.durationMin}`).checked = true;

    renderCities();
    renderAll();
    startClock();
  }

  function fillCityOptions() {
    const frag = document.createDocumentFragment();
    const seen = new Set();
    for (const c of CITIES) {
      const opt = document.createElement("option");
      opt.value = `${c.name}, ${c.country}`;
      frag.appendChild(opt);
      seen.add(c.timeZone);
    }
    for (const z of allTimeZones()) {
      if (seen.has(z)) continue;
      const opt = document.createElement("option");
      opt.value = z;
      frag.appendChild(opt);
    }
    els.cityOptions.appendChild(frag);
  }

  // ---------- Events ----------
  function bindEvents() {
    els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      addCityFromInput();
    });

    els.dateInput.addEventListener("change", () => {
      if (!els.dateInput.value) return; // ignore half-typed dates
      state.dateKey = els.dateInput.value;
      state.followToday = state.dateKey === TZ.dateKeyInZone(Date.now(), state.viewZone);
      renderAll();
    });

    els.todayBtn.addEventListener("click", () => {
      state.followToday = true;
      state.dateKey = TZ.dateKeyInZone(Date.now(), state.viewZone);
      renderAll();
    });

    els.viewZone.addEventListener("change", () => {
      state.viewZone = els.viewZone.value;
      if (state.followToday) state.dateKey = TZ.dateKeyInZone(Date.now(), state.viewZone);
      persist();
      renderAll();
    });

    els.durationGroup.addEventListener("change", (e) => {
      if (e.target.name !== "duration") return;
      state.durationMin = Number(e.target.value);
      persist();
      renderAll();
    });

    els.resetBtn.addEventListener("click", () => {
      state.cities = SAMPLE.map(makeCity);
      state.viewZone = LOCAL_ZONE;
      state.durationMin = 60;
      $("#dur-60").checked = true;
      state.followToday = true;
      state.dateKey = TZ.dateKeyInZone(Date.now(), state.viewZone);
      setAddMsg("Sample cities restored.", false);
      persist();
      renderCities();
      renderAll();
    });

    // One listener for every city card (inputs and remove buttons).
    els.cityList.addEventListener("input", onCityInput);
    els.cityList.addEventListener("change", onCityInput);
    els.cityList.addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-btn");
      if (btn) removeCity(Number(btn.closest(".city-card").dataset.id));
    });

    els.results.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-copy]");
      if (btn) copyText(btn.dataset.copy, btn);
    });
  }

  function onCityInput(e) {
    const card = e.target.closest(".city-card");
    if (!card) return;
    const city = state.cities.find((c) => c.id === Number(card.dataset.id));
    if (!city) return;
    if (e.target.classList.contains("start-input")) city.start = e.target.value;
    else if (e.target.classList.contains("end-input")) city.end = e.target.value;
    else return;
    persist();
    renderAll();
  }

  // ---------- Add / remove ----------
  function resolveCity(query) {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const byLabel = CITIES.find((c) => `${c.name}, ${c.country}`.toLowerCase() === q);
    if (byLabel) return byLabel;
    const byName = CITIES.find((c) => c.name.toLowerCase() === q);
    if (byName) return byName;
    const zones = allTimeZones();
    const zq = q.replace(/\s+/g, "_");
    const zone = zones.find((z) => z.toLowerCase() === zq)
      || zones.find((z) => z.split("/").pop().toLowerCase() === zq);
    if (zone) return { timeZone: zone };
    if (TZ.isValidTimeZone(query.trim())) return { timeZone: query.trim() }; // e.g. "UTC"
    return null;
  }

  function addCityFromInput() {
    const value = els.cityInput.value;
    if (!value.trim()) return setAddMsg("Type a city name or an IANA time zone first.", true);
    if (state.cities.length >= MAX_CITIES) return setAddMsg(`You can compare up to ${MAX_CITIES} cities. Remove one first.`, true);
    const found = resolveCity(value);
    if (!found) return setAddMsg(`Couldn't find "${value.trim()}". Pick a suggestion from the list or use an IANA zone like Europe/Paris.`, true);
    const city = makeCity(found);
    if (state.cities.some((c) => c.name === city.name && c.timeZone === city.timeZone)) {
      return setAddMsg(`${city.name} is already on the list.`, true);
    }
    state.cities.push(city);
    els.cityInput.value = "";
    setAddMsg(`Added ${city.name}.`, false);
    persist();
    renderCities();
    renderAll();
  }

  function removeCity(id) {
    const index = state.cities.findIndex((c) => c.id === id);
    if (index < 0) return;
    const [removed] = state.cities.splice(index, 1);
    persist();
    renderCities();
    renderAll();
    setAddMsg(`Removed ${removed.name}.`, false);
    // Keep keyboard focus somewhere sensible.
    const cards = els.cityList.querySelectorAll(".remove-btn");
    (cards[Math.min(index, cards.length - 1)] || els.cityInput).focus();
  }

  function setAddMsg(text, isError) {
    els.addMsg.textContent = text;
    els.addMsg.classList.toggle("is-error", !!isError);
    els.cityInput.setAttribute("aria-invalid", isError ? "true" : "false");
  }

  function persist() {
    Store.save(state);
  }

  // ---------- Rendering ----------
  function renderCities() {
    els.cityList.textContent = "";
    for (const city of state.cities) {
      const node = els.template.content.firstElementChild.cloneNode(true);
      node.dataset.id = city.id;
      $(".city-name", node).textContent = city.name;
      $(".city-zone", node).textContent = [city.country, city.timeZone].filter(Boolean).join(" · ");
      const remove = $(".remove-btn", node);
      remove.setAttribute("aria-label", `Remove ${city.name}`);
      remove.title = `Remove ${city.name}`;
      const start = $(".start-input", node);
      const end = $(".end-input", node);
      start.value = city.start;
      end.value = city.end;
      start.setAttribute("aria-label", `${city.name} working hours start`);
      end.setAttribute("aria-label", `${city.name} working hours end`);
      els.cityList.appendChild(node);
    }
    els.cityCount.textContent = state.cities.length ? `(${state.cities.length}/${MAX_CITIES})` : "";
    els.citiesEmpty.hidden = state.cities.length > 0;
    updateClocks();
  }

  function renderViewZoneOptions() {
    const options = [{ value: LOCAL_ZONE, label: `Your time zone (${LOCAL_ZONE.replace(/_/g, " ")})` }];
    for (const c of state.cities) {
      if (!options.some((o) => o.value === c.timeZone)) {
        options.push({ value: c.timeZone, label: `${c.name} (${c.timeZone.replace(/_/g, " ")})` });
      }
    }
    if (!options.some((o) => o.value === state.viewZone)) {
      state.viewZone = LOCAL_ZONE;
      if (state.followToday) state.dateKey = TZ.dateKeyInZone(Date.now(), state.viewZone);
    }
    els.viewZone.textContent = "";
    for (const o of options) {
      const opt = document.createElement("option");
      opt.value = o.value;
      opt.textContent = o.label;
      els.viewZone.appendChild(opt);
    }
    els.viewZone.value = state.viewZone;
  }

  let lastResult = null;

  function renderAll() {
    renderViewZoneOptions();
    els.dateInput.value = state.dateKey;
    const result = Overlap.computeDay({
      cities: state.cities,
      dateKey: state.dateKey,
      viewZone: state.viewZone,
      durationMin: state.durationMin,
      now: Date.now(),
    });
    lastResult = result;
    renderCardStates(result);
    renderTimeline(result);
    renderResults(result);
  }

  function renderCardStates(result) {
    for (const card of els.cityList.children) {
      const city = state.cities.find((c) => c.id === Number(card.dataset.id));
      if (!city) continue;
      const err = result.errors[city.id];
      card.classList.toggle("is-invalid", !!err);
      $(".error-msg", card).textContent = err || "";
      for (const input of card.querySelectorAll("input[type=time]")) {
        input.setAttribute("aria-invalid", err ? "true" : "false");
      }
      const note = $(".hours-note", card);
      const overnight = !err && Overlap.isOvernight(city.start, city.end);
      note.hidden = !overnight;
      note.textContent = overnight ? "Overnight: ends the next day." : "";
    }
  }

  function pct(t, w) {
    return ((t - w.start) / (w.end - w.start)) * 100;
  }

  function renderTimeline(result) {
    const w = result.window;
    const tl = els.timeline;
    tl.textContent = "";
    const zoneLabel = state.viewZone === LOCAL_ZONE ? "your time zone" : state.viewZone.replace(/_/g, " ");
    els.timelineCaption.textContent =
      `${TZ.formatDate(w.start, state.viewZone, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, midnight to midnight in ${zoneLabel}. Small numbers under each bar are that city's local hour.`;

    if (!state.cities.length) {
      tl.setAttribute("aria-label", "Timeline is empty. Add cities to see working hours.");
      tl.innerHTML = '<p class="timeline-empty">Add cities to see their working hours here.</p>';
      return;
    }

    const hours = Math.round((w.end - w.start) / HOUR); // 23, 24 or 25 on DST days
    tl.style.setProperty("--rows", state.cities.length);

    // Axis (viewing zone hours)
    tl.appendChild(el("div", "tl-corner"));
    const axis = el("div", "tl-axis");
    for (let h = 0; h <= hours; h++) {
      const t = w.start + h * HOUR;
      const tick = el("span", "tl-tick" + (h % 3 === 0 ? " major" : ""));
      tick.style.left = pct(t, w) + "%";
      if (h % 3 === 0 && h < hours) {
        tick.dataset.label = hourLabel(t, state.viewZone);
      }
      axis.appendChild(tick);
    }
    tl.appendChild(axis);

    // Rows
    result.rows.forEach((row, i) => {
      const city = row.city;
      const label = el("div", "tl-label");
      label.style.gridRow = String(i + 2);
      label.innerHTML = `<span class="tl-name"></span><span class="tl-sub"></span>`;
      label.firstChild.textContent = city.name;
      label.lastChild.textContent = TZ.formatOffset(TZ.getOffsetMinutes(w.start + 12 * HOUR, city.timeZone));
      tl.appendChild(label);

      const track = el("div", "tl-track");
      track.style.gridRow = String(i + 2);
      if (result.errors[city.id]) {
        const msg = el("span", "tl-invalid");
        msg.textContent = "Check working hours";
        track.appendChild(msg);
      }
      for (const iv of row.intervals) {
        const bar = el("span", "tl-bar");
        bar.style.left = pct(iv.start, w) + "%";
        bar.style.width = (pct(iv.end, w) - pct(iv.start, w)) + "%";
        bar.title = `${city.name}: ${TZ.formatTime(iv.start, city.timeZone)} – ${TZ.formatTime(iv.end, city.timeZone)} local`;
        track.appendChild(bar);
      }
      for (let h = 0; h < hours; h += 3) {
        const t = w.start + h * HOUR;
        const lt = el("span", "tl-local");
        lt.style.left = pct(t, w) + "%";
        lt.textContent = String(TZ.getZonedParts(t, city.timeZone).hour);
        track.appendChild(lt);
      }
      tl.appendChild(track);
    });

    // Overlay: overlap bands and "now" line spanning all rows
    const overlay = el("div", "tl-overlay");
    overlay.style.gridRow = `2 / span ${state.cities.length}`;
    for (const iv of result.overlaps) {
      const band = el("span", "tl-overlap");
      band.style.left = pct(iv.start, w) + "%";
      band.style.width = (pct(iv.end, w) - pct(iv.start, w)) + "%";
      overlay.appendChild(band);
    }
    const now = Date.now();
    if (now >= w.start && now < w.end) {
      const line = el("span", "tl-now");
      line.style.left = pct(now, w) + "%";
      overlay.appendChild(line);
    }
    tl.appendChild(overlay);

    tl.setAttribute("aria-label", timelineSummary(result));
  }

  function timelineSummary(result) {
    const parts = result.rows.map((r) => {
      if (result.errors[r.city.id]) return `${r.city.name}: working hours need fixing`;
      return `${r.city.name} works ${r.city.start} to ${r.city.end} local time`;
    });
    const overlap = result.overlaps.length
      ? `Everyone is available ${result.overlaps.map((iv) => rangeText(iv, state.viewZone)).join(" and ")}.`
      : "There is no time when everyone is available.";
    return `Timeline. ${parts.join(". ")}. ${overlap}`;
  }

  function renderResults(result) {
    const box = els.results;
    box.textContent = "";
    const viewName = zoneName(state.viewZone);
    const dateText = TZ.formatDate(result.window.start, state.viewZone, { weekday: "long", month: "long", day: "numeric" });

    const errNames = state.cities.filter((c) => result.errors[c.id]).map((c) => c.name);
    if (errNames.length) {
      box.appendChild(notice("warn", `Fix the working hours for ${listText(errNames)} to include ${errNames.length > 1 ? "them" : "it"} in the results.`));
    }

    if (!result.enoughCities) {
      box.appendChild(notice("info", "Add at least two cities with valid working hours to find a common meeting time."));
      return;
    }

    if (!result.overlaps.length) {
      const n = notice("none", "");
      n.innerHTML = `<strong>No common working time on ${escapeHtml(dateText)}.</strong> These working hours never line up for everyone. Try widening someone's hours, removing a city, or picking another date.`;
      box.appendChild(n);
      box.appendChild(shareRow());
      return;
    }

    // Summary
    const summary = el("div", "summary");
    summary.innerHTML =
      `<p class="summary-big">${escapeHtml(durationText(result.overlapMinutes))} <span>of shared working time</span></p>` +
      `<p class="summary-sub">${escapeHtml(dateText)} · shown in ${escapeHtml(viewName)}</p>`;
    const ranges = el("ul", "ranges");
    for (const iv of result.overlaps) {
      const li = el("li");
      li.textContent = `${rangeText(iv, state.viewZone)} (${durationText((iv.end - iv.start) / 60000)})`;
      ranges.appendChild(li);
    }
    summary.appendChild(ranges);
    box.appendChild(summary);

    if (!result.fitsDuration) {
      box.appendChild(notice("warn",
        `The longest shared window is ${durationText(result.longestOverlap)}, shorter than a ${state.durationMin}-minute meeting. Choose a shorter meeting or widen someone's hours.`));
      box.appendChild(shareRow());
      return;
    }
    if (result.slotsArePast) {
      box.appendChild(notice("info", "Today's shared times have already passed. They're listed below for reference; pick tomorrow's date to plan ahead."));
    }

    const list = el("ol", "slots");
    result.slots.forEach((slot, i) => list.appendChild(slotCard(slot, i === 0)));
    box.appendChild(list);
    box.appendChild(shareRow());
  }

  function slotCard(slot, best) {
    const li = el("li", "slot" + (best ? " slot-best" : ""));
    const head = el("div", "slot-head");
    const title = el("p", "slot-title");
    title.textContent = `${TZ.formatTime(slot.start, state.viewZone)} – ${TZ.formatTime(slot.end, state.viewZone)}`;
    const sub = el("p", "slot-sub");
    sub.textContent = `${TZ.formatDate(slot.start, state.viewZone)} · ${zoneName(state.viewZone)}${best ? " · Earliest option" : ""}`;
    head.append(title, sub);

    const table = el("table", "slot-table");
    table.innerHTML = '<caption class="visually-hidden">Local times for this slot</caption><thead><tr><th scope="col">City</th><th scope="col">Local time</th></tr></thead>';
    const body = el("tbody");
    const lines = [];
    for (const c of state.cities) {
      const tr = el("tr");
      const th = el("th");
      th.scope = "row";
      th.textContent = c.name;
      const td = el("td");
      const range = `${TZ.formatTime(slot.start, c.timeZone)} – ${TZ.formatTime(slot.end, c.timeZone)}`;
      const day = TZ.formatDate(slot.start, c.timeZone);
      td.innerHTML = `${escapeHtml(range)} <span class="muted">${escapeHtml(day)}</span>`;
      tr.append(th, td);
      body.appendChild(tr);
      lines.push(`• ${c.name}: ${range} (${day})`);
    }
    table.appendChild(body);

    const text = `Proposed meeting (${state.durationMin} min)\n${lines.join("\n")}`;
    const copy = el("button", "btn btn-ghost btn-small");
    copy.type = "button";
    copy.dataset.copy = text;
    copy.textContent = "Copy summary";
    copy.setAttribute("aria-label", `Copy summary for ${title.textContent}`);

    li.append(head, table, copy);
    return li;
  }

  function shareRow() {
    const row = el("div", "share-row");
    const btn = el("button", "btn btn-ghost btn-small");
    btn.type = "button";
    btn.textContent = "Copy share link";
    const base = location.protocol === "file:" ? location.href.split("?")[0] : location.origin + location.pathname;
    btn.dataset.copy = Store.toUrl(state, base) + `&date=${state.dateKey}`;
    row.appendChild(btn);
    return row;
  }

  // ---------- Live clocks ----------
  function updateClocks() {
    const now = Date.now();
    const myDate = TZ.dateKeyInZone(now, LOCAL_ZONE);
    for (const card of els.cityList.children) {
      const city = state.cities.find((c) => c.id === Number(card.dataset.id));
      if (!city) continue;
      const time = $(".clock-time", card);
      time.textContent = TZ.formatTime(now, city.timeZone, { second: "2-digit" });
      time.dateTime = new Date(now).toISOString();
      const key = TZ.dateKeyInZone(now, city.timeZone);
      const rel = key === myDate ? "" : key > myDate ? " (tomorrow)" : " (yesterday)";
      $(".clock-date", card).textContent = TZ.formatDate(now, city.timeZone) + rel;
      const offset = TZ.getOffsetMinutes(now, city.timeZone);
      const abbr = TZ.zoneAbbreviation(now, city.timeZone);
      const off = TZ.formatOffset(offset);
      $(".clock-offset", card).textContent = abbr && !/^GMT|^UTC/.test(abbr) ? `${abbr}, ${off}` : off;
      $(".dst-tag", card).hidden = !isDst(now, city.timeZone);
    }
  }

  function isDst(ms, timeZone) {
    const year = TZ.getZonedParts(ms, timeZone).year;
    const jan = TZ.getOffsetMinutes(Date.UTC(year, 0, 1), timeZone);
    const jul = TZ.getOffsetMinutes(Date.UTC(year, 6, 1), timeZone);
    return jan !== jul && TZ.getOffsetMinutes(ms, timeZone) === Math.max(jan, jul);
  }

  function startClock() {
    let lastMinute = Math.floor(Date.now() / 60000);
    const tick = () => {
      updateClocks();
      const minute = Math.floor(Date.now() / 60000);
      if (minute !== lastMinute) {
        lastMinute = minute;
        const today = TZ.dateKeyInZone(Date.now(), state.viewZone);
        if (state.followToday && today !== state.dateKey) state.dateKey = today; // midnight rollover
        renderAll(); // moves the "now" line and drops passed slots
      }
      // Re-align to the next whole second so clocks never drift.
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
  }

  // ---------- Helpers ----------
  function el(tag, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function notice(kind, text) {
    const p = el("p", `notice notice-${kind}`);
    p.textContent = text;
    return p;
  }

  function hourLabel(ms, timeZone) {
    return new Intl.DateTimeFormat(undefined, { timeZone, hour: "numeric" }).format(new Date(ms));
  }

  function rangeText(iv, timeZone) {
    return `${TZ.formatTime(iv.start, timeZone)} – ${TZ.formatTime(iv.end, timeZone)}`;
  }

  function durationText(minutes) {
    const m = Math.round(minutes);
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (!h) return `${r} min`;
    return r ? `${h} h ${r} min` : `${h} h`;
  }

  function zoneName(timeZone) {
    if (timeZone === LOCAL_ZONE) return "your time zone";
    const city = state.cities.find((c) => c.timeZone === timeZone);
    return city ? `${city.name} time` : timeZone.replace(/_/g, " ");
  }

  function listText(items) {
    if (items.length < 2) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  async function copyText(text, btn) {
    const original = btn.textContent;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      // Fallback for file:// pages and older browsers.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      ta.remove();
    }
    btn.textContent = ok ? "Copied!" : "Copy failed";
    btn.classList.add("is-done");
    setTimeout(() => {
      btn.textContent = original;
      btn.classList.remove("is-done");
    }, 1800);
  }

  // Expose for debugging in the console.
  window.overlapApp = { state, get result() { return lastResult; } };

  init();
})();
