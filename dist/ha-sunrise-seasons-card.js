(() => {
  /* Local NOAA/Meeus calculations. No network, device control or annual tables. */
  function createSunriseSeasons(config, now = new Date()) {
    const DAY = 86400000,
      RAD = Math.PI / 180,
      zone = config.time_zone;
    const latitude = Number(config.latitude),
      longitude = Number(config.longitude);
    const elevation = Math.max(0, Number(config.elevation) || 0);
    if (
      !zone ||
      typeof config.latitude !== "number" ||
      typeof config.longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) >= 66 ||
      Math.abs(longitude) > 180
    ) {
      throw new Error("A valid non-polar Home Assistant location is required.");
    }
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const calendar = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const localDate = (value) => {
      const p = Object.fromEntries(
        calendar.formatToParts(new Date(value)).map((p) => [p.type, p.value]),
      );
      return `${p.year}-${p.month}-${p.day}`;
    };
    const dateText = (value, timeZone = zone) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone,
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(value));
    const timeParts = (value) =>
      Object.fromEntries(
        clock.formatToParts(new Date(value)).map((p) => [p.type, p.value]),
      );
    const localMinutes = (value) => {
      const p = timeParts(value);
      return Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60;
    };
    const hhmm = (value) => {
      const p = timeParts(value);
      return `${p.hour}:${p.minute}`;
    };
    const zoneName = (value) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        timeZoneName: "short",
      })
        .formatToParts(new Date(value))
        .find((p) => p.type === "timeZoneName")
        .value.replace(/^GMT[+-]0$/, "GMT");
    const sin = (a) => Math.sin(a * RAD),
      cos = (a) => Math.cos(a * RAD),
      tan = (a) => Math.tan(a * RAD);
    const normalize = (a) => ((a % 360) + 360) % 360;
    function sunTerms(julianDay) {
      const t = (julianDay - 2451545) / 36525;
      const l = normalize(280.46646 + t * (36000.76983 + t * 0.0003032));
      const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
      const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
      const c =
        sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
        sin(2 * m) * (0.019993 - 0.000101 * t) +
        sin(3 * m) * 0.000289;
      const omega = 125.04 - 1934.136 * t;
      const apparent = l + c - 0.00569 - 0.00478 * sin(omega);
      const obliquity =
        23 +
        (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) /
          60 +
        0.00256 * cos(omega);
      const declination = Math.asin(sin(obliquity) * sin(apparent)) / RAD;
      const y = tan(obliquity / 2) ** 2;
      const equation =
        (4 / RAD) *
        (y * sin(2 * l) -
          2 * e * sin(m) +
          4 * e * y * sin(m) * cos(2 * l) -
          0.5 * y * y * sin(4 * l) -
          1.25 * e * e * sin(2 * m));
      return { declination, equation };
    }
    function sunrise(day) {
      // Upper limb at the standard refracted horizon, plus observer horizon dip.
      const dip = Math.acos(6356900 / (6356900 + elevation)) / RAD;
      const zenith = 90.8333333333 + dip;
      const jd = day / DAY + 2440587.5;
      let minutes = 360 - 4 * longitude;
      for (let i = 0; i < 4; i++) {
        const s = sunTerms(jd + minutes / 1440);
        const q =
          (cos(zenith) - sin(latitude) * sin(s.declination)) /
          (cos(latitude) * cos(s.declination));
        if (q < -1 || q > 1) return null;
        const hourAngle = Math.acos(q) / RAD;
        minutes = 720 - 4 * (longitude + hourAngle) - s.equation;
      }
      return day + minutes * 60000;
    }
    function deltaT(year) {
      if (year < 2005) {
        const t = year - 2000;
        return (
          63.86 +
          0.3345 * t -
          0.060374 * t ** 2 +
          0.0017275 * t ** 3 +
          0.000651814 * t ** 4 +
          0.00002373599 * t ** 5
        );
      }
      if (year < 2050) {
        const t = year - 2000;
        return 62.92 + 0.32217 * t + 0.005589 * t * t;
      }
      const u = (year - 1820) / 100;
      return -20 + 32 * u * u - (year < 2150 ? 0.5628 * (2150 - year) : 0);
    }
    const coefficients = [
      [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
      [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
      [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
      [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
    ];
    const periodic = [
      [485, 324.96, 1934.136],
      [203, 337.23, 32964.467],
      [199, 342.08, 20.186],
      [182, 27.85, 445267.112],
      [156, 73.14, 45036.886],
      [136, 171.52, 22518.443],
      [77, 222.54, 65928.934],
      [74, 296.72, 3034.906],
      [70, 243.58, 9037.513],
      [58, 119.81, 33718.147],
      [52, 297.17, 150.678],
      [50, 21.02, 2281.226],
      [45, 247.54, 29929.562],
      [44, 325.15, 31555.956],
      [29, 60.93, 4443.417],
      [18, 155.12, 67555.328],
      [17, 288.79, 4562.452],
      [16, 198.04, 62894.029],
      [14, 199.76, 31436.921],
      [12, 95.39, 14577.848],
      [12, 287.11, 31931.756],
      [12, 320.81, 34777.259],
      [9, 227.73, 1222.114],
      [8, 15.45, 16859.074],
    ];
    const names = ["Spring", "Summer", "Autumn", "Winter"];
    const events = [
      "Spring equinox",
      "Summer solstice",
      "Autumn equinox",
      "Winter solstice",
    ];
    const colors = ["#dcfce7", "#fef9c3", "#ffedd5", "#dbeafe"];
    function seasons(year) {
      // Meeus chapter 27: JDE is terrestrial time; convert to UTC using delta T.
      const y = (year - 2000) / 1000;
      return coefficients.map((a, index) => {
        const jde0 = a.reduceRight(
          (total, coefficient) => total * y + coefficient,
          0,
        );
        const t = (jde0 - 2451545) / 36525,
          w = 35999.373 * t - 2.47;
        const correction = periodic.reduce(
          (sum, [a, b, c]) => sum + a * cos(b + c * t),
          0,
        );
        const jde =
          jde0 +
          (0.00001 * correction) / (1 + 0.0334 * cos(w) + 0.0007 * cos(2 * w));
        const instant =
          (jde - 2440587.5) * DAY -
          deltaT(year + (index * 3 + 2.5) / 12) * 1000;
        if (latitude < 0) index = (index + 2) % 4;
        const x =
          Date.parse(localDate(instant) + "T00:00Z") +
          localMinutes(instant) * 60000;
        return {
          instant,
          x,
          season: names[index],
          name: events[index],
          color: colors[index],
        };
      });
    }
    const today = localDate(now),
      start = Date.parse(`${today}T00:00:00Z`);
    const first = new Date(start),
      year = first.getUTCFullYear(),
      month = first.getUTCMonth();
    // Calendar anniversary, clamping 29 February to 28 February if necessary.
    const lastDay = new Date(Date.UTC(year + 1, month + 1, 0)).getUTCDate();
    const end = Date.UTC(
      year + 1,
      month,
      Math.min(first.getUTCDate(), lastDay),
    );
    const days = Math.round((end - start) / DAY);
    const rows = Array.from({ length: days }, (_, i) => {
      const day = start + i * DAY,
        instant =
          [day, day - DAY, day + DAY]
            .map(sunrise)
            .find(
              (t) =>
                t !== null &&
                localDate(t) === new Date(day).toISOString().slice(0, 10),
            ) ?? null;
      return {
        date: new Date(day).toISOString().slice(0, 10),
        x: day,
        instant,
        minutes: instant === null ? null : localMinutes(instant),
      };
    });
    const valid = rows.filter((r) => r.minutes !== null);
    if (valid.length !== rows.length)
      throw new Error(
        "No sunrise occurs on one or more days at this location.",
      );
    const earliest = valid.reduce((a, b) => (b.minutes < a.minutes ? b : a));
    const latest = valid.reduce((a, b) => (b.minutes > a.minutes ? b : a));
    const boundaries = [year - 1, year, year + 1, year + 2]
      .flatMap(seasons)
      .sort((a, b) => a.instant - b.instant);
    const next = boundaries.find((s) => s.instant > now.getTime());
    const daysUntil = Math.round(
      (Date.parse(`${localDate(next.instant)}T00:00:00Z`) - start) / DAY,
    );
    const summary = [
      {
        title: "Today's sunrise",
        value: hhmm(rows[0].instant),
        detail: `${dateText(rows[0].instant)} · ${zoneName(rows[0].instant)}`,
      },
      {
        title: "Tomorrow's sunrise",
        value: hhmm(rows[1].instant),
        detail: `${dateText(rows[1].instant)} · ${zoneName(rows[1].instant)}`,
      },
      {
        title: "Earliest sunrise",
        value: hhmm(earliest.instant),
        detail: `${dateText(earliest.instant)} · ${zoneName(earliest.instant)}`,
      },
      {
        title: "Latest sunrise",
        value: hhmm(latest.instant),
        detail: `${dateText(latest.instant)} · ${zoneName(latest.instant)}`,
      },
      {
        title: "Next solstice or equinox",
        value: next.name,
        detail:
          dateText(next.instant) +
          " · " +
          hhmm(next.instant) +
          " " +
          zoneName(next.instant),
      },
      daysUntil === 0
        ? {
            title: "Season change",
            value: `${next.season} begins today at ${hhmm(next.instant)}`,
            detail: zoneName(next.instant),
          }
        : {
            title: "Days until the next season",
            value: String(daysUntil),
            detail: `${next.season} begins in ${daysUntil} calendar day${daysUntil === 1 ? "" : "s"}`,
          },
    ];
    return {
      today,
      rows,
      summary,
      boundaries,
      start,
      end,
      next,
      daysUntil,
      localDate,
      hhmm,
    };
  }
  if (typeof module !== "undefined") {
    module.exports = createSunriseSeasons;
    return;
  }
  class SunriseCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this.observer = new ResizeObserver(() => this.draw());
    }
    setConfig(c) {
      this.titleText = String(c.title ?? "Sunrise & Seasons");
      this.draw();
    }
    getCardSize() {
      return 10;
    }
    set hass(h) {
      const { latitude, longitude, elevation, time_zone } = h.config;
      const cfg = { latitude, longitude, elevation, time_zone };
      if (JSON.stringify(cfg) !== JSON.stringify(this.cfg)) {
        this.plan = null;
        this.cfg = cfg;
        this.refresh();
      }
    }
    connectedCallback() {
      this.style.display = "block";
      this.observer.observe(this);
      this.refresh();
    }
    disconnectedCallback() {
      clearTimeout(this.timer);
      this.observer.disconnect();
    }
    refresh() {
      clearTimeout(this.timer);
      if (!this.cfg || !this.isConnected) return;
      const now = new Date();
      try {
        if (
          !this.plan ||
          now >= this.plan.next.instant ||
          this.plan.today !== this.plan.localDate(now)
        ) {
          this.plan = createSunriseSeasons(this.cfg, now);
          this.draw();
        }
      } catch {
        this.plan = null;
        this.shadowRoot.textContent =
          "Check the Home Assistant time zone and location. This card requires a sunrise every day.";
        return;
      }
      const p = this.plan;
      this.timer = setTimeout(
        () => this.refresh(),
        Math.max(
          100,
          Math.min(
            p.next.instant - now + 50,
            60000 - now.getSeconds() * 1000 - now.getMilliseconds() + 50,
          ),
        ),
      );
      // Check for a new local date without recalculating the year every minute.
    }
    draw() {
      if (!this.plan || !this.clientWidth) return;
      const { rows, summary, boundaries, start, end, hhmm } = this.plan;
      const w = Math.max(180, this.clientWidth - 34),
        left = 44,
        right = w - 8,
        top = 38,
        bottom = 254;
      const x = (t) => left + ((right - left) * (t - start)) / (end - start);
      const values = rows.map((r) => r.minutes),
        lo = Math.floor((Math.min(...values) - 10) / 60),
        hi = Math.ceil((Math.max(...values) + 10) / 60);
      const y = (m) => bottom - ((bottom - top) * (m / 60 - lo)) / (hi - lo);
      let svg = "";
      for (let i = 0; i < boundaries.length - 1; i++) {
        const b = boundaries[i],
          a = x(Math.max(start, b.x)),
          z = x(Math.min(end, boundaries[i + 1].x));
        if (z <= a) continue;
        svg += `<rect x="${a}" y="${top}" width="${z - a}" height="${bottom - top}" fill="${b.color}" opacity=".36"/>`;
        if (z - a > 48)
          svg += `<text x="${(a + z) / 2}" y="24">${b.season}</text>`;
        if (b.x >= start)
          svg += `<path d="M${a} ${top}V${bottom}" stroke="currentColor" stroke-dasharray="4 5" opacity=".55"/>`;
      }
      for (let i = lo; i <= hi; i += Math.ceil((hi - lo) / 6))
        svg += `<text x="18" y="${y(i * 60) + 4}">${String(i).padStart(2, "0")}:00</text><path d="M${left} ${y(i * 60)}H${right}" stroke="currentColor" opacity=".14"/>`;
      let prev = 0;
      for (const r of rows)
        if (
          new Date(r.x).getUTCDate() === 1 &&
          x(r.x) - prev > 31 &&
          x(r.x) < w - 10
        ) {
          prev = x(r.x);
          svg += `<text x="${prev}" y="275">${new Date(r.x).toLocaleString("en-GB", { timeZone: "UTC", month: "short" })}</text>`;
        }
      this.shadowRoot.innerHTML = `<style>
 :host{display:block;min-width:0;color:var(--primary-text-color);font:14px var(--primary-font-family,system-ui)}
 ha-card{display:block;padding:16px;background:var(--ha-card-background,var(--card-background-color));border-radius:18px}
 header{font-size:21px;font-weight:600}small{display:block;color:var(--secondary-text-color);font-size:12px;margin-top:5px}
 svg{display:block;touch-action:pan-y;cursor:crosshair}text{fill:currentColor;text-anchor:middle;font-size:11px}
 section{display:grid;grid-template-columns:repeat(${w < 640 ? 2 : 3},1fr);gap:8px}
 article{background:rgba(128,140,155,.10);padding:12px;border-radius:12px;overflow-wrap:anywhere}
 b{display:block;font-size:19px;margin:6px 0;font-variant-numeric:tabular-nums}
 output{display:block;height:26px;text-align:center;font-weight:600;font-size:13px}
 </style><ha-card><header></header><small>Sunrise · Next 12 months · Today starts at the orange marker</small>
 <svg width="100%" height="286" viewBox="0 0 ${w} 286" role="slider" tabindex="0" aria-label="Sunrise by day" aria-valuemin="0" aria-valuemax="${rows.length - 1}">
 ${svg}<path d="M${left} ${top}V${bottom}" stroke="#dd8014" stroke-width="3"/>
 <polyline points="${rows.map((r) => x(r.x) + "," + y(r.minutes)).join(" ")}" stroke="#ee981c" stroke-width="3" fill="none" stroke-linejoin="round"/>
 <circle r="5" fill="#f59e0b" stroke="currentColor"/></svg>
 <output></output><section>${summary.map((s) => `<article>${s.title}<b>${s.value}</b><small>${s.detail}</small></article>`).join("")}</section></ha-card>`;
      const get = (k) => this.shadowRoot.querySelector(k);
      get("header").textContent = this.titleText ?? "Sunrise & Seasons";
      const plot = get("svg");
      let index = 0;
      const select = (i) => {
        index = Math.min(rows.length - 1, Math.max(0, i));
        const r = rows[index];
        get("circle").setAttribute("cx", x(r.x));
        get("circle").setAttribute("cy", y(r.minutes));
        const label =
          new Date(r.x).toLocaleDateString("en-GB", {
            timeZone: "UTC",
            dateStyle: "long",
          }) +
          " · " +
          hhmm(r.instant);
        get("output").textContent = label;
        plot.setAttribute("aria-valuenow", index);
        plot.setAttribute("aria-valuetext", label);
      };
      select(0);
      plot.onpointermove = plot.onpointerdown = (e) => {
        const box = plot.getBoundingClientRect();
        select(
          Math.round(
            ((((e.clientX - box.left) * w) / box.width - left) /
              (right - left)) *
              rows.length,
          ),
        );
      };
      plot.onkeydown = (e) => {
        const next = {
          ArrowLeft: index - 1,
          ArrowRight: index + 1,
          Home: 0,
          End: rows.length - 1,
        }[e.key];
        if (typeof next === "number") {
          e.preventDefault();
          select(next);
        }
      };
    }
  }
  if (!customElements.get("sunrise-seasons-card")) {
    customElements.define("sunrise-seasons-card", SunriseCard);
    (window.customCards ??= []).push({
      type: "sunrise-seasons-card",
      name: "Sunrise & Seasons",
      description: "A year of local sunrise times",
    });
  }
})();
