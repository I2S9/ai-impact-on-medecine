"""Prepare the data behind the charts of "AI at the Doctor's".

Input : data/raw/fda_ai_devices_2026-06-29.csv
        FDA list of AI-enabled medical devices (snapshot of 29 June 2026),
        as published in Wang et al. (2026), "Clinical-function annotations for
        1524 US artificial intelligence medical-device authorizations", v1.3.0,
        CC BY 4.0 - https://github.com/wang177777/fda-ai-clinical-function-annotations
        data/raw/fda_ai_output_labels_v1.3.0.csv
        What each device produces (output labels of the same release, one row
        per device and label; a device can have several labels).
        data/raw/clinicaltrials_ai_<date>.csv and data/raw/pubmed_ai_counts_<date>.csv
        AI clinical trials and AI publication counts, downloaded by
        scripts/fetch_q3_data.py (section "From papers to patients").
        data/raw/fda_ai_origin_<date>.csv
        Country of the applicant of each device (openFDA), downloaded by
        scripts/fetch_origin_data.py (section "Where the devices come from").
        data/raw/fda_ai_recalls_<date>.csv and fda_ai_maude_<date>.csv
        Recalls and adverse-event reports of the AI devices, from scripts/fetch_q4_data.py (Q4).
        data/raw/population_<year>.csv
        World Bank population (and Taiwan), from scripts/fetch_population.py (world map rates).
        data/raw/country_lookup.csv
        ISO codes, map ids and ClinicalTrials.gov names of every country (world map).

Output: data/chart-data.js  (window.CHART_DATA = {...}, loaded by js/charts.js)

Run from the repository root:
    python scripts/prepare_data.py
"""

import json
import math
import re
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "fda_ai_devices_2026-06-29.csv"
LABELS = ROOT / "data" / "raw" / "fda_ai_output_labels_v1.3.0.csv"
OUT = ROOT / "data" / "chart-data.js"

# The three largest FDA specialty panels get their own colour; the rest is "Other".
MAIN_GROUPS = ["Radiology", "Cardiovascular", "Neurology"]
PATHWAYS = {"510k": "510(k)", "de_novo": "De Novo", "pma": "PMA"}
LAST_FULL_YEAR = 2025


def load():
    df = pd.read_csv(RAW, parse_dates=["date_of_final_decision"])
    # Fix a spelling error present in the original FDA file.
    df["medical_specialty"] = df["medical_specialty"].replace(
        {"Clinical Toxcicology": "Clinical Toxicology"}
    )
    df["year"] = df["date_of_final_decision"].dt.year
    df["group"] = df["medical_specialty"].where(
        df["medical_specialty"].isin(MAIN_GROUPS), "Other"
    )
    df["pathway"] = df["regulatory_pathway"].map(PATHWAYS)
    return df


def per_year(df):
    """Bar chart: authorizations per year."""
    years = range(2012, int(df["year"].max()) + 1)
    counts = df["year"].value_counts()
    return [
        {"year": y, "count": int(counts.get(y, 0)), "partial": y > LAST_FULL_YEAR}
        for y in years
    ]


def top_specialties(df, n):
    return df["medical_specialty"].value_counts().head(n).index.tolist()


def grouped(df):
    """Grouped bar chart: top 5 specialties, last three full years."""
    years = [LAST_FULL_YEAR - 2, LAST_FULL_YEAR - 1, LAST_FULL_YEAR]
    rows = []
    for spec in top_specialties(df, 5):
        sub = df[df["medical_specialty"] == spec]
        for y in years:
            rows.append({"specialty": spec, "year": str(y), "count": int((sub["year"] == y).sum())})
    return {"years": [str(y) for y in years], "rows": rows}


def heatmap(df):
    """Heatmap: specialty x year (top 7 specialties + Other)."""
    years = list(range(2016, int(df["year"].max()) + 1))
    top = top_specialties(df, 7)
    d = df[df["year"].isin(years)].copy()
    d["row"] = d["medical_specialty"].where(d["medical_specialty"].isin(top), "Other")
    table = d.groupby(["row", "year"]).size()
    rows = top + ["Other"]
    cells = [
        {"specialty": r, "year": y, "count": int(table.get((r, y), 0))}
        for r in rows
        for y in years
    ]
    return {"rows": rows, "years": years, "cells": cells}


SPECIALTY_FUNCTION_ROWS = 6
SPECIALTY_FUNCTION_COLUMNS = {
    "SEGMENTATION_OR_LOCALIZATION": "Outline",
    "MEASUREMENT_OR_QUANTIFICATION": "Measure",
    "DETECTION_OR_ALERT": "Detect or alert",
    "CLASSIFICATION_OR_DIAGNOSIS": "Classify or diagnose",
    "RECONSTRUCTION_OR_ENHANCEMENT": "Improve images",
    "DOCUMENTATION_OR_SUMMARY": "Document",
    "RECOMMENDATION_OR_PLANNING": "Recommend or plan",
    "RISK_SCORE_OR_PREDICTION": "Predict a risk",
    "CONTROL_OR_AUTOMATION": "Control a device",
}


