/*
 * storage.js
 * Save and restore the user's setup (LocalStorage), and read/write a share
 * link (?c=Asia/Manila@09:00-18:00|London@...&d=60) so a setup can be sent
 * to someone else.
 */
(function (root) {
  "use strict";

  const KEY = "overlap-finder:v1";

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && Array.isArray(data.cities) ? data : null;
    } catch (e) {
      return null; // private mode, blocked storage or bad JSON
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        cities: state.cities.map(({ name, country, timeZone, start, end }) => ({ name, country, timeZone, start, end })),
        durationMin: state.durationMin,
        viewZone: state.viewZone,
      }));
    } catch (e) { /* storage full or unavailable: the app still works */ }
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  }

  /** Parse the share link in the current URL, or return null. */
  function fromUrl(search) {
    const params = new URLSearchParams(search);
    const c = params.get("c");
    if (!c) return null;
    const cities = [];
    for (const item of c.split("|")) {
      // Name~Zone@HH:MM-HH:MM  (name is optional)
      const m = /^(?:(.+?)~)?([^@]+)@(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(item);
      if (m) cities.push({ name: m[1] || null, timeZone: m[2], start: m[3], end: m[4] });
    }
    const d = Number(params.get("d"));
    return {
      cities,
      durationMin: [30, 45, 60].includes(d) ? d : null,
      viewZone: params.get("v") || null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || "") ? params.get("date") : null,
    };
  }

  /** Build a share link for the current setup. */
  function toUrl(state, base) {
    const c = state.cities.map((x) => `${x.name}~${x.timeZone}@${x.start}-${x.end}`).join("|");
    const params = new URLSearchParams({ c, d: String(state.durationMin), v: state.viewZone });
    return `${base}?${params.toString()}`;
  }

  root.Store = { load, save, clear, fromUrl, toUrl };
})(typeof self !== "undefined" ? self : this);
