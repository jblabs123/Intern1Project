/*
 * overlap.js
 * Pure scheduling logic: turns each city's local working hours into UTC
 * intervals for one day, intersects them and suggests meeting slots.
 * No DOM access, so it runs in Node for the unit tests.
 */
(function (root, factory) {
  const tz = typeof module === "object" && module.exports ? require("./timezone.js") : root.TZ;
  const api = factory(tz);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Overlap = api;
})(typeof self !== "undefined" ? self : this, function (TZ) {
  "use strict";

  const { MINUTE, zonedTimeToUtc, parseDateKey, parseHHMM } = TZ;

  /** Validate one city's working hours. Returns an error string or null. */
  function validateHours(start, end) {
    const s = parseHHMM(start);
    const e = parseHHMM(end);
    if (s === null && e === null) return "Enter a start and an end time.";
    if (s === null) return "Enter a start time.";
    if (e === null) return "Enter an end time.";
    if (s === e) return "Start and end can't be the same time.";
    return null;
  }

  /** True when the range wraps past midnight (e.g. 22:00 to 06:00). */
  function isOvernight(start, end) {
    return parseHHMM(end) < parseHHMM(start);
  }

  /** The 24-hour window (UTC ms) of a calendar date in the viewing zone. */
  function dayWindow(dateKey, viewZone) {
    const { year, month, day } = parseDateKey(dateKey);
    return {
      start: zonedTimeToUtc(year, month, day, 0, 0, viewZone),
      end: zonedTimeToUtc(year, month, day + 1, 0, 0, viewZone),
    };
  }

  /**
   * A city's working intervals (UTC ms) clipped to the window. The city's
   * local calendar can be a day ahead of or behind the viewer's, and an
   * overnight shift starts the day before, so nearby local days are checked.
   */
  function workingIntervals(city, dateKey, window) {
    const s = parseHHMM(city.start);
    const e = parseHHMM(city.end);
    const overnight = e < s;
    const { year, month, day } = parseDateKey(dateKey);
    const out = [];
    for (let d = -2; d <= 2; d++) {
      const from = zonedTimeToUtc(year, month, day + d, 0, s, city.timeZone);
      const to = zonedTimeToUtc(year, month, day + d + (overnight ? 1 : 0), 0, e, city.timeZone);
      const a = Math.max(from, window.start);
      const b = Math.min(to, window.end);
      if (b > a) out.push({ start: a, end: b });
    }
    return mergeIntervals(out);
  }

  function mergeIntervals(list) {
    const sorted = list.slice().sort((x, y) => x.start - y.start);
    const out = [];
    for (const iv of sorted) {
      const last = out[out.length - 1];
      if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
      else out.push({ start: iv.start, end: iv.end });
    }
    return out;
  }

  function intersect(a, b) {
    const out = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      const start = Math.max(a[i].start, b[j].start);
      const end = Math.min(a[i].end, b[j].end);
      if (end > start) out.push({ start, end });
      if (a[i].end < b[j].end) i++;
      else j++;
    }
    return out;
  }

  /**
   * Suggest meeting slots of `durationMin` inside the overlap ranges.
   * Each range gives its earliest slot first, then later back-to-back slots,
   * up to `limit` in total. Slots ending before `notBefore` are skipped.
   */
  function suggestSlots(overlaps, durationMin, opts) {
    const limit = (opts && opts.limit) || 4;
    const notBefore = (opts && opts.notBefore) || -Infinity;
    const len = durationMin * MINUTE;
    const step = 15 * MINUTE;
    const perRange = overlaps.map((iv) => {
      const slots = [];
      // Start at the range start, or the next quarter hour after "now".
      let t = iv.start;
      if (notBefore > t) t = Math.ceil(notBefore / step) * step;
      for (; t + len <= iv.end; t += len) slots.push({ start: t, end: t + len });
      return slots;
    });
    // Round-robin so every range is represented before adding more from one.
    const out = [];
    for (let k = 0; out.length < limit; k++) {
      let added = false;
      for (const slots of perRange) {
        if (slots[k] && out.length < limit) {
          out.push(slots[k]);
          added = true;
        }
      }
      if (!added) break;
    }
    return out.sort((x, y) => x.start - y.start);
  }

  /**
   * Compute everything the UI needs for one day.
   * cities: [{ id, name, timeZone, start: "HH:MM", end: "HH:MM" }]
   */
  function computeDay({ cities, dateKey, viewZone, durationMin, now }) {
    const window = dayWindow(dateKey, viewZone);
    const errors = {};
    const rows = [];
    for (const city of cities) {
      const err = validateHours(city.start, city.end);
      if (err) {
        errors[city.id] = err;
        rows.push({ city, intervals: [] });
      } else {
        rows.push({ city, intervals: workingIntervals(city, dateKey, window) });
      }
    }

    const valid = rows.filter((r) => !errors[r.city.id]);
    let overlaps = [];
    if (valid.length >= 2) {
      overlaps = valid.reduce((acc, r) => intersect(acc, r.intervals), [window]);
    }
    const overlapMinutes = overlaps.reduce((sum, iv) => sum + (iv.end - iv.start) / MINUTE, 0);
    const longest = overlaps.reduce((m, iv) => Math.max(m, (iv.end - iv.start) / MINUTE), 0);
    const slots = suggestSlots(overlaps, durationMin, { notBefore: now });
    const allSlots = slots.length ? slots : suggestSlots(overlaps, durationMin);

    return {
      window,
      rows,
      errors,
      overlaps,
      overlapMinutes,
      longestOverlap: longest,
      fitsDuration: longest >= durationMin,
      slots: allSlots,
      slotsArePast: !slots.length && allSlots.length > 0,
      enoughCities: valid.length >= 2,
    };
  }

  return {
    validateHours,
    isOvernight,
    dayWindow,
    workingIntervals,
    mergeIntervals,
    intersect,
    suggestSlots,
    computeDay,
  };
});