def specialty_functions(df):
    """Heatmap: share of each specialty's annotated devices with each AI output."""
    labels = pd.read_csv(LABELS)
    d = labels.merge(df[["submission_number", "medical_specialty"]], on="submission_number")
    sizes = d.groupby("medical_specialty")["submission_number"].nunique().sort_values(ascending=False)
    top = sizes.index[:SPECIALTY_FUNCTION_ROWS].tolist()
    d["row"] = d["medical_specialty"].where(d["medical_specialty"].isin(top), "Other specialties")
    rows = top + ["Other specialties"]
    devices_per_row = d.groupby("row")["submission_number"].nunique()
    counts = d.drop_duplicates(["submission_number", "label"]).groupby(["row", "label"]).size()
    cells = []
    for r in rows:
        n = int(devices_per_row[r])
        for code in SPECIALTY_FUNCTION_COLUMNS:
            c = int(counts.get((r, code), 0))
            cells.append({"row": r, "column": SPECIALTY_FUNCTION_COLUMNS[code], "count": c,
                          "devices": n, "share": round(c / n * 100)})
    return {
        "rows": [{"name": r, "devices": int(devices_per_row[r])} for r in rows],
        "columns": list(SPECIALTY_FUNCTION_COLUMNS.values()),
        "cells": cells,
    }


def pathway_share(df):
    """100% stacked bar chart: regulatory pathway within each specialty."""
    top = top_specialties(df, 6)
    d = df.copy()
    d["row"] = d["medical_specialty"].where(d["medical_specialty"].isin(top), "Other")
    rows = []
    for spec in top + ["Other"]:
        sub = d[d["row"] == spec]
        total = len(sub)
        counts = {p: int((sub["pathway"] == p).sum()) for p in PATHWAYS.values()}
        rows.append({"specialty": spec, "total": total, **counts})
    return {"keys": list(PATHWAYS.values()), "rows": rows}


def waffle(df):
    """Waffle chart: 100 squares split by specialty (largest-remainder rounding)."""
    shares = df["group"].value_counts(normalize=True) * 100
    order = MAIN_GROUPS + ["Other"]
    exact = {g: float(shares.get(g, 0)) for g in order}
    squares = {g: int(v) for g, v in exact.items()}
    left = 100 - sum(squares.values())
    for g in sorted(order, key=lambda g: exact[g] - squares[g], reverse=True)[:left]:
        squares[g] += 1
    counts = df["group"].value_counts()
    return [
        {"group": g, "squares": squares[g], "count": int(counts.get(g, 0)), "share": round(exact[g], 1)}
        for g in order
    ]


def devices(df):
    """Radial year clock: one record per device decided since 2016."""
    d = df[df["year"] >= 2016].sort_values("date_of_final_decision")
    return [
        [r.date_of_final_decision.strftime("%Y-%m-%d"), r.group, r.device_name, r.company, r.medical_specialty]
        for r in d.itertuples()
    ]


# ---------- Section 2: time and distribution ----------

def decimal_year(dates):
    """Date -> year as a decimal number (2024-07-01 -> about 2024.5)."""
    start = pd.to_datetime(dates.dt.year.astype(str) + "-01-01")
    days = dates.dt.is_leap_year.map({True: 366, False: 365})
    return dates.dt.year + (dates - start).dt.days / days


def cumulative(df):
    """Line chart: cumulative authorizations per group, quarter by quarter."""
    order = MAIN_GROUPS + ["Other"]
    d = df.assign(q=df["date_of_final_decision"].dt.to_period("Q"))
    quarters = pd.period_range("2012Q1", d["q"].max(), freq="Q")
    series = []
    for g in order:
        sub = d[d["group"] == g]
        before = int((sub["q"] < quarters[0]).sum())
        counts = sub["q"].value_counts()
        total = before
        values = []
        for q in quarters:
            total += int(counts.get(q, 0))
            values.append(total)
        series.append({"group": g, "values": values})
    # Each point is placed at the end of its quarter.
    dates = [q.end_time.strftime("%Y-%m-%d") for q in quarters]
    return {"dates": dates, "series": series}


OUTPUT_NAMES = {
    "SEGMENTATION_OR_LOCALIZATION": "Segmentation or localization",
    "MEASUREMENT_OR_QUANTIFICATION": "Measurement or quantification",
    "DETECTION_OR_ALERT": "Detection or alert",
    "RECONSTRUCTION_OR_ENHANCEMENT": "Image reconstruction or enhancement",
    "CLASSIFICATION_OR_DIAGNOSIS": "Classification or diagnosis",
    "DOCUMENTATION_OR_SUMMARY": "Documentation or summary",
}


