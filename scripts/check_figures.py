"""Check that every figure quoted on the website matches the data.

Each check recomputes a figure from data/chart-data.js (built by prepare_data.py)
or from the raw files in data/raw, formats it the way the website writes it, and
looks for that exact text in index.html. A figure that changed in the data but
not on the page, or a typo on the page, is reported as a mismatch.

Two figures come from external sources and cannot be recomputed here; they are
listed at the end so they can be checked by hand.

Only pandas is needed. Run from the repository root after prepare_data.py:
    python scripts/check_figures.py
"""

import json
import re
import statistics
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"


def load_chart_data():
    text = (ROOT / "data" / "chart-data.js").read_text(encoding="utf-8")
    return json.loads(text.split("= ", 1)[1].rstrip().rstrip(";"))


def page_text():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S)
    # Keep the accessible descriptions, they quote figures too
    html = re.sub(r'aria-label="([^"]*)"', r"> \1 <", html)
    text = re.sub(r"<[^>]+>", " ", html)
    for entity, char in (("&amp;", "&"), ("&nbsp;", " "), ("&lt;", "<"), ("&gt;", ">")):
        text = text.replace(entity, char)
    return " ".join(text.split())


def fmt(n):
    return f"{n:,}"


def pct(value, digits=0):
    return f"{value:.{digits}f}%"


def latest(pattern):
    files = sorted(RAW.glob(pattern))
    return files[-1] if files else None


