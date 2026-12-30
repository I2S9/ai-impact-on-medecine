// Device explorer: search and filter the 1,524 AI-enabled devices one by one.
// Data: DEVICE_DATA (data/devices-data.js), built by scripts/prepare_data.py.
// Plain DOM, no D3, so that it also works when the chart libraries do not load.

(function () {
  "use strict";

  var DATA = window.DEVICE_DATA;
  var root = document.getElementById("explorer-app");
  if (!DATA || !root) return;

  var PAGE = window.matchMedia("(max-width: 820px)").matches ? 10 : 25;
  var COL = {};
  DATA.columns.forEach(function (c, i) { COL[c] = i; });
  var rows = DATA.rows;

  var els = {
    search: document.getElementById("explorer-search"),
    specialty: document.getElementById("explorer-specialty"),
    output: document.getElementById("explorer-output"),
    pathway: document.getElementById("explorer-pathway"),
    recalled: document.getElementById("explorer-recalled"),
    count: document.getElementById("explorer-count"),
    body: document.getElementById("explorer-body"),
    more: document.getElementById("explorer-more"),
    reset: document.getElementById("explorer-reset")
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmt(n) { return n.toLocaleString("en-US"); }

  // Searchable text, lower case and without accents
  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  var haystack = rows.map(function (r) {
    return norm([r[COL.name], r[COL.company], r[COL.submission], DATA.countries[r[COL.country]] || ""].join(" "));
  });

  function fdaLink(id) {
    var base = "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/";
    if (id.indexOf("DEN") === 0) return base + "cfpmn/denovo.cfm?ID=" + id;
    if (id.charAt(0) === "P") return base + "cfpma/pma.cfm?id=" + id;
    return base + "cfpmn/pmn.cfm?ID=" + id;
  }

  function fillSelect(select, values, counts) {
    values.forEach(function (v) {
      var o = document.createElement("option");
      o.value = v.value;
      o.textContent = v.label + " (" + fmt(counts[v.value] || 0) + ")";
      select.appendChild(o);
    });
  }

  // Options, with the number of devices behind each
  var bySpecialty = {}, byPathway = {}, byOutput = {};
  rows.forEach(function (r) {
    bySpecialty[r[COL.specialty]] = (bySpecialty[r[COL.specialty]] || 0) + 1;
    byPathway[r[COL.pathway]] = (byPathway[r[COL.pathway]] || 0) + 1;
    DATA.outputs.forEach(function (o, i) { if (r[COL.outputs] & (1 << i)) byOutput[i] = (byOutput[i] || 0) + 1; });
  });
  fillSelect(els.specialty, Object.keys(bySpecialty).sort(function (a, b) { return bySpecialty[b] - bySpecialty[a]; })
    .map(function (s) { return { value: s, label: s }; }), bySpecialty);
  fillSelect(els.output, DATA.outputs.map(function (o, i) { return { value: String(i), label: o }; }), byOutput);
  fillSelect(els.pathway, ["510(k)", "De Novo", "PMA"].map(function (p) { return { value: p, label: p }; }), byPathway);

  var shown = PAGE;
  var matches = rows;

  function filter() {
    var words = norm(els.search.value).split(/\s+/).filter(Boolean);
    var sp = els.specialty.value, out = els.output.value, pw = els.pathway.value, rec = els.recalled.checked;
    var bit = out === "" ? 0 : 1 << Number(out);
    matches = rows.filter(function (r, i) {
      if (sp && r[COL.specialty] !== sp) return false;
      if (pw && r[COL.pathway] !== pw) return false;
      if (bit && !(r[COL.outputs] & bit)) return false;
      if (rec && !r[COL.recalls]) return false;
      for (var k = 0; k < words.length; k++) if (haystack[i].indexOf(words[k]) === -1) return false;
      return true;
    });
    shown = PAGE;
    render();
  }

  function outputsOf(mask) {
    var out = [];
    DATA.outputs.forEach(function (o, i) { if (mask & (1 << i)) out.push(o); });
    return out;
  }

  function rowHtml(r) {
    var outs = outputsOf(r[COL.outputs]);
    var recalls = r[COL.recalls];
    var country = DATA.countries[r[COL.country]] || "Unknown";
    return "<tr>" +
      "<td data-label=\"Device\"><a href=\"" + fdaLink(r[COL.submission]) + "\" target=\"_blank\" rel=\"noopener\">" +
        escapeHtml(r[COL.name]) + "</a><span class=\"explorer-id\">" + escapeHtml(r[COL.submission]) + "</span></td>" +
      "<td data-label=\"Company\">" + escapeHtml(r[COL.company]) + "<span class=\"explorer-sub\">" + escapeHtml(country) + "</span></td>" +
      "<td data-label=\"Specialty\">" + escapeHtml(r[COL.specialty]) + "</td>" +
      "<td data-label=\"Decision\">" + escapeHtml(r[COL.date]) + "<span class=\"explorer-sub\">" + escapeHtml(r[COL.pathway]) + "</span></td>" +
      "<td data-label=\"What the AI produces\">" + (outs.length
        ? outs.map(function (o) { return "<span class=\"tag\">" + escapeHtml(o) + "</span>"; }).join(" ")
        : "<span class=\"explorer-sub\">Not specified</span>") + "</td>" +
      "<td data-label=\"Recalls\">" + (recalls
        ? "<span class=\"explorer-recall\">" + recalls + (recalls > 1 ? " recalls" : " recall") + "</span>"
        : "<span class=\"explorer-sub\">None</span>") + "</td>" +
      "</tr>";
  }

  function render() {
    var n = matches.length;
    els.count.textContent = n === rows.length
      ? "All " + fmt(n) + " devices, newest first"
      : fmt(n) + " of " + fmt(rows.length) + " devices" + (n ? ", newest first" : "");
    els.body.innerHTML = n
      ? matches.slice(0, shown).map(rowHtml).join("")
      : "<tr><td colspan=\"6\" class=\"explorer-empty\">No device matches these filters.</td></tr>";
    var left = n - shown;
    els.more.hidden = left <= 0;
    els.more.textContent = "Show " + fmt(Math.min(PAGE, left)) + " more (" + fmt(left) + " left)";
  }

  var timer;
  els.search.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(filter, 120); });
  [els.specialty, els.output, els.pathway, els.recalled].forEach(function (el) { el.addEventListener("change", filter); });
  els.more.addEventListener("click", function () { shown += PAGE; render(); });
  els.reset.addEventListener("click", function () {
    els.search.value = ""; els.specialty.value = ""; els.output.value = ""; els.pathway.value = ""; els.recalled.checked = false;
    filter();
  });

  root.hidden = false;
  filter();
})();