def functions(df):
    """Small multiple line charts: what devices produce, year by year."""
    labels = pd.read_csv(LABELS)
    years = list(range(2016, LAST_FULL_YEAR + 1))
    d = labels.merge(df[["submission_number", "year"]], on="submission_number")
    d = d[d["year"].isin(years)]
    annotated = d.groupby("year")["submission_number"].nunique()
    panels = []
    for code, name in OUTPUT_NAMES.items():
        counts = d[d["label"] == code].groupby("year").size()
        panels.append({
            "label": name,
            "values": [int(counts.get(y, 0)) for y in years],
            "total": int(counts.sum()),
        })
    panels.sort(key=lambda p: -p["total"])
    return {
        "years": years,
        "annotated": [int(annotated.get(y, 0)) for y in years],
        "devicesAnnotated": int(labels["submission_number"].nunique()),
        "panels": panels,
    }


# Large manufacturers appear under several legal names (one per subsidiary).
BRANDS = [
    (r"^SIEMENS", "Siemens Healthineers"),
    (r"^(GE |GE$|GENERAL ELECTRIC)", "GE HealthCare"),
    (r"PHILIPS", "Philips"),
    (r"^(CANON|TOSHIBA)", "Canon Medical"),
    (r"UNITED IMAGING", "United Imaging"),
    (r"^SAMSUNG", "Samsung"),
    (r"^FUJIFILM", "Fujifilm"),
    (r"^HOLOGIC", "Hologic"),
    (r"^AIDOC", "Aidoc"),
    (r"^VIZ\.AI", "Viz.ai"),
    (r"^QURE\.AI", "Qure.ai"),
    (r"^ISCHEMAVIEW", "iSchemaView (RapidAI)"),
    (r"^ICAD", "iCAD"),
    (r"^RAYSEARCH", "RaySearch Laboratories"),
    (r"^MIM SOFTWARE", "MIM Software"),
    (r"^EVER FORTUNE", "Ever Fortune.AI"),
    (r"^AVICENNA", "Avicenna.AI"),
    (r"^COSMO ARTIFICIAL INTELLIGENCE", "Cosmo AI"),
]
SUFFIXES = r"[,.]?\s+(INC|LLC|LTD|LIMITED|CORP|CORPORATION|CO|COMPANY|GMBH|AG|SA|SAS|BV|B\.V|AB|PLC|LTDA|S\.A|S\.P\.A|SRL|KK)\.?$"


def company_name(raw):
    name = " ".join(str(raw).upper().replace("\u00a0", " ").split())
    for pattern, brand in BRANDS:
        if re.search(pattern, name):
            return brand
    previous = None
    while previous != name:
        previous = name
        name = re.sub(SUFFIXES, "", name).strip(" ,.")
    return name.title()


def companies(df):
    """Box plot and jitter: number of AI devices per company, by group."""
    d = df.assign(company_clean=df["company"].map(company_name))
    rows = []
    for g in MAIN_GROUPS + ["Other"]:
        counts = d[d["group"] == g]["company_clean"].value_counts()
        for name, n in counts.items():
            rows.append([name, g, int(n)])
    total = d["company_clean"].value_counts()
    return {
        "rows": rows,
        "companyCount": int(total.size),
        "single": int((total == 1).sum()),
        "top": [[n, int(c)] for n, c in total.head(5).items()],
    }


def pathway_dates(df):
    """Jitter and box plot: decision dates within each regulatory pathway."""
    d = df.assign(t=decimal_year(df["date_of_final_decision"]))
    order = list(PATHWAYS.values())
    points = [[round(r.t, 3), order.index(r.pathway)] for r in d.itertuples()]
    return {"keys": order, "points": points}


def ridgeline(df):
    """Ridgeline: smoothed distribution of decision dates per specialty."""
    top = top_specialties(df, 7)
    d = df.assign(t=decimal_year(df["date_of_final_decision"]))
    d["row"] = d["medical_specialty"].where(d["medical_specialty"].isin(top), "Other")
    start, end, step, bandwidth = 2012.0, 2026.25, 0.125, 0.55
    grid = [round(start + i * step, 3) for i in range(int((end - start) / step) + 1)]
    rows = []
    for spec in top + ["Other"]:
        t = d.loc[d["row"] == spec, "t"].tolist()
        norm = 1 / (len(t) * bandwidth * math.sqrt(2 * math.pi))
        density = [
            norm * sum(math.exp(-0.5 * ((x - v) / bandwidth) ** 2) for v in t)
            for x in grid
        ]
        median = float(pd.Series(t).median())
        rows.append({
            "specialty": spec,
            "n": len(t),
            "median": round(median, 2),
            "density": [round(v, 4) for v in density],
        })
    return {"grid": grid, "rows": rows}


# ---------- Section 3: from papers to patients (Q3) ----------
# Raw files written by scripts/fetch_q3_data.py; the most recent snapshot is used.

def latest(pattern):
    files = sorted((ROOT / "data" / "raw").glob(pattern))
    return files[-1] if files else None


def load_trials():
    t = pd.read_csv(latest("clinicaltrials_ai_*.csv"))
    t["year"] = pd.to_datetime(t["start_date"], errors="coerce", format="mixed").dt.year
    design = t["allocation"].map({"RANDOMIZED": "Randomized", "NON_RANDOMIZED": "Non-randomized"})
    t["design"] = design.where(t["study_type"] == "INTERVENTIONAL")
    t.loc[t["study_type"] == "OBSERVATIONAL", "design"] = "Observational"
    return t


