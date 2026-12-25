// Run with: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const TZ = require("../js/timezone.js");
const Overlap = require("../js/overlap.js");

const H = 60 * 60 * 1000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 16);

test("zonedTimeToUtc handles fixed-offset zones", () => {
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 12, 26, 9, 0, "Asia/Manila")), "2026-12-26T01:00");
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 12, 26, 9, 0, "Asia/Kolkata")), "2026-12-26T03:30");
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 12, 26, 9, 0, "Asia/Kathmandu")), "2026-12-26T03:15");
});

test("zonedTimeToUtc follows daylight saving (New York)", () => {
  // Winter: EST (UTC-5). Summer: EDT (UTC-4).
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 1, 15, 9, 0, "America/New_York")), "2026-01-15T14:00");
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 7, 15, 9, 0, "America/New_York")), "2026-07-15T13:00");
});

test("zonedTimeToUtc on DST transition days", () => {
  // US spring forward 2026-03-08: 02:30 does not exist, resolves to 03:30 EDT.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 3, 8, 2, 30, "America/New_York")), "2026-03-08T07:30");
  // US fall back 2026-11-01: 01:30 happens twice, first one (EDT) is used.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 11, 1, 1, 30, "America/New_York")), "2026-11-01T05:30");
  // Southern hemisphere: Sydney is UTC+11 in January, UTC+10 in July.
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 1, 10, 9, 0, "Australia/Sydney")), "2026-01-09T22:00");
  assert.equal(iso(TZ.zonedTimeToUtc(2026, 7, 10, 9, 0, "Australia/Sydney")), "2026-07-09T23:00");
});

test("day window is 23 or 25 hours on DST days", () => {
  const spring = Overlap.dayWindow("2026-03-29", "Europe/London");
  const fall = Overlap.dayWindow("2026-10-25", "Europe/London");
  const normal = Overlap.dayWindow("2026-06-01", "Europe/London");
  assert.equal((spring.end - spring.start) / H, 23);
  assert.equal((fall.end - fall.start) / H, 25);
  assert.equal((normal.end - normal.start) / H, 24);
});

test("validateHours", () => {
  assert.equal(Overlap.validateHours("09:00", "17:00"), null);
  assert.equal(Overlap.validateHours("22:00", "06:00"), null); // overnight is allowed
  assert.match(Overlap.validateHours("09:00", "09:00"), /same/);
  assert.match(Overlap.validateHours("", "17:00"), /start/);
  assert.match(Overlap.validateHours("09:00", ""), /end/);
  assert.match(Overlap.validateHours("", ""), /start and an end/);
});

const city = (id, timeZone, start, end) => ({ id, name: timeZone, timeZone, start, end });

test("finds the overlap for Manila, Dubai and London (winter)", () => {
  const r = Overlap.computeDay({
    cities: [
      city(1, "Asia/Manila", "09:00", "18:00"),
      city(2, "Asia/Dubai", "09:00", "18:00"),
      city(3, "Europe/London", "09:00", "17:00"),
    ],
    dateKey: "2026-12-28",
    viewZone: "UTC",
    durationMin: 60,
  });
  assert.equal(r.overlaps.length, 1);
  assert.equal(iso(r.overlaps[0].start), "2026-12-28T09:00");
  assert.equal(iso(r.overlaps[0].end), "2026-12-28T10:00");
  assert.equal(r.overlapMinutes, 60);
  assert.equal(r.slots.length, 1);
  assert.equal(iso(r.slots[0].start), "2026-12-28T09:00");
});

test("London overlap grows by an hour in summer (BST)", () => {
  const r = Overlap.computeDay({
    cities: [city(1, "Asia/Manila", "09:00", "18:00"), city(3, "Europe/London", "09:00", "17:00")],
    dateKey: "2026-07-01",
    viewZone: "UTC",
    durationMin: 60,
  });
  // Manila 01:00-10:00 UTC; London BST 08:00-16:00 UTC -> 08:00-10:00.
  assert.equal(r.overlapMinutes, 120);
});

test("reports no overlap when hours never line up", () => {
  const r = Overlap.computeDay({
    cities: [city(1, "Asia/Manila", "09:00", "17:00"), city(2, "America/New_York", "09:00", "17:00")],
    dateKey: "2026-12-28",
    viewZone: "Asia/Manila",
    durationMin: 30,
  });
  assert.equal(r.enoughCities, true);
  assert.equal(r.overlaps.length, 0);
  assert.equal(r.slots.length, 0);
});

test("overnight shifts overlap across midnight", () => {
  // New York night shift 20:00-04:00 EST = 01:00-09:00 UTC; Manila 09:00-18:00 = 01:00-10:00 UTC.
  const r = Overlap.computeDay({
    cities: [city(1, "Asia/Manila", "09:00", "18:00"), city(2, "America/New_York", "20:00", "04:00")],
    dateKey: "2026-12-28",
    viewZone: "UTC",
    durationMin: 60,
  });
  assert.equal(r.overlapMinutes, 8 * 60);
});

test("overlap shorter than the meeting length is flagged", () => {
  const r = Overlap.computeDay({
    cities: [city(1, "Asia/Manila", "09:00", "18:00"), city(2, "Europe/London", "09:30", "17:00")],
    dateKey: "2026-12-28",
    viewZone: "UTC",
    durationMin: 45,
  });
  assert.equal(r.longestOverlap, 30);
  assert.equal(r.fitsDuration, false);
  assert.equal(r.slots.length, 0);
});

test("invalid cities are left out but reported", () => {
  const r = Overlap.computeDay({
    cities: [
      city(1, "Asia/Manila", "09:00", "18:00"),
      city(2, "Europe/London", "09:00", "09:00"),
      city(3, "Asia/Tokyo", "09:00", "18:00"),
    ],
    dateKey: "2026-12-28",
    viewZone: "UTC",
    durationMin: 60,
  });
  assert.ok(r.errors[2]);
  assert.equal(r.enoughCities, true);
  assert.equal(r.overlapMinutes, 8 * 60); // Manila and Tokyo only
});

test("suggestSlots skips times that have passed and spreads across ranges", () => {
  const base = Date.UTC(2026, 11, 28, 0, 0);
  const overlaps = [
    { start: base + 1 * H, end: base + 4 * H },
    { start: base + 10 * H, end: base + 12 * H },
  ];
  const slots = Overlap.suggestSlots(overlaps, 60, { limit: 3, notBefore: base + 1.5 * H });
  assert.deepEqual(slots.map((s) => iso(s.start)), [
    "2026-12-28T01:30", "2026-12-28T02:30", "2026-12-28T10:00",
  ]);
});

test("needs two valid cities", () => {
  const r = Overlap.computeDay({
    cities: [city(1, "Asia/Manila", "09:00", "18:00")],
    dateKey: "2026-12-28",
    viewZone: "UTC",
    durationMin: 60,
  });
  assert.equal(r.enoughCities, false);
});
