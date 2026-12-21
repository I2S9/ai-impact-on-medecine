// Charts of the "From papers to patients" section (Q3).
// Data: CHART_DATA.research, built by scripts/prepare_data.py from the
// ClinicalTrials.gov and PubMed files downloaded by scripts/fetch_q3_data.py.
// Helpers (tooltip, registration, box plots) come from js/charts.js.

(function () {
  "use strict";

  var KIT = window.CHART_KIT;
  var DATA = window.CHART_DATA && window.CHART_DATA.research;
  if (!KIT || !DATA || !window.d3) return;

  var fmt = KIT.fmt;
  var tip = KIT.tip;
  var EASE = KIT.EASE;

  // Same validated colours as the rest of the site.
  var BLUE = "#1d6fd0";
  var GREEN = "#00b894";
  var MUSTARD = "#f2a600";
  var GREY = "#c9d3db";

  var GROWTH_COLORS = { "FDA authorizations": BLUE, "Publications": GREEN, "Clinical trials": MUSTARD };
  var STATUS_COLORS = { Completed: BLUE, Stopped: MUSTARD, Unknown: GREY, Ongoing: GREEN };
  var times = function (v) { return "×" + d3.format(v < 10 ? ".1f" : ".0f")(v); };

  // Shared crosshair for line charts with one point per year.
  function crosshair(g, x, years, w, h, points, html) {
    var focus = g.append("g").attr("class", "focus").style("display", "none");
    focus.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", h);
    var dots = focus.selectAll("circle").data(points).join("circle")
      .attr("r", 4.5).attr("stroke", "#fff").attr("stroke-width", 2)
      .attr("fill", function (p) { return p.color; });
    g.append("rect").attr("class", "hit-area").attr("width", w).attr("height", h)
      .attr("fill", "transparent")
      .on("pointerenter pointermove", function (event) {
        var px = d3.pointer(event)[0];
        var i = d3.bisectCenter(years.map(function (yr) { return x(yr); }), px);
        focus.style("display", null);
        focus.select(".crosshair").attr("x1", x(years[i])).attr("x2", x(years[i]));
        dots.attr("cx", x(years[i])).attr("cy", function (p) { return p.y(i); });
        KIT.showTooltip(event, html(i));
      })
      .on("pointerleave", function () { focus.style("display", "none"); KIT.hideTooltip(); });
  }

  function endLabels(g, series, w, h, narrow) {
    var labels = KIT.spreadLabels(series.map(function (s) {
      return { s: s, y: s.endY, target: s.endY };
    }), 32, 0, h);  // two lines per label (name and value)
    var lab = g.append("g").selectAll("g").data(labels).join("g")
      .attr("transform", function (d) { return "translate(" + (w + 10) + "," + d.y + ")"; });
    lab.append("circle").attr("r", 4).attr("cx", -10)
      .attr("cy", function (d) { return d.target - d.y; })
      .attr("fill", function (d) { return d.s.color; });
    lab.append("text").attr("class", "line-label").attr("dy", "0.35em").attr("x", 2)
      .text(function (d) { return narrow ? d.s.short : d.s.label; });
    lab.append("text").attr("class", "line-value").attr("dy", "1.6em").attr("x", 2)
      .text(function (d) { return d.s.value; });
    return lab;
  }

  // ---------- 1. Indexed line chart: research, trials and authorizations ----------
  function drawGrowth(el, width, animate) {
    var data = DATA.growth;
    var narrow = width < 560;
    var height = narrow ? 320 : 400;
    var m = { top: 16, right: narrow ? 96 : 170, bottom: 34, left: 44 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;

    var maxIndex = d3.max(data.series, function (s) { return d3.max(s.index); });
    var x = d3.scaleLinear().domain(d3.extent(data.years)).range([0, w]);
    var y = d3.scaleLog().domain([1, Math.max(25, maxIndex * 1.1)]).range([h, 0]);
    var ticks = [1, 2, 5, 10, 20].filter(function (t) { return t <= y.domain()[1]; });

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).tickValues(ticks).tickSize(-w).tickFormat(""));
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).tickValues(ticks).tickSize(0).tickPadding(8).tickFormat(times));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).ticks(narrow ? 4 : 9).tickSize(0).tickPadding(10).tickFormat(d3.format("d")));
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", w).attr("y1", h).attr("y2", h);

    var line = d3.line()
      .x(function (d, i) { return x(data.years[i]); })
      .y(function (d) { return y(d); })
      .curve(d3.curveMonotoneX);

    var paths = g.selectAll("path.series-line").data(data.series).join("path")
      .attr("class", "series-line")
      .attr("fill", "none").attr("stroke-width", 2.5).attr("stroke-linejoin", "round")
      .attr("stroke", function (s) { return GROWTH_COLORS[s.key]; })
      .attr("d", function (s) { return line(s.index); });
    KIT.drawPath(paths, animate);

    var lab = endLabels(g, data.series.map(function (s) {
      var last = s.index[s.index.length - 1];
      return {
        label: s.key, short: s.key.replace("FDA authorizations", "FDA").replace("Clinical trials", "Trials").replace("Publications", "Papers"),
        color: GROWTH_COLORS[s.key], endY: y(last), value: times(last) + " · " + fmt(s.values[s.values.length - 1])
      };
    }), w, h, narrow);
    if (animate) lab.attr("opacity", 0).transition().delay(1400).duration(500).attr("opacity", 1);

    crosshair(g, x, data.years, w, h, data.series.map(function (s) {
      return { color: GROWTH_COLORS[s.key], y: function (i) { return y(s.index[i]); } };
    }), function (i) {
      return tip(String(data.years[i]), data.series.map(function (s) {
        return s.key + ": " + fmt(s.values[i]) + " (" + times(s.index[i]) + ")";
      }));
    });
  }

  // ---------- 2. Line chart: publications per authorized device ----------
  function drawPapersPerDevice(el, width, animate) {
    var data = DATA.papersPerDevice;
    var narrow = width < 560;
    var height = narrow ? 300 : 380;
    var m = { top: 16, right: narrow ? 96 : 170, bottom: 34, left: 44 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;

    var maxRatio = d3.max(data.series, function (s) { return d3.max(s.rows, function (r) { return r.ratio; }); });
    var x = d3.scaleLinear().domain(d3.extent(data.years)).range([0, w]);
    var y = d3.scaleLinear().domain([0, maxRatio * 1.08]).nice().range([h, 0]);

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(""));
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSize(0).tickPadding(10).tickFormat(d3.format("d")));
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", w).attr("y1", h).attr("y2", h);

    var line = d3.line()
      .x(function (d, i) { return x(data.years[i]); })
      .y(function (d) { return y(d.ratio); })
      .curve(d3.curveMonotoneX);

    var paths = g.selectAll("path.series-line").data(data.series).join("path")
      .attr("class", "series-line")
      .attr("fill", "none").attr("stroke-width", 2.5).attr("stroke-linejoin", "round")
      .attr("stroke", function (s) { return KIT.LINE_COLORS[s.group]; })
      .attr("d", function (s) { return line(s.rows); });
    KIT.drawPath(paths, animate);

    var lab = endLabels(g, data.series.map(function (s) {
      var last = s.rows[s.rows.length - 1];
      return {
        label: s.group, short: s.group.replace("Cardiovascular", "Cardio"),
        color: KIT.LINE_COLORS[s.group], endY: y(last.ratio), value: fmt(Math.round(last.ratio)) + (narrow ? " per device" : " papers / device")
      };
    }), w, h, narrow);
    if (animate) lab.attr("opacity", 0).transition().delay(1400).duration(500).attr("opacity", 1);

    crosshair(g, x, data.years, w, h, data.series.map(function (s) {
      return { color: KIT.LINE_COLORS[s.group], y: function (i) { return y(s.rows[i].ratio); } };
    }), function (i) {
      return tip("2016 to " + data.years[i], data.series.map(function (s) {
        var r = s.rows[i];
        return s.group + ": " + fmt(Math.round(r.ratio)) + " (" + fmt(r.papers) + " papers, " + fmt(r.devices) + " devices)";
      }));
    });
  }

  // ---------- 3. 100% stacked bars: what became of the trials ----------
  function drawTrialStatus(el, width, animate) {
    var data = DATA.trialStatus;
    var keys = data.keys;
    var narrow = width < 560;
    var height = narrow ? 320 : 400;
    var m = { top: 22, right: 8, bottom: 34, left: 44 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;
    var GAP = 2;

    var x = d3.scaleBand().domain(data.rows.map(function (r) { return r.year; })).range([0, w]).padding(narrow ? 0.18 : 0.28);
    var y = d3.scaleLinear().domain([0, 1]).range([h, 0]);

    var segs = [];
    data.rows.forEach(function (r) {
      var acc = 0;
      keys.forEach(function (k, i) {
        var share = r[k] / r.total;
        if (r[k] > 0) segs.push({ year: r.year, key: k, count: r[k], total: r.total, y0: acc, y1: acc + share, index: i });
        acc += share;
      });
    });

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5, "%").tickSize(0).tickPadding(8));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10)
        .tickValues(narrow ? x.domain().filter(function (yr) { return yr % 2 === 1; }) : null));

    function segY(d) { return y(d.y1) + (d.y1 < 0.9999 ? GAP / 2 : 0); }
    function segH(d) { return Math.max(1, y(d.y0) - y(d.y1) - (d.y0 > 0 ? GAP / 2 : 0) - (d.y1 < 0.9999 ? GAP / 2 : 0)); }

    var rects = g.selectAll("rect.mark").data(segs).join("rect")
      .attr("class", "mark")
      .attr("x", function (d) { return x(d.year); })
      .attr("width", x.bandwidth())
      .attr("rx", 3)
      .attr("fill", function (d) { return STATUS_COLORS[d.key]; })
      .on("pointerenter pointermove", function (event, d) {
        KIT.showTooltip(event, tip("Started in " + d.year + " · " + d.key, [
          KIT.pct((d.y1 - d.y0) * 100) + " (" + fmt(d.count) + " of " + fmt(d.total) + " trials)"
        ]));
      })
      .on("pointerleave", KIT.hideTooltip);

    if (animate) {
      rects.attr("y", h).attr("height", 0)
        .transition().delay(function (d) { return (d.year - data.rows[0].year) * 80 + d.index * 120; })
        .duration(700).ease(EASE)
        .attr("y", segY).attr("height", segH);
    } else {
      rects.attr("y", segY).attr("height", segH);
    }

    // Selective labels: share of "Unknown" where it is large enough to read.
    var labels = g.selectAll("text.value-label-inside").data(segs.filter(function (d) {
      return d.key === "Unknown" && d.y1 - d.y0 >= 0.15 && !narrow;
    })).join("text")
      .attr("class", "value-label-inside value-label-dark")
      .attr("text-anchor", "middle")
      .attr("x", function (d) { return x(d.year) + x.bandwidth() / 2; })
      .attr("y", function (d) { return y((d.y0 + d.y1) / 2); })
      .attr("dominant-baseline", "middle")
      .text(function (d) { return Math.round((d.y1 - d.y0) * 100) + "%"; });

    var totals = g.selectAll("text.annotation").data(data.rows).join("text")
      .attr("class", "annotation").attr("text-anchor", "middle")
      .attr("x", function (r) { return x(r.year) + x.bandwidth() / 2; })
      .attr("y", -8)
      .text(function (r) { return narrow ? "" : "n = " + fmt(r.total); });
    if (animate) {
      labels.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
      totals.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
    }
  }

  // ---------- 4. Box plot and jitter: participants per trial ----------
  function drawEnrollment(el, width, animate) {
    var data = DATA.enrollment;
    var narrow = width < 560;
    var rowH = narrow ? 100 : 118;
    var m = { top: narrow ? 22 : 8, right: 16, bottom: 40, left: narrow ? 8 : 150 };
    var height = m.top + data.keys.length * rowH + m.bottom;
    var w = width - m.left - m.right;

    var maxN = d3.max(data.points, function (p) { return p[0]; });
    var x = d3.scaleLog().domain([1, Math.pow(10, Math.ceil(Math.log10(maxN)))]).range([0, w]);
    var y = d3.scaleBand().domain(data.keys).range([0, data.keys.length * rowH]).paddingInner(0.2);
    var rand = KIT.seeded(3);
    var ticks = x.ticks().filter(function (t) { return Math.log10(t) % 1 === 0; });
    var tickFormat = function (t) { return t >= 1e6 ? (t / 1e6) + "M" : t >= 1e3 ? (t / 1e3) + "k" : t; };

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");
    var bottom = data.keys.length * rowH;

    g.append("g").attr("class", "grid").attr("transform", "translate(0," + bottom + ")")
      .call(d3.axisBottom(x).tickValues(ticks).tickSize(-bottom).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + bottom + ")")
      .call(d3.axisBottom(x).tickValues(ticks).tickSize(0).tickPadding(10).tickFormat(tickFormat));
    g.append("text").attr("class", "axis-label").attr("x", w).attr("y", bottom + 34)
      .attr("text-anchor", "end").text("Participants enrolled (log scale)");

    data.keys.forEach(function (key, k) {
      var values = data.points.filter(function (p) { return p[1] === k; });
      var top = y(key) + (narrow ? 16 : 0);
      var band = y.bandwidth() - (narrow ? 16 : 0);
      var cy = top + band / 2;

      g.append("text").attr("class", "axis-label row-label")
        .attr("x", narrow ? 0 : -14).attr("y", narrow ? y(key) + 4 : cy)
        .attr("dy", "0.35em").attr("text-anchor", narrow ? "start" : "end")
        .text(key + (narrow ? " · n = " + fmt(values.length) : ""));
      if (!narrow) {
        g.append("text").attr("class", "annotation").attr("x", -14).attr("y", cy + 16)
          .attr("text-anchor", "end").text("n = " + fmt(values.length) + " trials");
      }

      var dots = g.append("g").selectAll("circle").data(values).join("circle")
        .attr("class", "mark jitter-dot")
        .attr("cx", function (p) { return x(p[0]); })
        .attr("cy", function () { return top + band * (0.1 + 0.8 * rand()); })
        .attr("r", narrow ? 2.2 : 2.8)
        .attr("fill", key === "Randomized" ? BLUE : "#8d9ba6")
        .on("pointerenter pointermove", function (event, p) {
          KIT.showTooltip(event, tip(key + " trial", [fmt(p[0]) + " participants"]));
        })
        .on("pointerleave", KIT.hideTooltip);
      if (animate) {
        dots.attr("cx", x(1)).attr("opacity", 0)
          .transition().delay(function () { return rand() * 500; }).duration(1100).ease(EASE)
          .attr("cx", function (p) { return x(p[0]); }).attr("opacity", null);
      }

      var stats = KIT.boxStats(values.map(function (p) { return p[0]; }));
      KIT.drawBox(g, stats, x, cy, band * 0.42, animate);
      var med = g.append("text").attr("class", "annotation")
        .attr("x", x(stats.median)).attr("y", top + 2).attr("text-anchor", "middle")
        .text("median " + fmt(Math.round(stats.median)));
      if (animate) med.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
    });
  }

  // ---------- 5. Medians with 95% confidence intervals ----------
  function drawMedianCI(el, width, animate) {
    var rows = DATA.medianCI;
    var narrow = width < 560;
    var height = narrow ? 300 : 360;
    var m = { top: 20, right: 12, bottom: 54, left: 44 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;

    var x = d3.scaleBand().domain(rows.map(function (r) { return r.year; })).range([0, w]).padding(0.4);
    var y = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return r.high; }) * 1.1]).nice().range([h, 0]);
    var cx = function (r) { return x(r.year) + x.bandwidth() / 2; };

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(""));
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10));
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", w).attr("y1", h).attr("y2", h);

    // Number of trials behind each estimate, under the year.
    g.append("g").selectAll("text").data(rows).join("text")
      .attr("class", "annotation").attr("text-anchor", "middle")
      .attr("x", cx).attr("y", h + 40)
      .text(function (r) { return (narrow ? "" : "n = ") + fmt(r.n); });

    var marks = g.append("g").selectAll("g").data(rows).join("g").attr("class", "mark ci");
    var bars = marks.append("line").attr("class", "ci-line")
      .attr("x1", cx).attr("x2", cx);
    var dots = marks.append("circle").attr("class", "ci-dot").attr("r", 6).attr("cx", cx);
    marks.append("rect").attr("fill", "transparent")
      .attr("x", function (r) { return x(r.year) - x.step() * x.padding() / 2; }).attr("width", x.step())
      .attr("y", 0).attr("height", h)
      .on("pointerenter pointermove", function (event, r) {
        KIT.showTooltip(event, tip("Randomized trials started in " + r.year, [
          "Median size: " + fmt(r.median) + " participants",
          "95% interval: " + fmt(Math.round(r.low)) + " to " + fmt(Math.round(r.high)),
          "Based on " + fmt(r.n) + " trials"
        ]));
      })
      .on("pointerleave", KIT.hideTooltip);

    if (animate) {
      bars.attr("y1", function (r) { return y(r.median); }).attr("y2", function (r) { return y(r.median); })
        .transition().delay(function (r, i) { return i * 90 + 300; }).duration(800).ease(EASE)
        .attr("y1", function (r) { return y(r.low); }).attr("y2", function (r) { return y(r.high); });
      dots.attr("cy", h).attr("opacity", 0)
        .transition().delay(function (r, i) { return i * 90; }).duration(700).ease(EASE)
        .attr("cy", function (r) { return y(r.median); }).attr("opacity", 1);
    } else {
      bars.attr("y1", function (r) { return y(r.low); }).attr("y2", function (r) { return y(r.high); });
      dots.attr("cy", function (r) { return y(r.median); });
    }

    // Label the first and last estimates only.
    var ends = [rows[0], rows[rows.length - 1]];
    var labels = g.append("g").selectAll("text").data(ends).join("text")
      .attr("class", "value-label")
      .attr("x", function (r, i) { return i === 0 ? cx(r) + 12 : cx(r); })
      .attr("y", function (r, i) { return i === 0 ? y(r.median) : y(r.high) - 10; })
      .attr("dy", "0.35em")
      .attr("text-anchor", function (r, i) { return i === 0 ? "start" : "middle"; })
      .text(function (r) { return fmt(r.median); });
    if (animate) labels.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
  }

  // ---------- Legends, data tables and registration ----------
  KIT.legend("legend-trial-status", DATA.trialStatus.keys.map(function (k) {
    return { label: k, color: STATUS_COLORS[k] };
  }));

  KIT.addTable("fig-growth", ["Year"].concat(DATA.growth.series.map(function (s) { return s.key; })),
    DATA.growth.years.map(function (yr, i) {
      return [yr].concat(DATA.growth.series.map(function (s) { return fmt(s.values[i]) + " (" + times(s.index[i]) + ")"; }));
    }));
  KIT.addTable("fig-papers-per-device", ["2016 to"].concat(DATA.papersPerDevice.series.map(function (s) { return s.group; })),
    DATA.papersPerDevice.years.map(function (yr, i) {
      return [yr].concat(DATA.papersPerDevice.series.map(function (s) {
        var r = s.rows[i];
        return fmt(Math.round(r.ratio)) + " (" + fmt(r.papers) + " / " + fmt(r.devices) + ")";
      }));
    }));
  KIT.addTable("fig-trial-status", ["Start year"].concat(DATA.trialStatus.keys).concat(["Total"]),
    DATA.trialStatus.rows.map(function (r) {
      return [r.year].concat(DATA.trialStatus.keys.map(function (k) { return fmt(r[k]); })).concat([fmt(r.total)]);
    }));
  KIT.addTable("fig-enrollment", ["Design", "Trials", "Q1", "Median", "Q3", "Largest"],
    DATA.enrollment.keys.map(function (key, k) {
      var v = DATA.enrollment.points.filter(function (p) { return p[1] === k; }).map(function (p) { return p[0]; });
      var s = KIT.boxStats(v);
      return [key, fmt(v.length), fmt(Math.round(s.q1)), fmt(Math.round(s.median)), fmt(Math.round(s.q3)), fmt(d3.max(v))];
    }));
  KIT.addTable("fig-median-ci", ["Start year", "Trials", "Median participants", "95% interval"],
    DATA.medianCI.map(function (r) {
      return [r.year, fmt(r.n), fmt(r.median), fmt(Math.round(r.low)) + " to " + fmt(Math.round(r.high))];
    }));

  KIT.register("chart-growth", drawGrowth);
  KIT.register("chart-papers-per-device", drawPapersPerDevice);
  KIT.register("chart-trial-status", drawTrialStatus);
  KIT.register("chart-enrollment", drawEnrollment);
  KIT.register("chart-median-ci", drawMedianCI);
})();