def growth(df, trials, pubmed):
    """Indexed line chart: publications, trials started and FDA authorizations per year."""
    years = list(range(2016, LAST_FULL_YEAR + 1))
    papers = pubmed[pubmed["topic"] == "All"].set_index("year")["count"]
    started = trials["year"].value_counts()
    fda = df["year"].value_counts()
    series = []
    for key, counts in [("Publications", papers), ("Clinical trials", started), ("FDA authorizations", fda)]:
        values = [int(counts.get(y, 0)) for y in years]
        series.append({"key": key, "values": values, "index": [round(v / values[0], 2) for v in values]})
    return {"years": years, "series": series}


def papers_per_device(df, pubmed):
    """Line chart: AI publications per authorized AI device, by specialty.

    Both counts are cumulated from 2016, because a single year of neurology
    has too few devices (5 to 20) for a stable ratio.
    """
    start, years = 2016, list(range(2018, LAST_FULL_YEAR + 1))
    series = []
    for g in MAIN_GROUPS:
        papers = pubmed[pubmed["topic"] == g].set_index("year")["count"]
        devices = df[df["group"] == g]["year"].value_counts()
        rows = []
        for y in years:
            p = int(sum(papers.get(k, 0) for k in range(start, y + 1)))
            d = int(sum(devices.get(k, 0) for k in range(start, y + 1)))
            rows.append({"papers": p, "devices": d, "ratio": round(p / d, 1)})
        series.append({"group": g, "rows": rows})
    return {"years": years, "series": series}


TRIAL_STATUS = {
    "COMPLETED": "Completed", "UNKNOWN": "Unknown",
    "TERMINATED": "Stopped", "WITHDRAWN": "Stopped", "SUSPENDED": "Stopped",
}


def trial_status(trials):
    """100% stacked bars: what became of the AI trials started each year."""
    years = list(range(2016, LAST_FULL_YEAR + 1))
    keys = ["Completed", "Ongoing", "Stopped", "Unknown"]
    t = trials[trials["year"].isin(years)].copy()
    t["outcome"] = t["status"].map(TRIAL_STATUS).fillna("Ongoing")
    table = t.groupby(["year", "outcome"]).size()
    rows = [{"year": y, **{k: int(table.get((y, k), 0)) for k in keys}} for y in years]
    for r in rows:
        r["total"] = sum(r[k] for k in keys)
    return {"keys": keys, "rows": rows}


DESIGNS = ["Observational", "Non-randomized", "Randomized"]


def enrollment(trials):
    """Box plot and jitter: participants actually enrolled, by study design."""
    t = trials[(trials["enrollment_type"] == "ACTUAL") & (trials["enrollment"] >= 1)
               & trials["design"].isin(DESIGNS)]
    return {
        "keys": DESIGNS,
        "points": [[int(r.enrollment), DESIGNS.index(r.design)] for r in t.itertuples()],
    }


def median_ci(trials, resamples=2000, seed=7):
    """Median planned or actual size of randomized trials per start year, with a bootstrap 95% CI."""
    import numpy as np
    rng = np.random.default_rng(seed)
    t = trials[(trials["design"] == "Randomized") & (trials["enrollment"] >= 1)]
    rows = []
    for y in range(2018, LAST_FULL_YEAR + 1):
        v = t.loc[t["year"] == y, "enrollment"].to_numpy()
        medians = np.median(rng.choice(v, size=(resamples, v.size), replace=True), axis=1)
        low, high = np.percentile(medians, [2.5, 97.5])
        rows.append({"year": y, "n": int(v.size), "median": float(np.median(v)),
                     "low": float(low), "high": float(high)})
    return rows


def research(df):
    trials_file, pubmed_file = latest("clinicaltrials_ai_*.csv"), latest("pubmed_ai_counts_*.csv")
    if not trials_file or not pubmed_file:
        print("Q3 raw data missing: run python scripts/fetch_q3_data.py first")
        return None
    trials = load_trials()
    pubmed = pd.read_csv(pubmed_file)
    return {
        "snapshot": trials_file.stem.rsplit("_", 1)[-1],
        "trialCount": int(len(trials)),
        "growth": growth(df, trials, pubmed),
        "papersPerDevice": papers_per_device(df, pubmed),
        "trialStatus": trial_status(trials),
        "enrollment": enrollment(trials),
        "medianCI": median_ci(trials),
    }


# ---------- Section 4: where the devices come from ----------
# Raw file written by scripts/fetch_origin_data.py (country of the applicant's
# address in the FDA submission, from openFDA).

