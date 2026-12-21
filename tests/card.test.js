const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const file = require("../hacs.json").filename;
const model = require("../dist/" + file);
const sample = (date = "2032-01-07", settings = {}) =>
  model(
    { latitude: 0, longitude: 0, time_zone: "UTC", ...settings },
    new Date(date),
  );

test("packaging and offline runtime", () => {
  assert.equal(file, "ha-sunrise-seasons-card.js");
  assert.doesNotMatch(
    fs.readFileSync("dist/" + file, "utf8"),
    /fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:|localStorage|document\.cookie|eval\s*\(/i,
  );
});
test("rolling year and summaries", () => {
  const p = sample();
  assert.equal(p.rows.length, 366);
  assert.equal(sample("2033-01-07").rows.length, 365);
  assert.equal(p.rows.at(-1).date, "2033-01-06");
  assert.equal(p.summary.length, 6);
  assert.equal(p.daysUntil, 73);
  assert.ok(p.rows.every((r) => p.localDate(r.instant) === r.date));
  for (const [i, fn] of [
    [2, Math.min],
    [3, Math.max],
  ]) {
    const m = fn(...p.rows.map((r) => r.minutes));
    assert.equal(
      p.summary[i].value,
      p.hhmm(p.rows.find((r) => r.minutes === m).instant),
    );
  }
});
test("equinox sunrise and seasonal turnover", () => {
  const p = sample("2032-03-20");
  assert.ok(Math.abs(p.rows[0].minutes - 364) < 2);
  assert.equal(p.daysUntil, 0);
  assert.equal(sample(p.next.instant + 1).next.name, "Summer solstice");
  assert.equal(
    sample("2032-03-20", { latitude: -1 }).next.name,
    "Autumn equinox",
  );
});
test("local dates and both daylight saving transitions", () => {
  const p = sample("2032-01-01", { time_zone: "America/New_York" });
  assert.equal(p.today, "2031-12-31");
  const jumps = p.rows.slice(1).map((r, i) => r.minutes - p.rows[i].minutes);
  assert.ok(jumps.some((x) => x > 59) && jumps.some((x) => x < -59));
  const east = sample("2032-01-01", {
    time_zone: "Pacific/Kiritimati",
    longitude: -180,
  });
  assert.ok(east.rows.every((r) => east.localDate(r.instant) === r.date));
});
test("invalid settings fail closed and elevation advances sunrise", () => {
  assert.throws(() => model({}));
  assert.throws(() => sample(undefined, { latitude: 85 }));
  assert.throws(() => sample(undefined, { time_zone: "invalid" }));
  assert.ok(
    sample(undefined, { elevation: 100 }).rows[0].minutes <
      sample().rows[0].minutes,
  );
});

test("show local season start time on the event day, then resume counting", () => {
  const uk = { latitude: 51, time_zone: "Europe/London" };
  const before = sample("2026-12-20T23:59Z", uk);
  assert.equal(before.summary[5].value, "1");
  const today = sample("2026-12-21T00:00Z", uk);
  assert.equal(today.summary[5].value, "Winter begins today at 20:50");
  const after = sample(Math.ceil(today.next.instant), uk);
  assert.equal(after.summary[5].value, "89");
  assert.equal(after.next.season, "Spring");
});

test("use the local date and hemisphere for same-day wording", () => {
  const south = sample("2026-12-21T18:00Z", {
    latitude: -33, longitude: 151, time_zone: "Australia/Sydney",
  });
  assert.equal(south.today, "2026-12-22");
  assert.equal(south.summary[5].value, "Summer begins today at 07:50");
});
