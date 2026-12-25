/*
 * timezone.js
 * Time-zone helpers built only on the browser's Intl API (no hard-coded UTC
 * offsets). Works in the browser (window.TZ) and in Node (module.exports) so
 * the logic can be unit tested.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TZ = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MINUTE = 60 * 1000;
  const partsFormatters = new Map();

  /** Cached formatter that returns numeric date/time parts for a zone. */
  function partsFormatter(timeZone) {
    let f = partsFormatters.get(timeZone);
    if (!f) {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      partsFormatters.set(timeZone, f);
    }
    return f;
  }

  /** True if the runtime knows this IANA time-zone identifier. */
  function isValidTimeZone(timeZone) {
    try {
      partsFormatter(timeZone);
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Wall-clock parts of a UTC instant (ms) in the given zone. */
  function getZonedParts(ms, timeZone) {
    const out = {};
    for (const p of partsFormatter(timeZone).formatToParts(new Date(ms))) {
      if (p.type !== "literal") out[p.type] = Number(p.value);
    }
    if (out.hour === 24) out.hour = 0; // older engines
    return out; // { year, month, day, hour, minute, second }
  }

  /** Offset of the zone from UTC at an instant, in minutes (e.g. +480). */
  function getOffsetMinutes(ms, timeZone) {
    const p = getZonedParts(ms, timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const truncated = Math.floor(ms / 1000) * 1000;
    return Math.round((asUtc - truncated) / MINUTE);
  }

  /**
   * UTC instant (ms) of a wall-clock time in a zone. Months are 1-12.
   * Overflowing values (minute 1500, day 0, ...) roll over like Date.UTC.
   * Times inside a DST "spring forward" gap resolve to the later offset;
   * repeated times in a "fall back" hour resolve to the first occurrence.
   */
  function zonedTimeToUtc(year, month, day, hour, minute, timeZone) {
    const guess = Date.UTC(year, month - 1, day, hour, minute);
    const off1 = getOffsetMinutes(guess, timeZone);
    let ms = guess - off1 * MINUTE;
    const off2 = getOffsetMinutes(ms, timeZone);
    if (off2 !== off1) {
      const alt = guess - off2 * MINUTE;
      // Keep whichever candidate actually reads back as the requested time.
      ms = getOffsetMinutes(alt, timeZone) === off2 ? alt : ms;
    }
    return ms;
  }

  /** Calendar date ("YYYY-MM-DD") of an instant in a zone. */
  function dateKeyInZone(ms, timeZone) {
    const p = getZonedParts(ms, timeZone);
    return [p.year, pad(p.month), pad(p.day)].join("-");
  }

  /** Parse "YYYY-MM-DD" into { year, month, day }. */
  function parseDateKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return { year, month, day };
  }

  /** Parse "HH:MM" into minutes after midnight, or null if invalid. */
  function parseHHMM(value) {
    if (typeof value !== "string") return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    return h * 60 + min;
  }

  /** Short label for the zone at an instant, e.g. "GMT+8" or "EST". */
  function zoneAbbreviation(ms, timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(new Date(ms));
    const name = parts.find((p) => p.type === "timeZoneName");
    return name ? name.value : "";
  }

  /** "UTC+5:30" style label from an offset in minutes. */
  function formatOffset(minutes) {
    const sign = minutes < 0 ? "-" : "+";
    const abs = Math.abs(minutes);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return "UTC" + sign + h + (m ? ":" + pad(m) : "");
  }

  function formatTime(ms, timeZone, opts) {
    return new Intl.DateTimeFormat(undefined, Object.assign({
      timeZone,
      hour: "numeric",
      minute: "2-digit",
    }, opts || {})).format(new Date(ms));
  }

  function formatDate(ms, timeZone, opts) {
    return new Intl.DateTimeFormat(undefined, Object.assign({
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    }, opts || {})).format(new Date(ms));
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  return {
    MINUTE,
    isValidTimeZone,
    getZonedParts,
    getOffsetMinutes,
    zonedTimeToUtc,
    dateKeyInZone,
    parseDateKey,
    parseHHMM,
    zoneAbbreviation,
    formatOffset,
    formatTime,
    formatDate,
    pad,
  };
});