COUNTRY_NAMES = {
    "US": "United States", "IL": "Israel", "FR": "France", "CN": "China", "KR": "South Korea",
    "JP": "Japan", "CA": "Canada", "GB": "United Kingdom", "NL": "Netherlands", "DE": "Germany",
    "TW": "Taiwan", "AU": "Australia", "SE": "Sweden", "BE": "Belgium", "IN": "India",
    "FI": "Finland", "IT": "Italy", "AT": "Austria", "SG": "Singapore", "ES": "Spain",
    "PT": "Portugal", "IE": "Ireland", "CH": "Switzerland", "NZ": "New Zealand", "DK": "Denmark",
    "NO": "Norway", "PL": "Poland", "IS": "Iceland", "LT": "Lithuania", "SI": "Slovenia",
    "BG": "Bulgaria", "TR": "Turkey", "VN": "Vietnam", "KY": "Cayman Islands",
    "VG": "British Virgin Islands",
}
EUROPE = {"FR", "GB", "NL", "DE", "SE", "BE", "FI", "IT", "AT", "ES", "PT", "IE", "CH", "DK",
          "NO", "PL", "IS", "LT", "SI", "BG"}
ASIA = {"CN", "KR", "JP", "TW", "SG", "IN", "VN"}
REGIONS = ["United States", "Europe", "Israel", "Asia", "Other"]


def region(code):
    if code == "US":
        return "United States"
    if code == "IL":
        return "Israel"
    if code in EUROPE:
        return "Europe"
    if code in ASIA:
        return "Asia"
    return "Other"


def origin(df):
    """Country of the applicant: ranked bars by country, shares by region and year."""
    file = latest("fda_ai_origin_*.csv")
    if not file:
        print("Origin raw data missing: run python scripts/fetch_origin_data.py first")
        return None
    o = pd.read_csv(file, keep_default_na=False)[["submission_number", "country_code"]]
    d = df.merge(o, on="submission_number", how="left")
    d["country_code"] = d["country_code"].fillna("")
    known = d[d["country_code"] != ""].copy()
    known["country"] = known["country_code"].map(lambda c: COUNTRY_NAMES.get(c, c))
    known["region"] = known["country_code"].map(region)
    known["company_clean"] = known["company"].map(company_name)

    top_n = 14
    counts = known["country"].value_counts()
    countries = []
    for name, n in counts.head(top_n).items():
        sub = known[known["country"] == name]
        countries.append({
            "country": name,
            "region": sub["region"].iloc[0],
            "count": int(n),
            "share": round(n / len(known) * 100, 1),
            "topCompanies": [[c, int(k)] for c, k in sub["company_clean"].value_counts().head(3).items()],
        })
    rest = known[~known["country"].isin(counts.head(top_n).index)]
    countries.append({
        "country": f"{rest['country'].nunique()} other countries",
        "region": "Other",
        "count": int(len(rest)),
        "share": round(len(rest) / len(known) * 100, 1),
        "topCompanies": [],
        "names": sorted(rest["country"].unique().tolist()),
    })

    years = list(range(2016, int(df["year"].max()) + 1))
    table = known[known["year"].isin(years)].groupby(["year", "region"]).size()
    by_year = []
    for y in years:
        row = {"year": y, "partial": y > LAST_FULL_YEAR, **{r: int(table.get((y, r), 0)) for r in REGIONS}}
        row["total"] = sum(row[r] for r in REGIONS)
        by_year.append(row)
    before = known[known["year"] < years[0]]

    return {
        "snapshot": file.stem.rsplit("_", 1)[-1],
        "known": int(len(known)),
        "unknown": int(len(d) - len(known)),
        "countryCount": int(known["country"].nunique()),
        "foreignShare": round((known["country_code"] != "US").mean() * 100, 1),
        "regions": REGIONS,
        "countries": countries,
        "byYear": by_year,
        "before": {"from": int(before["year"].min()), "to": int(before["year"].max()),
                   "total": int(len(before)), **{r: int((before["region"] == r).sum()) for r in REGIONS}},
    }


# ---------- Section 4 (map): authorized devices vs AI trials, country by country ----------
# data/raw/country_lookup.csv links the ISO alpha-2 codes of openFDA and the country
# names of ClinicalTrials.gov to the ISO numeric ids of the world map
# (data/world-110m.json). Places too small for the 1:110m map get a dot position.

MIN_POPULATION = 1_000_000


