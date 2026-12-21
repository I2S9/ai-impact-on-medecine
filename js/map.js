// World map of the "Where the devices come from" section.
// Choropleth on an Equal Earth projection: FDA-authorized AI devices by country of
// the applicant, or AI clinical trials by country of their sites (toggle).
// On the page the map is a preview: hover for the figures, click to open it full
// screen, where it can be zoomed with the wheel, dragged, and zoomed onto a country.
// Data: CHART_DATA.worldMap (scripts/prepare_data.py) and WORLD_TOPO (data/world-110m.js).
// Helpers (tooltip, registration, tables) come from js/charts.js.

(function () {
  "use strict";

  var KIT = window.CHART_KIT;
  var DATA = window.CHART_DATA && window.CHART_DATA.worldMap;
  var TOPO = window.WORLD_TOPO;
  if (!KIT || !DATA || !TOPO || !window.d3 || !window.topojson) return;

  var fmt = KIT.fmt;
  var EASE = KIT.EASE;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Sequential ramp, one hue light -> dark (validated as an ordinal ramp:
  // monotone lightness, visible steps, light end >= 2:1 on white).
  var RAMP = ["#86b9f2", "#5499e8", "#2a78d6", "#1958ad", "#0d3b7a"];
  var NONE = "#e6ebef";   // no device / no trial: neutral grey, no hue

  // Diverging scale for the gap layer: blue arm = more present in authorizations,
  // red arm = more present in trials, neutral grey midpoint = balanced. Each arm
  // validated as an ordinal ramp (monotone lightness, light end >= 2:1).
  var DIVERGING = ["#123f80", "#2f7ad3", "#83b4ec", "#d9d9d9", "#ec987f", "#d65a42", "#8e2121"];
  var GAP_MIN = 20;       // devices + trials needed to compare the two shares

  // Four layers: a measure (devices or trials) x a scale (total or per million people)
  function rate(v) {
    if (v >= 10) return fmt(Math.round(v));
    return v > 0 && v < 0.1 ? v.toFixed(2) : v.toFixed(1);
  }
  function plain(v) { return String(v); } // legend steps: 0.25, 0.5, 1, 2
  var LAYERS = {
    devices: {
      title: "FDA-authorized AI devices, by country of the applicant",
      thresholds: [5, 20, 50, 100],      // 1-4, 5-19, 20-49, 50-99, 100+
      format: fmt
    },
    trials: {
      title: "AI clinical trials, by country of their sites",
      thresholds: [10, 50, 100, 300],    // 1-9, 10-49, 50-99, 100-299, 300+
      format: fmt
    },
    devicesPerM: {
      title: "FDA-authorized AI devices per million inhabitants, by country of the applicant",
      thresholds: [0.25, 0.5, 1, 2],
      format: rate,
      perM: true
    },
    trialsPerM: {
      title: "AI clinical trials per million inhabitants, by country of their sites",
      thresholds: [0.5, 2, 5, 10],
      format: rate,
      perM: true
    },
    // log2(share of world AI trials / share of FDA authorizations)
    gap: {
      title: "Share of world AI trials compared with share of FDA authorizations",
      thresholds: [-3, -2, -1, 1, 2, 3],
      ramp: DIVERGING,
      gap: true
    }
  };
  var MEASURES = {
    devices: {
      unit: function (n) { return n === 1 ? "authorized AI device" : "authorized AI devices"; }
    },
    trials: {
      unit: function (n) { return n === 1 ? "AI clinical trial" : "AI clinical trials"; }
    }
  };
  var measure = "devices";
  var perCapita = false;
  var layer = "devices";
  function layerKey() { return measure === "gap" ? "gap" : measure + (perCapita ? "PerM" : ""); }

  // Countries too small to hold their label at full view get it beside them,
  // with a leader line (offset in px from the country).
  var LABEL_OFFSET = { "376": [34, 26] };   // Israel

  // ---------- Geometry, computed once ----------
  // ---------- Time slider: values up to a given year ----------
  // year = ALL shows every device and trial (including trials without a start
  // date); otherwise devices decided and trials started up to that year.
  var ALL = null;
  var YEAR_MIN = 2010;
  var YEAR_MAX = 2026;
  var year = ALL;
  var totals = { devices: DATA.devicesTotal, trials: DATA.trialsTotal };

  var byId = {};
  DATA.rows.forEach(function (r) {
    byId[r.id] = r;
    r.allTime = { devices: r.devices, trials: r.trials };
  });

  function upTo(pairs, y) {
    var n = 0;
    pairs.forEach(function (p) { if (p[0] <= y) n += p[1]; });
    return n;
  }

  function applyYear() {
    totals.devices = year === ALL ? DATA.devicesTotal : upTo(DATA.devicesByYear, year);
    totals.trials = year === ALL ? DATA.trialsTotal : upTo(DATA.trialsByYear, year);
    DATA.rows.forEach(function (r) {
      r.devices = year === ALL ? r.allTime.devices : upTo(r.devicesByYear, year);
      r.trials = year === ALL ? r.allTime.trials : upTo(r.trialsByYear, year);
      if (r.population >= DATA.minPopulation) {
        r.devicesPerM = r.devices / r.population * 1e6;
        r.trialsPerM = r.trials / r.population * 1e6;
      }
      // Gap: how much more present the country is in trials than in authorizations.
      // 0.5 is added to both counts so that a country with no device still gets a
      // finite ratio. Below GAP_MIN devices + trials the comparison is too fragile.
      r.gap = undefined;
      if (r.devices + r.trials >= GAP_MIN && totals.devices && totals.trials) {
        r.trialShare = r.trials / totals.trials;
        r.deviceShare = r.devices / totals.devices;
        r.gap = Math.log2(((r.trials + 0.5) / totals.trials) / ((r.devices + 0.5) / totals.devices));
      }
    });
  }
  applyYear();

  function gapText(r, short) {
    if (r.devices === 0) return short ? "trials only" : "In AI trials, but no FDA authorization";
    var x = Math.pow(2, Math.abs(r.gap));
    var times = (x >= 10 ? Math.round(x) : x.toFixed(1)) + "×";
    if (Math.abs(r.gap) < 1) return short ? "balanced" : "Balanced (" + times + " " + (r.gap > 0 ? "more in trials" : "more in authorizations") + ")";
    if (r.gap > 0) return short ? times + " trials" : times + " more present in trials than in authorizations";
    return short ? times + " auth." : times + " more present in authorizations than in trials";
  }

  var land = topojson.feature(TOPO, TOPO.objects.countries).features
    .filter(function (f) { return f.id !== "010"; }); // Antarctica: no data, a third of the map
  var landFC = { type: "FeatureCollection", features: land };
  var borders = topojson.mesh(TOPO, TOPO.objects.countries, function (a, b) { return a !== b; });
  var dots = DATA.rows.filter(function (r) { return r.dot; });

  // Main polygon of each country: anchors its label and frames the zoom
  // (France without French Guiana, the United States without Alaska).
  var mainPart = {};
  land.forEach(function (f) {
    var g = f.geometry;
    var part = g;
    if (g.type === "MultiPolygon") {
      var best = -1;
      g.coordinates.forEach(function (c) {
        var p = { type: "Polygon", coordinates: c };
        var a = d3.geoArea(p);
        if (a > best) { best = a; part = p; }
      });
    }
    mainPart[f.id] = { type: "Feature", geometry: part };
  });

  // Text width, measured with the page font so labels never collide
  var measureCtx = document.createElement("canvas").getContext("2d");
  function textWidth(text, size, weight) {
    measureCtx.font = weight + " " + size + "px Montserrat, Arial, sans-serif";
    return measureCtx.measureText(text).width;
  }

  function scaleFor(key) {
    return d3.scaleThreshold().domain(LAYERS[key].thresholds).range(LAYERS[key].ramp || RAMP);
  }
  // A country with devices or trials but under 1 million inhabitants (or without
  // population data) has no rate: hatched. Zero stays zero whatever the population.
  function hasValue(r, key) {
    if (LAYERS[key].gap) return !!r && r.gap !== undefined;
    if (!LAYERS[key].perM || !r) return true;
    return r[key] !== undefined || r[key.replace("PerM", "")] === 0;
  }
  function fill(r, key, naFill) {
    if (!hasValue(r, key)) return naFill;
    if (LAYERS[key].gap) return scaleFor(key)(r.gap);
    var n = r && r[key] !== undefined ? r[key] : 0;
    return n > 0 ? scaleFor(key)(n) : NONE;
  }
  // White text on the three darkest steps, navy text on the two lightest
  function isDark(color) {
    return color === RAMP[2] || color === RAMP[3] || color === RAMP[4] ||
      color === DIVERGING[0] || color === DIVERGING[1] || color === DIVERGING[5] || color === DIVERGING[6];
  }
  // Labels: which countries, in which order, with which value
  function labelValue(r) {
    if (layer === "gap") return r.gap === undefined ? null : gapText(r, true);
    return r[layer] > 0 ? LAYERS[layer].format(r[layer]) : null;
  }
  function labelRank(r) {
    return layer === "gap" ? r.devices + r.trials : r[layer];
  }

  function bins(key) {
    var L = LAYERS[key];
    var t = L.thresholds;
    var out = [{ label: "None", color: NONE }];
    if (L.perM) {
      out.push({ label: "Under " + plain(t[0]), color: RAMP[0] });
      for (var i = 0; i < t.length - 1; i++) {
        out.push({ label: plain(t[i]) + "–" + plain(t[i + 1]), color: RAMP[i + 1] });
      }
    } else {
      out.push({ label: "1–" + fmt(t[0] - 1), color: RAMP[0] });
      for (var j = 0; j < t.length - 1; j++) {
        out.push({ label: fmt(t[j]) + "–" + fmt(t[j + 1] - 1), color: RAMP[j + 1] });
      }
    }
    out.push({ label: (L.perM ? plain : fmt)(t[t.length - 1]) + "+", color: RAMP[RAMP.length - 1] });
    return out;
  }

  function tooltipHtml(name, r) {
    if (year !== ALL) name += " · up to " + year;
    var lines = [];
    if (layer === "gap") {
      if (r && r.gap !== undefined) {
        lines.push("<b>" + gapText(r, false) + "</b>");
        lines.push("Share of world AI trials: " + KIT.pct(r.trialShare * 100) + " (" + fmt(r.trials) + ")");
        lines.push("Share of FDA authorizations: " + KIT.pct(r.deviceShare * 100) + " (" + fmt(r.devices) + ")");
      } else {
        lines.push("<b>Too few devices and trials to compare</b>");
        lines.push(fmt(r ? r.trials : 0) + " AI clinical trials, " + fmt(r ? r.devices : 0) + " authorized AI devices");
      }
      return KIT.tip(KIT.escapeHtml(name), lines);
    }
    [measure, measure === "devices" ? "trials" : "devices"].forEach(function (m, i) {
      var n = r ? r[m] : 0;
      var M = MEASURES[m];
      var text = fmt(n) + " " + M.unit(n);
      if (r && r[m + "PerM"] !== undefined) text += " · " + rate(r[m + "PerM"]) + " per million people";
      else if (n) text += " · " + KIT.pct(n / totals[m] * 100) + " of the total";
      lines.push(i === 0 ? "<b>" + text + "</b>" : text);
    });
    if (r && r.population) {
      var p = r.population;
      lines.push("Population: " + (p >= 1e6 ? (p / 1e6).toFixed(p >= 1e7 ? 0 : 1) + " million" : fmt(p)) +
        (p < DATA.minPopulation ? " (too small for a rate)" : ""));
    } else if (perCapita && r && r[measure] > 0) {
      lines.push("No population data: no rate");
    }
    if (r && r.companies && r.companies.length && year === ALL) {
      lines.push("Main applicants: " + r.companies.map(function (c) {
        return KIT.escapeHtml(c[0]) + " (" + c[1] + ")";
      }).join(", "));
    }
    return KIT.tip(KIT.escapeHtml(name), lines);
  }

  // ---------- Legend: a stepped colour bar, as in print maps ----------
  function renderLegend(el) {
    if (!el) return;
    if (layer === "gap") { renderGapLegend(el); return; }
    var items = bins(layer);
    el.innerHTML =
      "<span class=\"map-legend-title\">" + KIT.escapeHtml(LAYERS[layer].title) + "</span>" +
      "<span class=\"map-legend-bar\">" + items.map(function (e, i) {
        return "<span class=\"map-legend-step" + (i === 0 ? " is-none" : "") + "\">" +
          "<span class=\"map-legend-color\" data-color=\"" + e.color + "\"></span>" +
          "<span class=\"map-legend-label\">" + KIT.escapeHtml(e.label) + "</span></span>";
      }).join("") +
      (LAYERS[layer].perM
        ? "<span class=\"map-legend-step is-na\"><span class=\"map-legend-color\"></span>" +
          "<span class=\"map-legend-label\">Under 1M people</span></span>"
        : "") + "</span>";
    el.querySelectorAll("[data-color]").forEach(function (s) { s.style.background = s.dataset.color; });
  }

  // Diverging legend: two arms around a neutral middle
  function renderGapLegend(el) {
    var labels = ["8×+", "4–8×", "2–4×", "Within 2×", "2–4×", "4–8×", "8×+"];
    el.innerHTML =
      "<span class=\"map-legend-title\">" + KIT.escapeHtml(LAYERS.gap.title) + "</span>" +
      "<span class=\"map-legend-bar is-diverging\">" + DIVERGING.map(function (c, i) {
        return "<span class=\"map-legend-step" + (i === 3 ? " is-mid" : "") + "\">" +
          "<span class=\"map-legend-color\" data-color=\"" + c + "\"></span>" +
          "<span class=\"map-legend-label\">" + labels[i] + "</span></span>";
      }).join("") +
      "<span class=\"map-legend-step is-na\"><span class=\"map-legend-color\"></span>" +
      "<span class=\"map-legend-label\">Too few to compare</span></span></span>" +
      "<span class=\"map-legend-arms\"><span>← More present in authorizations</span>" +
      "<span>More present in trials →</span></span>";
    el.querySelectorAll("[data-color]").forEach(function (s) { s.style.background = s.dataset.color; });
  }

  // =====================================================================
  // One map instance. mode "preview" (in the page) or "explore" (full screen).
  // =====================================================================
  function createMap(el, width, height, mode, animate) {
    var explore = mode === "explore";
    var pad = explore ? 24 : 4;
    var projection = d3.geoEqualEarth().fitExtent([[pad, pad], [width - pad, height - pad]], landFC);
    var path = d3.geoPath(projection);

    var svg = d3.select(el).append("svg")
      .attr("class", "map-svg" + (explore ? " is-explore" : ""))
      .attr("viewBox", [0, 0, width, height].join(" "))
      .attr("aria-hidden", "true");
    if (explore) svg.attr("width", width).attr("height", height);

    // Hatching for countries without a rate (under 1 million people)
    var naId = "map-na-" + mode;
    var naFill = "url(#" + naId + ")";
    svg.append("defs").append("pattern").attr("id", naId)
      .attr("width", 5).attr("height", 5).attr("patternUnits", "userSpaceOnUse")
      .attr("patternTransform", "rotate(45)")
      .call(function (pt) {
        pt.append("rect").attr("width", 5).attr("height", 5).attr("fill", "#f1f4f6");
        pt.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 5)
          .attr("stroke", "#c5d0d8").attr("stroke-width", 1.4);
      });

    // Ocean: catches clicks outside the countries (reset the view)
    var ocean = svg.append("rect").attr("class", "map-ocean").attr("width", width).attr("height", height);
    var zoomLayer = svg.append("g");

    var hovered = null;
    var countries = zoomLayer.append("g").selectAll("path").data(land).join("path")
      .attr("class", "map-country")
      .attr("d", path)
      .on("pointerenter pointermove", function (event, f) {
        if (hovered !== f.id) {
          hovered = f.id;
          outline.datum(f).attr("d", path).attr("display", null);
        }
        KIT.showTooltip(event, tooltipHtml(byId[f.id] ? byId[f.id].name : f.properties.name, byId[f.id]));
      })
      .on("pointerleave", function () {
        hovered = null;
        outline.attr("display", "none");
        KIT.hideTooltip();
      });

    zoomLayer.append("path").attr("class", "map-borders").attr("d", path(borders));
    // Hover outline drawn on top of every border
    var outline = zoomLayer.append("path").attr("class", "map-outline").attr("display", "none");

    // Places too small for a 1:110m map (Singapore, Hong Kong, Malta...): dots
    var overlay = svg.append("g");
    var dotG = overlay.selectAll("g.map-dot").data(dots).join("g").attr("class", "map-dot")
      .on("pointerenter pointermove", function (event, r) { KIT.showTooltip(event, tooltipHtml(r.name, r)); })
      .on("pointerleave", KIT.hideTooltip);
    dotG.append("circle").attr("class", "map-dot-hit").attr("r", 10);
    var dotMarks = dotG.append("circle").attr("class", "map-dot-mark").attr("r", explore ? 4.5 : 4);

    var labelG = overlay.append("g").attr("class", "map-labels");
    var transform = d3.zoomIdentity;
    var labelSize = explore ? 13 : 12;

    function screen(lonlat) { return transform.apply(projection(lonlat)); }

    // Label anchors, in map coordinates
    var anchors = {};
    land.forEach(function (f) {
      var part = mainPart[f.id];
      anchors[f.id] = { xy: path.centroid(part), area: path.area(part), bounds: path.bounds(part) };
    });

    // Greedy labelling: biggest values first; a label is placed only if its
    // country is large enough on screen and it overlaps no label already placed.
    function placeLabels(fade) {
      var k = transform.k;
      var placed = [];
      var picks = [];
      var rows = DATA.rows.filter(function (r) { return labelValue(r) !== null && anchors[r.id]; })
        .sort(function (a, b) { return labelRank(b) - labelRank(a); });
      var max = explore ? 60 : (width < 560 ? 2 : 5);
      rows.forEach(function (r) {
        if (picks.length >= max) return;
        var a = anchors[r.id];
        var off = LABEL_OFFSET[r.id];
        var useOffset = false;
        if (a.area * k * k < (explore ? 950 : 2600)) {
          if (off && picks.length < 4 && k < 2.5 && width >= 700) useOffset = true;
          else return;
        }
        var p = transform.apply(a.xy);
        var tx = p[0] + (useOffset ? off[0] : 0);
        var ty = p[1] + (useOffset ? off[1] : 0);
        var value = labelValue(r);
        var w = Math.max(textWidth(r.name, labelSize, 600), textWidth(value, labelSize, 700)) + 6;
        var h = labelSize * 2.3;
        var anchor = useOffset ? "start" : "middle";
        var x0 = anchor === "start" ? tx - 2 : tx - w / 2;
        var box = [x0, ty - h / 2, x0 + w, ty + h / 2];
        if (box[0] < 0 || box[2] > width || box[1] < 0 || box[3] > height) return;
        for (var i = 0; i < placed.length; i++) {
          var o = placed[i];
          if (box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) return;
        }
        placed.push(box);
        picks.push({
          r: r, x: tx, y: ty, anchor: anchor, value: value,
          leader: useOffset ? [p[0], p[1], tx - 4, ty - 6] : null,
          // White text only when the label fits inside its country; otherwise it
          // spills over the neighbours, so navy text with a white halo
          dark: !useOffset && isDark(fill(r, layer, naFill)),
          fits: w < (a.bounds[1][0] - a.bounds[0][0]) * k * 0.7,
          offset: useOffset
        });
      });

      var g = labelG.selectAll("g.map-label").data(picks, function (d) { return d.r.id; }).join(function (enter) {
        var e = enter.append("g").attr("class", "map-label");
        e.append("line").attr("class", "map-leader");
        var t = e.append("text");
        t.append("tspan").attr("class", "map-label-name").attr("x", 0).attr("dy", "-0.2em");
        t.append("tspan").attr("class", "map-label-value").attr("x", 0).attr("dy", "1.2em");
        if (fade) e.attr("opacity", 0).transition().delay(fade).duration(400).attr("opacity", 1);
        return e;
      });
      // White text on a dark fill when it fits inside the country. A label that
      // spills over its neighbours, or sits beside its country, gets a white halo.
      g.classed("is-light", function (d) { return d.dark && d.fits; })
        .classed("is-offset", function (d) { return d.offset || (d.dark && !d.fits); });
      g.select("line").attr("display", function (d) { return d.leader ? null : "none"; })
        .attr("x1", function (d) { return d.leader ? d.leader[0] : 0; })
        .attr("y1", function (d) { return d.leader ? d.leader[1] : 0; })
        .attr("x2", function (d) { return d.leader ? d.leader[2] : 0; })
        .attr("y2", function (d) { return d.leader ? d.leader[3] : 0; });
      g.select("text").attr("text-anchor", function (d) { return d.anchor; })
        .attr("font-size", labelSize)
        .attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
      g.select(".map-label-name").text(function (d) { return d.r.name; });
      g.select(".map-label-value").text(function (d) { return d.value; });
    }

    function positionDots() {
      dotG.attr("transform", function (r) { return "translate(" + screen(r.dot) + ")"; });
    }

    function paint(key, how) {
      if (how === "sweep") {
        countries.attr("fill", NONE).transition()
          .delay(function (f) { return Math.max(0, anchors[f.id].xy[0] / width) * 900; })
          .duration(600).ease(EASE)
          .attr("fill", function (f) { return fill(byId[f.id], key, naFill); });
        dotMarks.attr("fill", NONE).transition().delay(function (r) { return projection(r.dot)[0] / width * 900; })
          .duration(600).attr("fill", function (r) { return fill(r, key, naFill); });
        labelG.selectAll("*").remove();
        placeLabels(1300);
      } else if (how === "year") {
        countries.transition().duration(reduceMotion ? 0 : 260).attr("fill", function (f) { return fill(byId[f.id], key, naFill); });
        dotMarks.transition().duration(reduceMotion ? 0 : 260).attr("fill", function (r) { return fill(r, key, naFill); });
        placeLabels(0);
      } else if (how === "fade") {
        countries.transition().duration(600).ease(EASE).attr("fill", function (f) { return fill(byId[f.id], key, naFill); });
        dotMarks.transition().duration(600).attr("fill", function (r) { return fill(r, key, naFill); });
        labelG.selectAll("*").remove();
        placeLabels(250);
      } else {
        countries.attr("fill", function (f) { return fill(byId[f.id], key, naFill); });
        dotMarks.attr("fill", function (r) { return fill(r, key, naFill); });
        placeLabels(0);
      }
    }

    positionDots();
    var instance = { paint: paint };

    if (!explore) {
      // Preview: a click anywhere opens the full-screen map
      svg.on("click", function () { openExplorer(); });
      paint(layer, animate ? "sweep" : "static");
      return instance;
    }

    // ---------- Full screen: wheel zoom, drag, pinch, double-click, click a country ----------
    var frame = 0;
    var zoom = d3.zoom()
      .scaleExtent([1, 12])
      .translateExtent([[0, 0], [width, height]])
      .on("start", function () { svg.classed("is-dragging", true); })
      .on("end", function () { svg.classed("is-dragging", false); })
      .on("zoom", function (event) {
        transform = event.transform;
        zoomLayer.attr("transform", transform);
        positionDots();
        if (!frame) {
          frame = requestAnimationFrame(function () { frame = 0; placeLabels(0); });
        }
        if (event.sourceEvent) KIT.hideTooltip();
      });
    svg.call(zoom).on("dblclick.zoom", null);
    svg.on("dblclick", function (event) {
      svg.transition().duration(450).call(zoom.scaleBy, 2, d3.pointer(event));
    });

    var focused = null;
    function zoomToCountry(f) {
      var b = anchors[f.id].bounds;
      var dx = b[1][0] - b[0][0];
      var dy = b[1][1] - b[0][1];
      var k = Math.max(1, Math.min(8, 0.6 / Math.max(dx / width, dy / height)));
      var cx = (b[0][0] + b[1][0]) / 2;
      var cy = (b[0][1] + b[1][1]) / 2;
      svg.transition().duration(reduceMotion ? 0 : 750).ease(d3.easeCubicInOut)
        .call(zoom.transform, d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-cx, -cy));
    }
    function reset() {
      focused = null;
      svg.transition().duration(reduceMotion ? 0 : 650).ease(d3.easeCubicInOut).call(zoom.transform, d3.zoomIdentity);
    }
    countries.on("click", function (event, f) {
      if (event.defaultPrevented) return; // end of a drag
      event.stopPropagation();
      if (focused === f.id) { reset(); return; }
      focused = f.id;
      zoomToCountry(f);
    });
    ocean.on("click", function (event) {
      if (!event.defaultPrevented && transform.k > 1) reset();
    });

    instance.zoomBy = function (factor) { svg.transition().duration(350).call(zoom.scaleBy, factor); };
    instance.reset = reset;
    paint(layer, "static");
    return instance;
  }

  // =====================================================================
  // Page preview
  // =====================================================================
  var preview = null;

  function drawPreview(el, width, animate) {
    var height = Math.round(width * 0.47);
    el.classList.add("map-wrap");
    preview = createMap(el, width, height, "preview", animate);

    var open = document.createElement("button");
    open.type = "button";
    open.className = "map-open";
    open.setAttribute("aria-label", "Explore the map full screen");
    open.innerHTML = "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5\"/></svg>" +
      "<span>Explore the map</span>";
    open.addEventListener("click", function (e) { e.stopPropagation(); openExplorer(); });
    el.appendChild(open);
  }

  // =====================================================================
  // Full-screen explorer
  // =====================================================================
  var modal = null;
  var explorer = null;
  var lastFocus = null;

  function buildModal() {
    modal = document.createElement("div");
    modal.className = "map-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "map-modal-title");
    modal.innerHTML =
      "<div class=\"map-modal-head\">" +
        "<div class=\"map-modal-heading\">" +
          "<h3 id=\"map-modal-title\">" + KIT.escapeHtml(document.querySelector("#fig-world-map h3").textContent) + "</h3>" +
        "</div>" +
        "<button type=\"button\" class=\"map-close\" aria-label=\"Close the map\">" +
          "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M3 3l10 10M13 3 3 13\"/></svg></button>" +
        "<div class=\"map-modal-controls\">" +
          "<div class=\"map-toggles\">" +
            "<div class=\"chart-filters\" role=\"group\" aria-label=\"Choose what the map shows\">" +
              "<button type=\"button\" class=\"filter\" data-measure=\"devices\">Authorized devices</button>" +
              "<button type=\"button\" class=\"filter\" data-measure=\"trials\">AI clinical trials</button>" +
              "<button type=\"button\" class=\"filter\" data-measure=\"gap\">Trials vs authorizations</button>" +
            "</div>" +
            "<div class=\"chart-filters\" role=\"group\" aria-label=\"Count or rate\">" +
              "<button type=\"button\" class=\"filter\" data-scale=\"total\">Total</button>" +
              "<button type=\"button\" class=\"filter\" data-scale=\"perM\">Per million people</button>" +
            "</div>" +
          "</div>" +
          timeControlHtml() +
          "<div class=\"map-legend\" id=\"legend-map-modal\"></div>" +
        "</div>" +
      "</div>" +
      "<div class=\"map-modal-body\">" +
        "<div class=\"map-stage\"></div>" +
        "<div class=\"map-zoom\" role=\"group\" aria-label=\"Zoom\">" +
          "<button type=\"button\" data-zoom=\"in\" aria-label=\"Zoom in\" title=\"Zoom in\">+</button>" +
          "<button type=\"button\" data-zoom=\"out\" aria-label=\"Zoom out\" title=\"Zoom out\">−</button>" +
          "<button type=\"button\" data-zoom=\"reset\" aria-label=\"Show the whole world\" title=\"Show the whole world\">" +
            "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><circle cx=\"8\" cy=\"8\" r=\"5.5\"/><path d=\"M2.5 8h11M8 2.5c-2 2-2 9 0 11M8 2.5c2 2 2 9 0 11\"/></svg></button>" +
        "</div>" +
        "<p class=\"map-help\">" + (window.matchMedia("(pointer: coarse)").matches
          ? "Pinch to zoom · drag to move · tap a country to zoom on it"
          : "Scroll to zoom · drag to move · click a country to zoom on it · Esc to close") + "</p>" +
      "</div>";
    document.body.appendChild(modal);

    modal.querySelector(".map-close").addEventListener("click", closeExplorer);
    bindToggles(modal);
    bindTime(modal);
    modal.querySelectorAll("[data-zoom]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!explorer) return;
        if (b.dataset.zoom === "in") explorer.zoomBy(2);
        else if (b.dataset.zoom === "out") explorer.zoomBy(0.5);
        else explorer.reset();
      });
    });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("is-open")) return;
      if (e.key === "Escape") closeExplorer();
      if (e.key === "Tab") { // keep the focus inside the dialog
        var f = modal.querySelectorAll("button");
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var timer;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { if (modal.classList.contains("is-open")) drawExplorer(); }, 150);
    });
  }

  function drawExplorer() {
    var stage = modal.querySelector(".map-stage");
    stage.innerHTML = "";
    explorer = createMap(stage, stage.clientWidth, stage.clientHeight, "explore", false);
  }

  function openExplorer() {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    KIT.hideTooltip();
    syncControls();
    syncTime();
    document.documentElement.classList.add("map-modal-open");
    modal.classList.add("is-open");
    drawExplorer();
    modal.querySelector(".map-close").focus();
  }

  function closeExplorer() {
    modal.classList.remove("is-open");
    document.documentElement.classList.remove("map-modal-open");
    KIT.hideTooltip();
    explorer = null;
    modal.querySelector(".map-stage").innerHTML = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ---------- Time slider and play button, shared by the page and the full-screen map ----------
  var PLAY_ICON = "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M5 3.2v9.6L12.6 8z\"/></svg>";
  var PAUSE_ICON = "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M4.5 3h2.6v10H4.5zM8.9 3h2.6v10H8.9z\"/></svg>";
  var timer = null;

  function timeControlHtml() {
    return "<div class=\"map-time\">" +
      "<button type=\"button\" class=\"map-play\" aria-label=\"Play the years from " + YEAR_MIN + "\">" + PLAY_ICON + "</button>" +
      "<div class=\"map-time-track\">" +
        "<input type=\"range\" class=\"map-range\" min=\"" + YEAR_MIN + "\" max=\"" + (YEAR_MAX + 1) + "\" step=\"1\" value=\"" + (YEAR_MAX + 1) + "\" aria-label=\"Show devices and trials up to this year\">" +
        "<span class=\"map-time-ticks\" aria-hidden=\"true\"><span>" + YEAR_MIN + "</span><span>All</span></span>" +
      "</div>" +
      "<output class=\"map-year\" aria-live=\"polite\"></output>" +
    "</div>";
  }

  function yearLabel() { return year === ALL ? "All years" : "Up to " + year; }

  function syncTime() {
    document.querySelectorAll(".map-range").forEach(function (input) {
      input.value = year === ALL ? YEAR_MAX + 1 : year;
      input.setAttribute("aria-valuetext", yearLabel());
      var pct = (input.value - input.min) / (input.max - input.min) * 100;
      input.style.setProperty("--fill", pct + "%");
    });
    document.querySelectorAll(".map-year").forEach(function (o) { o.textContent = yearLabel(); });
    document.querySelectorAll(".map-play").forEach(function (b) {
      b.innerHTML = timer ? PAUSE_ICON : PLAY_ICON;
      b.setAttribute("aria-label", timer ? "Pause" : "Play the years from " + YEAR_MIN);
      b.classList.toggle("is-playing", !!timer);
    });
  }

  function setYear(v) {
    var next = v > YEAR_MAX ? ALL : v;
    if (next === year) return;
    year = next;
    applyYear();
    syncTime();
    if (preview) preview.paint(layer, "year");
    if (explorer) explorer.paint(layer, "year");
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    syncTime();
  }

  function play() {
    if (timer) { stop(); return; }
    if (year === ALL || year >= YEAR_MAX) setYear(YEAR_MIN);
    timer = setInterval(function () {
      if (year === ALL) { stop(); return; }
      setYear(year + 1);       // after the last year comes "All", then it stops
      if (year === ALL) stop();
    }, 750);
    syncTime();
  }

  function bindTime(root) {
    root.querySelectorAll(".map-range").forEach(function (input) {
      input.addEventListener("input", function () {
        if (timer) stop();
        setYear(+input.value);
      });
    });
    root.querySelectorAll(".map-play").forEach(function (b) { b.addEventListener("click", play); });
  }

  // ---------- Toggles, shared by the page and the full-screen map ----------
  function syncControls() {
    document.querySelectorAll("#fig-world-map [data-measure], .map-modal [data-measure]").forEach(function (b) {
      var on = b.dataset.measure === measure;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("#fig-world-map [data-scale], .map-modal [data-scale]").forEach(function (b) {
      var on = (b.dataset.scale === "perM") === perCapita;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      // A ratio of two shares does not depend on the population: no scale toggle
      b.parentNode.hidden = measure === "gap";
    });
    renderLegend(document.getElementById("legend-map"));
    renderLegend(document.getElementById("legend-map-modal"));
  }

  function update() {
    var key = layerKey();
    if (key === layer) return;
    layer = key;
    syncControls();
    var how = reduceMotion ? "static" : "fade";
    if (preview) preview.paint(layer, how);
    if (explorer) explorer.paint(layer, how);
  }

  function bindToggles(root) {
    root.querySelectorAll("[data-measure]").forEach(function (b) {
      b.addEventListener("click", function () { measure = b.dataset.measure; update(); });
    });
    root.querySelectorAll("[data-scale]").forEach(function (b) {
      b.addEventListener("click", function () { perCapita = b.dataset.scale === "perM"; update(); });
    });
  }

  bindToggles(document.getElementById("fig-world-map"));
  var toggles = document.querySelector("#fig-world-map .map-toggles");
  if (toggles) {
    toggles.insertAdjacentHTML("afterend", timeControlHtml());
    bindTime(document.getElementById("fig-world-map"));
  }

  syncControls();
  syncTime();
  function cellRate(v) { return v === undefined ? "–" : rate(v); }
  KIT.addTable("fig-world-map",
    ["Country", "FDA-authorized AI devices (applicant)", "Devices per million people",
      "AI clinical trials (sites)", "Trials per million people", "Trials vs authorizations"],
    DATA.rows.map(function (r) {
      return [r.name, fmt(r.devices), cellRate(r.devicesPerM), fmt(r.trials), cellRate(r.trialsPerM),
        r.gap === undefined ? "–" : gapText(r, true)];
    }));
  KIT.register("chart-world-map", drawPreview);
})();
