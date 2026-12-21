// Charts of the "Where the devices come from" section.
// Data: CHART_DATA.origin, built by scripts/prepare_data.py from the openFDA
// file downloaded by scripts/fetch_origin_data.py.
// Helpers (tooltip, registration, legends, tables) come from js/charts.js.

(function () {
  "use strict";

  var KIT = window.CHART_KIT;
  var DATA = window.CHART_DATA && window.CHART_DATA.origin;
  if (!KIT || !DATA || !window.d3) return;

  var fmt = KIT.fmt;
  var tip = KIT.tip;
  var EASE = KIT.EASE;

  // Fixed order, validated for colour-vision deficiencies (scripts/validate_palette.js).
  var REGION_COLORS = {
    "United States": "#1d6fd0",
    "Europe": "#00b894",
    "Israel": "#f2a600",
    "Asia": "#9b6bd6",
    "Other": "#c9d3db"
  };
  var REGION_LABELS = { "Other": "Other countries" };
  function regionLabel(r) { return REGION_LABELS[r] || r; }

  // ---------- 1. Horizontal bars: devices per country ----------
  function drawCountries(el, width, animate) {
    var rows = DATA.countries;
    var narrow = width < 560;
    var rowH = narrow ? 26 : 30;
    var m = { top: 4, right: narrow ? 70 : 96, bottom: 8, left: narrow ? 118 : 150 };
    var w = width - m.left - m.right;
    var h = rows.length * rowH;
    var height = h + m.top + m.bottom;

    var y = d3.scaleBand().domain(rows.map(function (r) { return r.country; })).range([0, h]).padding(0.22);
    var x = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return r.count; })]).range([0, w]);

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").selectAll("text").data(rows).join("text")
      .attr("class", "axis-label")
      .attr("x", -10).attr("y", function (r) { return y(r.country) + y.bandwidth() / 2; })
      .attr("dy", "0.35em").attr("text-anchor", "end")
      .text(function (r) { return r.country; });
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", h);

    function bar(r, value) {
      return KIT.roundedBar(0, y(r.country), Math.max(1, x(value)), y.bandwidth(), 4, "right");
    }

    var bars = g.selectAll("path.mark").data(rows).join("path")
      .attr("class", "mark")
      .attr("fill", function (r) { return REGION_COLORS[r.region]; })
      .on("pointerenter pointermove", function (event, r) {
        var lines = [fmt(r.count) + " devices · " + KIT.pct(r.share) + " of the total"];
        if (r.topCompanies.length) {
          lines.push("Main applicants: " + r.topCompanies.map(function (c) {
            return KIT.escapeHtml(c[0]) + " (" + c[1] + ")";
          }).join(", "));
        }
        if (r.names) lines.push(KIT.escapeHtml(r.names.join(", ")));
        KIT.showTooltip(event, tip(KIT.escapeHtml(r.country), lines));
      })
      .on("pointerleave", KIT.hideTooltip);

    var labels = g.selectAll("text.value-label").data(rows).join("text")
      .attr("class", "value-label")
      .attr("x", function (r) { return x(r.count) + 8; })
      .attr("y", function (r) { return y(r.country) + y.bandwidth() / 2; })
      .attr("dy", "0.35em")
      .text(function (r) { return fmt(r.count) + (narrow ? "" : " · " + Math.round(r.share) + "%"); });

    if (animate) {
      bars.attr("d", function (r) { return bar(r, 0); })
        .transition().delay(function (r, i) { return i * 60; }).duration(800).ease(EASE)
        .attr("d", function (r) { return bar(r, r.count); });
      labels.attr("opacity", 0).transition().delay(function (r, i) { return i * 60 + 600; }).duration(400).attr("opacity", 1);
    } else {
      bars.attr("d", function (r) { return bar(r, r.count); });
    }
  }

  // ---------- 2. 100% stacked bars: region of the applicant by year ----------
  function drawYears(el, width, animate) {
    var rows = DATA.byYear;
    var keys = DATA.regions;
    var narrow = width < 560;
    var height = narrow ? 320 : 400;
    var m = { top: 22, right: 8, bottom: 34, left: 44 };
    var w = width - m.left - m.right;
    var h = height - m.top - m.bottom;
    var GAP = 2;

    var x = d3.scaleBand().domain(rows.map(function (r) { return r.year; })).range([0, w]).padding(narrow ? 0.18 : 0.28);
    var y = d3.scaleLinear().domain([0, 1]).range([h, 0]);

    var segs = [];
    rows.forEach(function (r) {
      var acc = 0;
      keys.forEach(function (k, i) {
        var share = r[k] / r.total;
        if (r[k] > 0) segs.push({ row: r, key: k, count: r[k], y0: acc, y1: acc + share, index: i });
        acc += share;
      });
    });

    var svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height].join(" ")).attr("aria-hidden", "true");
    var g = svg.append("g").attr("transform", "translate(" + m.left + "," + m.top + ")");

    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5, "%").tickSize(0).tickPadding(8));
    g.append("g").attr("class", "axis").attr("transform", "translate(0," + h + ")")
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10)
        .tickFormat(function (yr) {
          var partial = rows.some(function (r) { return r.year === yr && r.partial; });
          return yr + (partial ? "*" : "");
        })
        .tickValues(narrow ? x.domain().filter(function (yr) { return yr % 2 === 0; }) : null));

    function segY(d) { return y(d.y1) + (d.y1 < 0.9999 ? GAP / 2 : 0); }
    function segH(d) { return Math.max(1, y(d.y0) - y(d.y1) - (d.y0 > 0 ? GAP / 2 : 0) - (d.y1 < 0.9999 ? GAP / 2 : 0)); }

    var rects = g.selectAll("rect.mark").data(segs).join("rect")
      .attr("class", "mark")
      .attr("x", function (d) { return x(d.row.year); })
      .attr("width", x.bandwidth())
      .attr("rx", 3)
      .attr("fill", function (d) { return REGION_COLORS[d.key]; })
      .on("pointerenter pointermove", function (event, d) {
        KIT.showTooltip(event, tip(d.row.year + (d.row.partial ? " (January to March)" : "") + " · " + regionLabel(d.key), [
          KIT.pct((d.y1 - d.y0) * 100) + " (" + fmt(d.count) + " of " + fmt(d.row.total) + " devices)"
        ]));
      })
      .on("pointerleave", KIT.hideTooltip);

    if (animate) {
      rects.attr("y", h).attr("height", 0)
        .transition().delay(function (d) { return (d.row.year - rows[0].year) * 80 + d.index * 120; })
        .duration(700).ease(EASE)
        .attr("y", segY).attr("height", segH);
    } else {
      rects.attr("y", segY).attr("height", segH);
    }

    // Selective labels: the US share in every bar wide enough to hold it.
    var labels = g.selectAll("text.value-label-inside").data(segs.filter(function (d) {
      return d.key === "United States" && !narrow;
    })).join("text")
      .attr("class", "value-label-inside")
      .attr("text-anchor", "middle")
      .attr("x", function (d) { return x(d.row.year) + x.bandwidth() / 2; })
      .attr("y", function (d) { return y((d.y0 + d.y1) / 2); })
      .attr("dominant-baseline", "middle")
      .text(function (d) { return Math.round((d.y1 - d.y0) * 100) + "%"; });

    var totals = g.selectAll("text.annotation").data(rows).join("text")
      .attr("class", "annotation").attr("text-anchor", "middle")
      .attr("x", function (r) { return x(r.year) + x.bandwidth() / 2; })
      .attr("y", -8)
      .text(function (r) { return (narrow ? "" : "n = ") + fmt(r.total); });

    if (animate) {
      labels.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
      totals.attr("opacity", 0).transition().delay(1300).duration(500).attr("opacity", 1);
    }
  }

  // ---------- Legends, data tables and registration ----------
  var legendEntries = DATA.regions.map(function (r) { return { label: regionLabel(r), color: REGION_COLORS[r] }; });
  KIT.legend("legend-origin-countries", legendEntries);
  KIT.legend("legend-origin-years", legendEntries);

  KIT.addTable("fig-origin-countries", ["Country", "Region", "Devices", "Share", "Main applicants"],
    DATA.countries.map(function (r) {
      return [r.country, regionLabel(r.region), fmt(r.count), KIT.pct(r.share),
        r.names ? r.names.join(", ") : r.topCompanies.map(function (c) { return c[0] + " (" + c[1] + ")"; }).join(", ")];
    }));
  KIT.addTable("fig-origin-years", ["Year"].concat(DATA.regions.map(regionLabel)).concat(["Total"]),
    [[DATA.before.from + " to " + DATA.before.to].concat(DATA.regions.map(function (k) { return fmt(DATA.before[k]); })).concat([fmt(DATA.before.total)])]
      .concat(DATA.byYear.map(function (r) {
        return [r.year + (r.partial ? " (Jan to Mar)" : "")].concat(DATA.regions.map(function (k) { return fmt(r[k]); })).concat([fmt(r.total)]);
      })));

  KIT.register("chart-origin-countries", drawCountries);
  KIT.register("chart-origin-years", drawYears);
})();