def world_map(df):
    """One row per country: FDA-authorized AI devices (applicant) and AI trials (site)."""
    origin_file = latest("fda_ai_origin_*.csv")
    trials_file = latest("clinicaltrials_ai_*.csv")
    lookup_file = ROOT / "data" / "raw" / "country_lookup.csv"
    population_file = latest("population_*.csv")
    if not origin_file or not trials_file or not lookup_file.exists():
        print("Map raw data missing: run the fetch scripts first")
        return None
    lookup = pd.read_csv(lookup_file, keep_default_na=False, dtype=str)
    by_ctgov = {r.ctgov_name: r.iso2 for r in lookup.itertuples() if r.ctgov_name}

    # Population, for rates per million inhabitants. Below 1 million people one
    # device or one trial already gives a very high rate, so no rate is computed.
    population = {}
    if population_file:
        pop = pd.read_csv(population_file, keep_default_na=False)
        population = dict(zip(pop["iso3"], pop["population"]))

    # Devices: country of the applicant's address
    o = pd.read_csv(origin_file, keep_default_na=False)[["submission_number", "country_code"]]
    d = df.merge(o, on="submission_number", how="left")
    d = d[d["country_code"].fillna("") != ""].copy()
    d["company_clean"] = d["company"].map(company_name)
    devices = d["country_code"].value_counts()

    # Trials: a trial with sites in several countries counts once in each of them
    t = pd.read_csv(trials_file, keep_default_na=False)
    with_country = t[t["countries"] != ""]
    sites = with_country["countries"].str.split("|").explode().map(by_ctgov)
    if sites.isna().any():
        raise ValueError("Unknown ClinicalTrials.gov country names: add them to country_lookup.csv")
    site_rows = sites.reset_index().drop_duplicates()
    trials = site_rows["countries"].value_counts()

    # Per year, for the time slider: devices by decision year, trials by start
    # year (trials without a start date only count in the "All" view).
    t_year = pd.to_datetime(with_country["start_date"], errors="coerce").dt.year
    site_rows["year"] = site_rows["index"].map(t_year)

    def by_year(years):
        counts = years.dropna().astype(int).value_counts().sort_index()
        return [[int(y), int(n)] for y, n in counts.items()]

    rows = []
    for r in lookup.itertuples():
        n_dev = int(devices.get(r.iso2, 0))
        n_tri = int(trials.get(r.iso2, 0))
        if n_dev == 0 and n_tri == 0:
            continue
        row = {"id": r.iso_numeric, "name": r.name, "devices": n_dev, "trials": n_tri}
        people = population.get(r.iso3)
        if people:
            row["population"] = int(people)
        if people and people >= MIN_POPULATION:
            row["devicesPerM"] = round(n_dev / people * 1e6, 2)
            row["trialsPerM"] = round(n_tri / people * 1e6, 2)
        if n_dev:
            sub = d[d["country_code"] == r.iso2]
            row["companies"] = [[c, int(k)] for c, k in sub["company_clean"].value_counts().head(3).items()]
        if r.dot_lon:
            row["dot"] = [float(r.dot_lon), float(r.dot_lat)]
        row["devicesByYear"] = by_year(d.loc[d["country_code"] == r.iso2, "year"])
        row["trialsByYear"] = by_year(site_rows.loc[site_rows["countries"] == r.iso2, "year"])
        rows.append(row)
    rows.sort(key=lambda x: (-x["devices"], -x["trials"], x["name"]))

    return {
        "devicesTotal": int(len(d)),
        "trialsTotal": int(len(with_country)),
        "trialsNoCountry": int(len(t) - len(with_country)),
        "originSnapshot": origin_file.stem.rsplit("_", 1)[-1],
        "trialsSnapshot": trials_file.stem.rsplit("_", 1)[-1],
        "populationYear": population_file.stem.rsplit("_", 1)[-1] if population_file else None,
        "minPopulation": MIN_POPULATION,
        "devicesByYear": by_year(d["year"]),
        "trialsByYear": by_year(t_year),
        "rows": rows,
    }


# ---------- Section Q4: recalls and adverse-event reports ----------
# Raw files from scripts/fetch_q4_data.py. Recalls are linked to the devices by
# submission number (exact). MAUDE reports are linked by brand name and
# manufacturer (approximate), so they are only summarized, not charted.

FUNCTION_NAMES = {
    "RECOMMENDATION_OR_PLANNING": "Recommendation or planning",
    "CONTROL_OR_AUTOMATION": "Control or automation",
    "RECONSTRUCTION_OR_ENHANCEMENT": "Image reconstruction or enhancement",
    "CLASSIFICATION_OR_DIAGNOSIS": "Classification or diagnosis",
    "SEGMENTATION_OR_LOCALIZATION": "Segmentation or localization",
    "MEASUREMENT_OR_QUANTIFICATION": "Measurement or quantification",
    "RISK_SCORE_OR_PREDICTION": "Risk score or prediction",
    "DETECTION_OR_ALERT": "Detection or alert",
    "DOCUMENTATION_OR_SUMMARY": "Documentation or summary",
}
CAUSES = ["Software", "Device or component design", "Manufacturing and process", "Other", "Not yet determined"]


def cause_group(root_cause):
    c = root_cause.lower()
    if "software" in c:
        return "Software"
    if "under investigation" in c or "unknown" in c or not c:
        return "Not yet determined"
    if "device design" in c or "component" in c:
        return "Device or component design"
    if any(w in c for w in ("process", "material", "maintenance", "vendor")):
        return "Manufacturing and process"
    return "Other"