def main():
    d = load_chart_data()
    text = page_text()
    checks = []

    def check(section, label, expected):
        checks.append((section, label, expected, expected in text))

    # ---------- Key figures and Q1 ----------
    s = d["summary"]
    per_year = {r["year"]: r["count"] for r in d["perYear"]}
    check("Key figures", "devices on the FDA list", fmt(s["total"]))
    check("Q1", "authorizations in 2020", f"{s['count2020']} AI devices in 2020")
    check("Q1", "authorizations in 2025", f"the FDA authorized {s['count2025']}")
    ratio = s["count2025"] / s["count2020"]
    check("Q1", f"growth 2020 to 2025 (x{ratio:.2f})", "almost tripled" if 2.75 <= ratio < 3 else "tripled")
    check("Q1", "fewer than 30 a year until 2017",
          "fewer than 30" if max(c for y, c in per_year.items() if y <= 2017) < 30 else "!")
    check("Q1", "authorizations in 2020, before the action plan", f"it had already authorized {s['count2020']} devices in 2020")
    check("Q1", "authorizations in 2024, year of the update guidance", f"a year with {per_year[2024]} authorizations")
    check("Q1", "devices before 2012", f"{s['total'] - sum(per_year.values())} devices authorized before 2012")
    check("Q1", "devices on the radial chart since 2016", f"({fmt(len(d['devices']))} of {fmt(s['total'])})")

    # ---------- Q2 ----------
    w = {r["group"]: r for r in d["waffle"]}
    check("Q2", "radiology squares out of 100", f"Out of 100 AI devices, {w['Radiology']['squares']} are in radiology")
    check("Q2", "radiology devices", fmt(w["Radiology"]["count"]) + " devices")
    f = d["functions"]
    panel = {p["label"]: p for p in f["panels"]}
    check("Q2", "devices with annotated functions", f"{fmt(f['devicesAnnotated'])} devices whose AI function")
    seg, mea = panel["Segmentation or localization"], panel["Measurement or quantification"]
    cla = panel["Classification or diagnosis"]
    labels = pd.read_csv(RAW / "fda_ai_output_labels_v1.3.0.csv")
    check("Q2", "devices without annotations", f"do not cover the {s['total'] - labels['submission_number'].nunique()} other devices")
    check("Q2", "segmentation in 2025", f"{seg['values'][-1]} devices outlined structures")
    check("Q2", "measurement in 2025", f"{mea['values'][-1]} measured them")
    check("Q2", "classification in 2025", f"only {cla['values'][-1]} produced a classification")
    check("Findings", "segmentation, all years", f"({seg['total']} of the {fmt(f['devicesAnnotated'])} annotated devices)")
    check("Findings", "measurement, all years", f"measuring them ({mea['total']})")

    devices = pd.read_csv(RAW / "fda_ai_devices_2026-06-29.csv")
    rad = devices[devices["medical_specialty"] == "Radiology"]
    check("Findings", "radiology cleared through 510(k)",
          f"({rad['regulatory_pathway'].str.contains('510').mean() * 100:.1f}%)")
    makers = r"\bGE\b|Siemens|Philips|Canon|United Imaging|Samsung|FUJIFILM|Fujifilm|Hologic"
    share = rad["company"].str.contains(makers, regex=True).mean() * 100
    check("Findings", f"share of radiology from 8 imaging manufacturers ({share:.1f}%)", f"about {round(share, -1):.0f}%")

    sf = d["specialtyFunctions"]
    share = {(c["row"], c["column"]): round(c["share"]) for c in sf["cells"]}
    check("Q2", "radiology devices that outline", f"In radiology,\n{share[('Radiology', 'Outline')]}% of the devices outline"
          .replace("\n", " "))
    check("Q2", "radiology devices that classify", f"only {share[('Radiology', 'Classify or diagnose')]}% classify or diagnose")
    check("Q2", "hematology devices that classify", f"{share[('Hematology', 'Classify or diagnose')]}% of hematology devices")
    check("Q2", "gastroenterology devices that detect", f"{share[('Gastroenterology-Urology', 'Detect or alert')]}% of gastroenterology devices")
    check("Findings", "radiology diagnosis share", f"for a diagnosis ({share[('Radiology', 'Classify or diagnose')]}% of its devices)")
    check("Findings", "cardiovascular diagnosis share", f"cardiovascular ({share[('Cardiovascular', 'Classify or diagnose')]}%)")
    check("Q2", "annotated devices in the heatmap", f"Based on the {fmt(sum(r['devices'] for r in sf['rows']))} devices with an annotated AI function")

    # ---------- Q3 ----------
    r = d["research"]
    growth = {g["key"]: g for g in r["growth"]["series"]}
    check("Q3", "publications growth 2016 to 2025", f"multiplied by {round(growth['Publications']['index'][-1])}")
    check("Q3", "trials growth 2016 to 2025", f"grew about {round(growth['Clinical trials']['index'][-1])} times")
    ppd = {p["group"]: p["rows"] for p in r["papersPerDevice"]["series"]}
    check("Q3", "neurology papers per device", f"Neurology publishes {round(ppd['Neurology'][-1]['ratio'])} AI papers")
    check("Q3", "radiology papers per device", f"about {round(ppd['Radiology'][-1]['ratio'])} AI publications")
    check("Q3", "radiology papers per device in 2018", f"down from {round(ppd['Radiology'][0]['ratio'])} in 2018")
    check("Q3", "cardiovascular papers per device", f"{round(ppd['Cardiovascular'][-1]['ratio'])} papers per device")
    rows = [x for x in r["trialStatus"]["rows"] if 2019 <= x["year"] <= 2022]
    total = sum(x["total"] for x in rows)
    check("Q3", "unknown status, trials started 2019-2022",
          pct(sum(x["Unknown"] for x in rows) / total * 100) + " now have an")
    check("Q3", "stopped or withdrawn, 2019-2022", f"Only {pct(sum(x['Stopped'] for x in rows) / total * 100)} were officially stopped")
    by_design = {}
    for size, k in r["enrollment"]["points"]:
        by_design.setdefault(r["enrollment"]["keys"][k], []).append(size)
    check("Q3", "trials with actual enrollment", f"({fmt(len(r['enrollment']['points']))} trials)")
    check("Q3", "median randomized trial", f"included a median of {round(statistics.median(by_design['Randomized']))} people")
    check("Q3", "median observational trial", f"a median of {round(statistics.median(by_design['Observational']))}")
    ci = {x["year"]: x for x in r["medianCI"]}
    check("More charts", "randomized trials started in 2018", f"In 2018, with only {ci[2018]['n']} trials")
    check("More charts", "2018 confidence interval",
          f"between {round(ci[2018]['low'])} and {round(ci[2018]['high'])} participants")
    check("More charts", "randomized trials started in 2025", f"in 2025, with {ci[2025]['n']} trials")
    check("More charts", "2025 confidence interval", f"between {round(ci[2025]['low'])} and {round(ci[2025]['high'])}.")
    check("Data", "AI trials downloaded", f"{fmt(r['trialCount'])} AI, machine-learning")

    # ---------- Map and origin ----------
    o = d["origin"]
    country = {c["country"]: c for c in o["countries"]}
    check("Origin", "devices with a known address", f"{fmt(o['known'])} devices with a known address")
    check("Origin", "US share of devices", f"{country['United States']['count']} of the {fmt(o['known'])} devices with a known address ({pct(country['United States']['share'])})")
    check("Origin", "foreign share", f"other {pct(o['foreignShare'])} come from {o['countryCount'] - 1} countries")
    check("Origin", "Aidoc devices", f"Aidoc alone has {dict(country['Israel']['topCompanies'])['Aidoc']} devices")
    check("Origin", "devices without an address", f"{o['unknown']} PMA devices have no address")
    b = o["before"]
    check("Origin", "US devices 1995-2015", f"{b['United States']} of the {b['total']} AI devices came from US companies")
    y25 = next(x for x in o["byYear"] if x["year"] == 2025)
    check("Origin", "foreign share in 2025", f"in 2025, {pct((1 - y25['United States'] / y25['total']) * 100)} came from abroad")
    check("Origin", "European devices in 2025", f"European companies obtained {y25['Europe']} authorizations, {pct(y25['Europe'] / y25['total'] * 100)}")
    check("Origin", "Asian devices in 2025", f"Asian companies {y25['Asia']}")

    m = d["worldMap"]
    mrow = {x["name"]: x for x in m["rows"]}
    check("Map", "China trials", f"China take part in {fmt(mrow['China']['trials'])} AI clinical trials")
    check("Map", "US trials", f"United States ({fmt(mrow['United States']['trials'])})")
    check("Map", "China devices", f"only {mrow['China']['devices']} FDA authorizations")
    check("Map", "US devices", f"against {mrow['United States']['devices']} for American ones")
    check("Map", "Turkey", f"Turkey ({mrow['Turkey']['trials']} trials, {mrow['Turkey']['devices']} device)")
    check("Map", "Egypt", f"Egypt ({mrow['Egypt']['trials']} trials, none)" if mrow["Egypt"]["devices"] == 0 else "!")
    check("Map", "Israel", f"more authorizations ({mrow['Israel']['devices']}) than it runs trials ({mrow['Israel']['trials']})")
    check("Map", "Israel per million", f"Israel leads by far with {round(mrow['Israel']['devicesPerM'])} authorizations")
    check("Map", "trials with a known location", f"{fmt(m['trialsTotal'])} trials have a known location")
    check("Map", "trials without a location", f"the {m['trialsNoCountry']} without one")

    # ---------- Q4 ----------
    i = d["incidents"]
    check("Q4", "devices recalled", f"{i['devicesRecalled']} AI devices recalled at least once, {i['recalledShare']}%")
    check("Q4", "recall events", f"of the {i['events']} recall events")
    check("Q4", "software share of events", f"{i['softwareShare']}%")
    check("Q4", "median months to first recall", f"{i['medianMonths']} months")
    check("Q4", "recalled within a year", f"{i['withinYear']}% were recalled within a year")
    check("Q4", "recalled within two years", f"{i['withinTwoYears']}% within two years")
    check("Q4", "recalls before authorization", f"the {i['beforeAuthorization']} recalls dated before")
    check("Q4", "devices with one of nine outputs", f"Based on the {fmt(i['annotatedDevices'])} devices")
    check("Q4", "annotated devices with only other outputs",
          f"the {f['devicesAnnotated'] - i['annotatedDevices']} other annotated devices only have outputs labelled")
    check("Data", "totals explained", f"all {fmt(s['total'])} devices for the counts, {fmt(o['known'])} with a known company address")
    fn = {x["function"]: x for x in i["byFunction"]}
    acting = [fn[k] for k in ("Control or automation", "Recommendation or planning", "Image reconstruction or enhancement")]
    check("Q4", "recall share, acting AI",
          f"recalled in {min(round(x['share']) for x in acting)}% to {max(round(x['share']) for x in acting)}%")
    check("Q4", "recall share, detection", f"against {round(fn['Detection or alert']['share'])}% for devices that detect")
    check("Q4", "recall share, documentation", f"{fn['Documentation or summary']['share']}% for those that write documentation")
    check("Q4", "software recall share, acting AI",
          f"{min(round(x['softwareShare']) for x in acting)}% to {max(round(x['softwareShare']) for x in acting)}%")
    rates = [x["total"] / x["market"] * 100 for x in i["byYear"]]
    check("More charts", "recall events per 100 devices", f"between {min(rates):.1f} and {max(rates):.1f} recall events")
    check("More charts", "recall events before 2016", f"the {i['events'] - sum(x['total'] for x in i['byYear'])} events before 2016")
    mau = i["maude"]
    check("Explorer", "devices without one of the nine outputs",
          f"not specified for {s['total'] - i['annotatedDevices']} devices")
    b = i["baseline"]
    br = {r["key"]: r for r in b["rows"]}

    def short(v):
        return f"{v:.1f}".removesuffix(".0")

    check("Q4", "baseline: AI devices compared", f"Of the {fmt(br['ai']['devices'])} AI devices cleared")
    check("Q4", "baseline: AI recall share", f"{br['ai']['share']}% were recalled at least once")
    check("Q4", "baseline: other devices compared", f"({fmt(b['otherDevices'])} other devices)")
    check("Q4", "baseline: expected, same years", f"recalled in {br['year']['share']}% of cases")
    check("Q4", "baseline: expected, same years and panels", f"{br['panel']['share']}% would be expected")
    check("Q4", "baseline: AI software share", f"{short(br['ai']['softwareShare'])}% of AI devices had a software recall")
    check("Q4", "baseline: software, same years", f"the {br['year']['softwareShare']}% of the other devices")
    ratio_soft = br["ai"]["softwareShare"] / br["year"]["softwareShare"]
    check("Q4", f"baseline: software ratio (x{ratio_soft:.2f})", "three times" if 2.75 <= ratio_soft < 3.5 else "!")
    check("Q4", "baseline: software, same years and panels", f"including {br['panel']['softwareShare']}% for software")
    check("Q4", "baseline: software, expected in the same specialties", f"close to the {br['panel']['softwareShare']}% expected")
    check("Q4", "baseline: AI below similar devices",
          "not recalled more often than similar devices" if br["ai"]["share"] <= br["panel"]["share"] else "!")
    check("Q4", "MAUDE reports", f"holds {fmt(mau['reports'])} reports for {mau['products']} products")
    check("Q4", "MAUDE injuries and deaths", f"including {fmt(mau['injuries'])} injuries and {mau['deaths']} deaths")
    check("Q4", "MAUDE share of the top five products", f"{mau['top5Share']}% of these reports concern five products")
    recalls = pd.read_csv(latest("fda_ai_recalls_*.csv"), keep_default_na=False)
    check("Data", "recalled products downloaded", f"{len(recalls)} recalled products linked to {i['devicesRecalled']} AI devices")

    # ---------- More charts ----------
    g = {(x["specialty"], x["year"]): x["count"] for x in d["grouped"]["rows"]}
    check("More charts", "radiology 2023 to 2025", f"from {g[('Radiology', '2023')]} to {g[('Radiology', '2025')]} authorizations")
    others = max(sum(v for (sp, yr), v in g.items() if sp != "Radiology" and yr == year) for year in d["grouped"]["years"])
    check("More charts", f"next four specialties together (max {others})", "never pass 65" if others <= 65 else "!")
    check("More charts", "510(k) share", f"{round(s['pathway510kShare'])}% of AI devices were cleared")
    check("More charts", "radiology cumulative", f"radiology reaches {fmt(w['Radiology']['count'])} devices")
    check("More charts", "other specialties cumulative", f"together add up to {s['total'] - w['Radiology']['count']}")
    c = d["companies"]
    check("More charts", "companies with one device", f"{c['single']} of the {c['companyCount']} companies")
    top = dict(c["top"])
    check("More charts", "GE HealthCare devices", f"GE HealthCare ({top['GE HealthCare']})")
    check("More charts", "Siemens Healthineers devices", f"Siemens Healthineers ({top['Siemens Healthineers']})")
    pmas = [p for p in d["pathwayDates"]["points"] if d["pathwayDates"]["keys"][p[1]] == "PMA"]
    check("More charts", "PMA approvals", f"The {len(pmas)} PMA approvals")

    # ---------- Report ----------
    width = max(len(label) for _, label, _, _ in checks)
    bad = [x for x in checks if not x[3]]
    for section, label, expected, ok in checks:
        print(f"{'ok ' if ok else 'XX '} {section:<12} {label:<{width}}  {expected}")
    print(f"\n{len(checks) - len(bad)} of {len(checks)} figures match the data.")
    print("To check by hand (external sources): 0 devices based on generative AI or LLMs (The Medical Futurist, "
          "September 2026), 2.4% of supporting studies randomized (JAMA Network Open, 2025).")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
