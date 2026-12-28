// Charts of the "When AI devices fail" section (Q4).
// Data: CHART_DATA.incidents, built by scripts/prepare_data.py from the openFDA
// recall and adverse-event files downloaded by scripts/fetch_q4_data.py.
// Helpers (tooltip, registration, legends, tables) come from js/charts.js.

(function () {
  "use strict";

  var KIT = window.CHART_KIT;
  var DATA = window.CHART_DATA && window.CHART_DATA.incidents;
  if (!KIT || !DATA || !window.d3) return;

  var fmt = KIT.fmt;
  var tip = KIT.tip;
  var EASE = KIT.EASE;

  // Same validated categorical order as the rest of the site, grey for "not yet determined".
  var CAUSE_COLORS = {
    "Software": "#1d6fd0",
    "Device or component design": "#00b894",
    "Manufacturing and process": "#f2a600",
    "Other": "#9b6bd6",
    "Not yet determined": "#c9d3db"
  };
  var OTHER_CAUSES = "#83b4ec"; // lighter step of the software blue: "recalled for another cause"

  // Short names for small screens
  var SHORT = {
    "Control or automation": "Control", "Recommendation or planning": "Planning",
    "Image reconstruction or enhancement": "Reconstruction", "Classification or diagnosis": "Diagnosis",
    "Segmentation or localization": "Segmentation", "Measurement or quantification": "Measurement",
    "Risk score or prediction": "Risk score", "Detection or alert": "Detection", "Documentation or summary": "Documentation"
  };

  function oneDecimal(v) { return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ""); }

  // ---------- Horizontal stacked bars: share recalled, with the software part first ----------
  // Shared by the comparison with all devices and by the chart by AI function.
  // opt: rows, label(r), short(r), xMax, ticks, left [narrow, wide], tooltip(r), value(r, narrow)
  function drawShareBars(el, width, animate, opt) {
    var rows = opt.rows;
    var narrow = width < 560;
    var rowH = narrow ? 34 : 36;
    var m = { top: 4, right: narrow ? 50 : 132, bottom: 30, left: narrow ? opt.left[0] : opt.left[1] };
    var w = width - m.left - m.right;
    var h = rows.length * rowH;
    var height = h + m.top + m.bottom;
    var GAP = 2;

    var y = d3.scaleBand().domain(rows.map(opt.label)).range([0, h]).padding(0.25);
    var x = d3.scaleLinear().domain([0, opt.xMax]).range([0, w]);

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "grid").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickValues(opt.ticks).tickSize(-h).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickValues(opt.ticks).tickSize(0).tickPadding(10)
        .tickFormat(function (v) { return v + "%"; }));

    g.append("g").selectAll("text").data(rows).join("text")
      .attr("class", "axis-label")
      .attr("x", -10).attr("y", function (r) { return y(opt.label(r)) + y.bandwidth() / 2; })
      .attr("dy", "0.35em").attr("text-anchor", "end")
      .text(function (r) { return narrow ? opt.short(r) : opt.label(r); });
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", h);

    var segs = [];
    rows.forEach(function (r) {
      segs.push({ row: r, key: "software", from: 0, to: r.softwareShare });
      segs.push({ row: r, key: "other", from: r.softwareShare, to: r.share });
    });

    function segPath(d, progress) {
      var x0 = x(d.from * progress) + (d.key === "other" ? GAP / 2 : 0);
      var x1 = x(d.to * progress) - (d.key === "software" && d.row.share > d.row.softwareShare ? GAP / 2 : 0);
      var wSeg = Math.max(d.to > d.from ? 1 : 0, x1 - x0);
      var top = y(opt.label(d.row));
      // Only the end of the whole bar is rounded
      var rounded = d.key === "other" || d.row.share === d.row.softwareShare;
      return rounded ? KIT.roundedBar(x0, top, wSeg, y.bandwidth(), 4, "right")
        : "M" + x0 + "," + top + "h" + wSeg + "v" + y.bandwidth() + "h" + (-wSeg) + "Z";
    }

    var marks = g.selectAll("path.mark").data(segs).join("path")
      .attr("class", "mark")
      .attr("fill", function (d) { return d.key === "software" ? CAUSE_COLORS.Software : OTHER_CAUSES; })
      .on("pointerenter pointermove", function (event, d) {
        KIT.showTooltip(event, tip(KIT.escapeHtml(opt.label(d.row)), opt.tooltip(d.row)));
      })
      .on("pointerleave", KIT.hideTooltip);

    var labels = g.selectAll("text.value-label").data(rows).join("text")
      .attr("class", "value-label")
      .attr("x", function (r) { return x(r.share) + 8; })
      .attr("y", function (r) { return y(opt.label(r)) + y.bandwidth() / 2; })
      .attr("dy", "0.35em")
      .text(function (r) { return opt.value(r, narrow); });

    if (animate) {
      marks.attr("d", function (d) { return segPath(d, 0); })
        .transition().delay(function (d, i) { return Math.floor(i / 2) * 70; }).duration(800).ease(EASE)
        .attrTween("d", function (d) {
          return function (t) { return segPath(d, t); };
        });
      labels.attr("opacity", 0).transition().delay(function (r, i) { return i * 70 + 600; }).duration(400).attr("opacity", 1);
    } else {
      marks.attr("d", function (d) { return segPath(d, 1); });
    }
  }

  // ---------- 1. AI devices next to the other FDA devices ----------
  var BASELINE_SHORT = { ai: "AI devices", year: "Same years", panel: "Same years + specialty" };

  function drawBaseline(el, width, animate) {
    var B = DATA.baseline;
    drawShareBars(el, width, animate, {
      rows: B.rows, xMax: 10, ticks: [0, 2, 4, 6, 8, 10], left: [150, 330],
      label: function (r) { return r.label; },
      short: function (r) { return BASELINE_SHORT[r.key]; },
      tooltip: function (r) {
        return r.key === "ai" ? [
          "<b>" + fmt(r.recalled) + " of " + fmt(r.devices) + " devices recalled at least once (" + oneDecimal(r.share) + "%)</b>",
          oneDecimal(r.softwareShare) + "% for a software cause"
        ] : [
          "<b>" + oneDecimal(r.share) + "% expected</b> if the AI devices had the recall rate of the other devices",
          oneDecimal(r.softwareShare) + "% expected for a software cause"
        ];
      },
      value: function (r, narrow) {
        return oneDecimal(r.share) + "%" + (narrow ? "" : r.key === "ai" ? " · " + r.recalled + " of " + fmt(r.devices) : " expected");
      }
    });
  }

  // ---------- 2. Share of devices recalled, by AI function ----------
  function drawFunctions(el, width, animate) {
    drawShareBars(el, width, animate, {
      rows: DATA.byFunction, xMax: 20, ticks: [0, 5, 10, 15, 20], left: [108, 250],
      label: function (r) { return r.function; },
      short: function (r) { return SHORT[r.function]; },
      tooltip: function (r) {
        return [
          "<b>" + fmt(r.recalled) + " of " + fmt(r.devices) + " devices recalled at least once (" + oneDecimal(r.share) + "%)</b>",
          fmt(r.software) + " of them for a software cause (" + oneDecimal(r.softwareShare) + "%)"
        ];
      },
      value: function (r, narrow) {
        return oneDecimal(r.share) + "%" + (narrow ? "" : " · " + r.recalled + " of " + fmt(r.devices));
      }
    });
  }

  // ---------- 3. Dot strip: months from authorization to the first recall ----------
  function drawTiming(el, width, animate) {
    var points = DATA.timing;
    var narrow = width < 560;
    var MAXM = 72; // six years; the few later recalls sit in a last column
    var m = { top: 34, right: narrow ? 46 : 70, bottom: 42, left: 12 };
    var w = width - m.left - m.right;
    var r = narrow ? 4 : 5.5;

    var x = d3.scaleLinear().domain([0, MAXM]).range([0, w]);
    var overflowX = w + (narrow ? 28 : 42);

    // Simple deterministic beeswarm: stack dots upward in 1.2-month bins
    // Bins one dot wide, dots centred in their bin so that columns never touch
    var binMonths = (2 * r + 1.5) / w * MAXM;
    var bins = {};
    var dots = points.slice().sort(function (a, b) { return a.months - b.months; }).map(function (p) {
      var over = p.months > MAXM;
      var key = over ? "over" : Math.floor(p.months / binMonths);
      bins[key] = (bins[key] || 0) + 1;
      return { p: p, over: over, cx: over ? overflowX : x((key + 0.5) * binMonths), level: bins[key] - 1 };
    });
    var maxLevel = d3.max(dots, function (d) { return d.level; });
    var step = r * 2 + 1.5;
    var h = (maxLevel + 1) * step + 10;
    var height = h + m.top + m.bottom;

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    var ticks = narrow ? [0, 24, 48] : [0, 12, 24, 36, 48, 60];
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickValues(ticks).tickSize(0).tickPadding(10)
        .tickFormat(function (v) { return v === 0 ? "0" : (v % 12 === 0 ? v / 12 + (v === 12 ? " year" : " years") : v); }));
    g.append("text").attr("class", "axis-label").attr("text-anchor", "middle")
      .attr("x", overflowX).attr("y", h + 24).text(narrow ? "6+" : "6+ years");
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", overflowX + r + 4).attr("y1", h).attr("y2", h);

    // Median guide
    var med = x(DATA.medianMonths);
    g.append("line").attr("class", "median-guide")
      .attr("x1", med).attr("x2", med).attr("y1", -8).attr("y2", h)
      .attr("stroke", "#0b2545").attr("stroke-width", 1.5).attr("stroke-dasharray", "4 4");
    g.append("text").attr("class", "annotation").attr("x", med + 8).attr("y", -14)
      .text("Median: " + oneDecimal(DATA.medianMonths) + " months");

    var circles = g.selectAll("circle.mark").data(dots).join("circle")
      .attr("class", "mark")
      .attr("cx", function (d) { return d.cx; })
      .attr("r", r)
      .attr("fill", function (d) { return d.p.cause === "Software" ? CAUSE_COLORS.Software : CAUSE_COLORS["Not yet determined"]; })
      .attr("stroke", "#ffffff").attr("stroke-width", 1)
      .on("pointerenter pointermove", function (event, d) {
        var p = d.p;
        var years = p.months >= 24 ? " (" + oneDecimal(p.months / 12) + " years)" : "";
        KIT.showTooltip(event, tip(KIT.escapeHtml(p.name), [
          "<b>First recall " + Math.round(p.months) + " months after authorization" + years + "</b>",
          "Cause: " + p.cause.toLowerCase(),
          KIT.escapeHtml(p.company) + " · " + p.group,
          "Authorized " + p.authorized + ", recalled " + p.recalled
        ]));
      })
      .on("pointerleave", KIT.hideTooltip);

    function cy(d) { return h - r - 2 - d.level * step; }
    if (animate) {
      circles.attr("cy", -20).attr("opacity", 0)
        .transition().delay(function (d, i) { return i * 9; }).duration(600).ease(EASE)
        .attr("cy", cy).attr("opacity", 1);
    } else {
      circles.attr("cy", cy);
    }
  }

  // ---------- 4. Stacked bars: recall events per year, by cause ----------
  function drawYears(el, width, animate) {
    var rows = DATA.byYear;
    var keys = DATA.causes;
    var narrow = width < 560;
    var height = narrow ? 300 : 380;
    var m = { top: 24, right: 8, bottom: 34, left: 36 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;
    var GAP = 2;

    var x = d3.scaleBand().domain(rows.map(function (r) { return r.year; })).range([0, w]).padding(narrow ? 0.2 : 0.32);
    var y = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return r.total; })]).nice().range([h, 0]);

    var segs = [];
    rows.forEach(function (r) {
      var acc = 0;
      keys.forEach(function (k, i) {
        if (r[k] > 0) segs.push({ row: r, key: k, count: r[k], y0: acc, y1: acc + r[k], index: i });
        acc += r[k];
      });
    });

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(""));
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10)
        .tickValues(narrow ? x.domain().filter(function (yr) { return yr % 2 === 0; }) : null));

    function segY(d) { return y(d.y1) + (d.y1 < d.row.total ? GAP / 2 : 0); }
    function segH(d) { return Math.max(1, y(d.y0) - y(d.y1) - (d.y0 > 0 ? GAP / 2 : 0) - (d.y1 < d.row.total ? GAP / 2 : 0)); }

    var rects = g.selectAll("rect.mark").data(segs).join("rect")
      .attr("class", "mark")
      .attr("x", function (d) { return x(d.row.year); })
      .attr("width", x.bandwidth())
      .attr("rx", 3)
      .attr("fill", function (d) { return CAUSE_COLORS[d.key]; })
      .on("pointerenter pointermove", function (event, d) {
        var r = d.row;
        KIT.showTooltip(event, tip(r.year + " · " + d.key, [
          "<b>" + fmt(d.count) + " of " + fmt(r.total) + " recall events</b>",
          fmt(r.total) + " events for " + fmt(r.market) + " AI devices authorized by then (" +
            oneDecimal(r.total / r.market * 100) + " per 100)"
        ]));
      })
      .on("pointerleave", KIT.hideTooltip);

    if (animate) {
      rects.attr("y", h).attr("height", 0)
        .transition().delay(function (d) { return (d.row.year - rows[0].year) * 70 + d.index * 100; })
        .duration(650).ease(EASE)
        .attr("y", segY).attr("height", segH);
    } else {
      rects.attr("y", segY).attr("height", segH);
    }

    var totals = g.selectAll("text.annotation").data(rows).join("text")
      .attr("class", "annotation").attr("text-anchor", "middle")
      .attr("x", function (r) { return x(r.year) + x.bandwidth() / 2; })
      .attr("y", function (r) { return y(r.total) - 8; })
      .text(function (r) { return r.total ? fmt(r.total) : ""; });
    if (animate) totals.attr("opacity", 0).transition().delay(1200).duration(400).attr("opacity", 1);
  }

  // ---------- Legends, data tables and registration ----------
  KIT.legend("legend-recall-functions", [
    { label: "Recalled for a software cause", color: CAUSE_COLORS.Software },
    { label: "Recalled for another cause", color: OTHER_CAUSES }
  ]);
  KIT.legend("legend-recall-timing", [
    { label: "First recall caused by software", color: CAUSE_COLORS.Software },
    { label: "Another or undetermined cause", color: CAUSE_COLORS["Not yet determined"] }
  ]);
  KIT.legend("legend-recall-years", DATA.causes.map(function (c) { return { label: c, color: CAUSE_COLORS[c] }; }));

  KIT.legend("legend-recall-baseline", [
    { label: "Recalled for a software cause", color: CAUSE_COLORS.Software },
    { label: "Recalled for another cause", color: OTHER_CAUSES }
  ]);
  if (DATA.baseline) {
    KIT.addTable("fig-recall-baseline", ["Devices", "Recalled at least once", "Software cause"],
      DATA.baseline.rows.map(function (r) {
        return [r.label + (r.key === "ai" ? " (" + fmt(r.devices) + ")" : " (expected)"),
          oneDecimal(r.share) + "%", oneDecimal(r.softwareShare) + "%"];
      }));
    KIT.register("chart-recall-baseline", drawBaseline);
  }
  KIT.addTable("fig-recall-functions", ["What the AI produces", "Devices", "Recalled at least once", "Share", "Software cause", "Share"],
    DATA.byFunction.map(function (r) {
      return [r.function, fmt(r.devices), fmt(r.recalled), oneDecimal(r.share) + "%", fmt(r.software), oneDecimal(r.softwareShare) + "%"];
    }));
  KIT.addTable("fig-recall-timing", ["Device", "Company", "Specialty group", "Authorized", "First recall", "Months", "Cause"],
    DATA.timing.slice().sort(function (a, b) { return a.months - b.months; }).map(function (p) {
      return [p.name, p.company, p.group, p.authorized, p.recalled, String(Math.round(p.months)), p.cause];
    }));
  KIT.addTable("fig-recall-years", ["Year"].concat(DATA.causes).concat(["Total", "AI devices authorized by then"]),
    DATA.byYear.map(function (r) {
      return [String(r.year)].concat(DATA.causes.map(function (c) { return fmt(r[c]); })).concat([fmt(r.total), fmt(r.market)]);
    }));

  KIT.register("chart-recall-functions", drawFunctions);
  KIT.register("chart-recall-timing", drawTiming);
  KIT.register("chart-recall-years", drawYears);
})();