def recall_baseline():
    """Recall rate of the AI devices next to the other FDA devices (510(k) and De Novo only).

    The expected rates apply the recall rate of the non-AI devices of the same
    decision year (and review panel) to the AI devices, so that the comparison is
    not biased by the age of the devices or by the specialties they belong to.
    """
    path = latest("fda_recall_baseline_*.csv")
    if not path:
        print("Recall baseline missing: run scripts/fetch_recall_baseline.py first")
        return None
    b = pd.read_csv(path, keep_default_na=False)
    b = b[b["year"] >= 1995]
    ai, other = b[b["ai"] == 1], b[b["ai"] == 0]
    n_ai = int(ai["devices"].sum())

    def expected(keys):
        rates = other.groupby(keys)[["devices", "recalled", "software_recalled"]].sum()
        m = ai.groupby(keys)["devices"].sum().to_frame("ai").join(rates, how="left").fillna(0)
        m = m[m["devices"] > 0]  # AI cells without any other device carry no rate
        share = lambda col: float((m["ai"] * m[col] / m["devices"]).sum() / m["ai"].sum() * 100)
        return {"share": round(share("recalled"), 1), "softwareShare": round(share("software_recalled"), 1)}

    return {
        "snapshot": path.stem.rsplit("_", 1)[-1],
        "aiDevices": n_ai,
        "otherDevices": int(other["devices"].sum()),
        "rows": [
            {"key": "ai", "label": "AI devices", "devices": n_ai, "recalled": int(ai["recalled"].sum()),
             "share": round(ai["recalled"].sum() / n_ai * 100, 1),
             "softwareShare": round(ai["software_recalled"].sum() / n_ai * 100, 1)},
            {"key": "year", "label": "Other devices of the same years", **expected(["year"])},
            {"key": "panel", "label": "Other devices of the same years and specialties", **expected(["year", "panel"])},
        ],
    }


def incidents(df):
    recall_file = latest("fda_ai_recalls_*.csv")
    maude_file = latest("fda_ai_maude_*.csv")
    labels_file = ROOT / "data" / "raw" / "fda_ai_output_labels_v1.3.0.csv"
    if not recall_file or not maude_file:
        print("Q4 raw data missing: run scripts/fetch_q4_data.py first")
        return None

    r = pd.read_csv(recall_file, keep_default_na=False)
    r = r.merge(df[["submission_number", "date_of_final_decision", "group", "device_name", "company"]],
                on="submission_number")
    r["date"] = pd.to_datetime(r["date_initiated"])
    # A recall dated before the device's own authorization concerns an earlier
    # version of the product (same PMA, older supplement): left out.
    before = r[r["date"] < r["date_of_final_decision"]]
    r = r[r["date"] >= r["date_of_final_decision"]].copy()
    r["cause"] = r["root_cause"].map(cause_group)

    events = r.sort_values("date").drop_duplicates("event_number")
    devices_total = len(df)
    recalled = r["submission_number"].unique()
    software_devices = r.loc[r["cause"] == "Software", "submission_number"].unique()

    # Recall events per year by cause, with the devices on the market that year
    on_market = df["year"].value_counts().sort_index().cumsum()
    by_year = []
    for y in range(2016, int(events["date"].dt.year.max()) + 1):
        row = {"year": y, "market": int(on_market[on_market.index <= y].iloc[-1])}
        sub = events[events["date"].dt.year == y]
        for c in CAUSES:
            row[c] = int((sub["cause"] == c).sum())
        row["total"] = int(len(sub))
        by_year.append(row)

    # Share of devices recalled, by what the AI produces (a device can have several outputs)
    labels = pd.read_csv(labels_file)
    labels = labels[labels["label"].isin(FUNCTION_NAMES)]
    by_function = []
    for label, sub in labels.groupby("label"):
        ids = set(sub["submission_number"])
        n_any = len(ids & set(recalled))
        n_soft = len(ids & set(software_devices))
        by_function.append({
            "function": FUNCTION_NAMES[label], "devices": len(ids),
            "recalled": n_any, "software": n_soft,
            "share": round(n_any / len(ids) * 100, 1), "softwareShare": round(n_soft / len(ids) * 100, 1),
        })
    by_function.sort(key=lambda x: -x["share"])

    # Time from authorization to the first recall, one point per recalled device
    first = r.sort_values("date").drop_duplicates("submission_number")
    first = first.assign(months=(first["date"] - first["date_of_final_decision"]).dt.days / 30.44)
    timing = [{
        "months": round(m, 1), "cause": c, "group": g, "name": n, "company": company_name(co),
        "authorized": a.strftime("%Y-%m-%d"), "recalled": d.strftime("%Y-%m-%d"),
    } for m, c, g, n, co, a, d in zip(first["months"], first["cause"], first["group"], first["device_name"],
                                      first["company"], first["date_of_final_decision"], first["date"])]
    months = first["months"]

    # MAUDE: one row per distinct product, the same brand can cover several submissions
    m = pd.read_csv(maude_file, keep_default_na=False)
    products = m[m["reports"] > 0].drop_duplicates(["brands", "manufacturer"]).sort_values("reports", ascending=False)
    top5 = products.head(5)

    return {
        "recallSnapshot": recall_file.stem.rsplit("_", 1)[-1],
        "devicesTotal": devices_total,
        "devicesRecalled": int(len(recalled)),
        "recalledShare": round(len(recalled) / devices_total * 100, 1),
        "events": int(len(events)),
        "softwareEvents": int((events["cause"] == "Software").sum()),
        "softwareShare": round((events["cause"] == "Software").mean() * 100),
        "beforeAuthorization": int(before["event_number"].nunique()),
        "medianMonths": round(float(months.median()), 1),
        "withinYear": round(float((months <= 12).mean() * 100)),
        "withinTwoYears": round(float((months <= 24).mean() * 100)),
        "causes": CAUSES,
        "byYear": by_year,
        "byFunction": by_function,
        "baseline": recall_baseline(),
        "annotatedDevices": int(labels["submission_number"].nunique()),
        "timing": timing,
        "maude": {
            "devices": int((m["reports"] > 0).sum()),
            "products": int(len(products)),
            "reports": int(products["reports"].sum()),
            "injuries": int(products["injury"].sum()),
            "deaths": int(products["death"].sum()),
            "top5Share": round(top5["reports"].sum() / products["reports"].sum() * 100),
            "top5": [[b.split(";")[0].strip(), mk, int(n)] for b, mk, n in
                     zip(top5["brands"], top5["manufacturer"], top5["reports"])],
        },
    }


def summary(df):
    total = len(df)
    return {
        "total": total,
        "radiologyShare": round((df["medical_specialty"] == "Radiology").mean() * 100, 1),
        "pathway510kShare": round((df["pathway"] == "510(k)").mean() * 100, 1),
        "count2025": int((df["year"] == 2025).sum()),
        "count2020": int((df["year"] == 2020).sum()),
        "lastDecision": df["date_of_final_decision"].max().strftime("%Y-%m-%d"),
        "snapshot": "2026-06-29",
    }


# ---------- Device explorer: one row per device, searchable on the page ----------
# Written to its own file (data/devices-data.js) so that the charts do not wait for it.

def explorer(df):
    d = df.copy()
    origin_file = latest("fda_ai_origin_*.csv")
    if origin_file:
        o = pd.read_csv(origin_file, keep_default_na=False)[["submission_number", "country_code"]]
        d = d.merge(o.drop_duplicates("submission_number"), on="submission_number", how="left")
    d["country_code"] = d.get("country_code", pd.Series(dtype=str)).fillna("")

    outputs = list(FUNCTION_NAMES)
    labels = pd.read_csv(LABELS)
    labels = labels[labels["label"].isin(outputs)]
    mask = labels.assign(bit=labels["label"].map(lambda l: 1 << outputs.index(l))) \
        .groupby("submission_number")["bit"].agg(lambda b: int(sum(set(b))))
    d["outputs"] = d["submission_number"].map(mask).fillna(0).astype(int)

    # Recall events after the device's own authorization, same rule as in incidents()
    recall_file = latest("fda_ai_recalls_*.csv")
    d["recalls"] = 0
    if recall_file:
        r = pd.read_csv(recall_file, keep_default_na=False)
        r = r.merge(df[["submission_number", "date_of_final_decision"]], on="submission_number")
        r = r[pd.to_datetime(r["date_initiated"]) >= r["date_of_final_decision"]]
        d["recalls"] = d["submission_number"].map(r.groupby("submission_number")["event_number"].nunique()) \
            .fillna(0).astype(int)

    d = d.sort_values("date_of_final_decision", ascending=False)
    codes = sorted(c for c in d["country_code"].unique() if c)
    return {
        "snapshot": "2026-06-29",
        "outputs": [FUNCTION_NAMES[o] for o in outputs],
        "countries": {c: COUNTRY_NAMES.get(c, c) for c in codes},
        "columns": ["submission", "date", "name", "company", "specialty", "pathway", "country", "outputs", "recalls"],
        "rows": [[s, dt.strftime("%Y-%m-%d"), n, company_name(co), sp, p, cc, int(om), int(rc)]
                 for s, dt, n, co, sp, p, cc, om, rc in zip(
                     d["submission_number"], d["date_of_final_decision"], d["device_name"], d["company"],
                     d["medical_specialty"], d["pathway"], d["country_code"], d["outputs"], d["recalls"])],
    }


def main():
    df = load()
    explorer_data = explorer(df)
    explorer_out = ROOT / "data" / "devices-data.js"
    explorer_out.write_text(
        "// Generated by scripts/prepare_data.py - do not edit by hand.\n"
        "window.DEVICE_DATA = " + json.dumps(explorer_data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"Wrote {explorer_out.relative_to(ROOT)} ({len(explorer_data['rows'])} devices)")
    data = {
        "summary": summary(df),
        "perYear": per_year(df),
        "grouped": grouped(df),
        "heatmap": heatmap(df),
        "pathway": pathway_share(df),
        "waffle": waffle(df),
        "devices": devices(df),
        "cumulative": cumulative(df),
        "functions": functions(df),
        "specialtyFunctions": specialty_functions(df),
        "companies": companies(df),
        "pathwayDates": pathway_dates(df),
        "ridgeline": ridgeline(df),
        "research": research(df),
        "origin": origin(df),
        "worldMap": world_map(df),
        "incidents": incidents(df),
    }
    js = "// Generated by scripts/prepare_data.py - do not edit by hand.\n"
    js += "window.CHART_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    OUT.write_text(js, encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)} ({len(df)} devices)")
    print(json.dumps(data["summary"], indent=2))


if __name__ == "__main__":
    main()
