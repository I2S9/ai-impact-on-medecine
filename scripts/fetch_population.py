"""Download the population of every country, to compute rates per million inhabitants (world map).

Sources (public, no API key needed):
  - World Bank, indicator SP.POP.TOTL "Population, total"
    https://data.worldbank.org/indicator/SP.POP.TOTL
    read through the datasets/population mirror on GitHub, which republishes the
    World Bank series as one CSV: https://github.com/datasets/population
  - Taiwan is not in the World Bank data: its population is added by hand from the
    Ministry of the Interior household registration statistics (end of 2025).

Output: data/raw/population_<year>.csv  (one row per country: ISO alpha-3 code, name, year, population, source)

Only the standard library is used. Run from the repository root:
    python scripts/fetch_population.py
"""

import csv
import io
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
URL = "https://raw.githubusercontent.com/datasets/population/main/data/population.csv"

# Countries missing from the World Bank series: (alpha-3, name, year, population, source)
MANUAL = [
    ("TWN", "Taiwan", 2025, 23299132,
     "Taiwan Ministry of the Interior, household registration, end of December 2025"),
]


def main():
    with urllib.request.urlopen(URL, timeout=60) as response:
        rows = list(csv.DictReader(io.TextIOWrapper(response, encoding="utf-8")))

    # Latest year available for each country
    latest = {}
    for r in rows:
        code, year = r["Country Code"], int(r["Year"])
        if r["Value"] and (code not in latest or year > latest[code][1]):
            latest[code] = (r["Country Name"], year, int(float(r["Value"])))

    year = max(y for _, y, _ in latest.values())
    out = RAW / f"population_{year}.csv"
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["iso3", "name", "year", "population", "source"])
        for code in sorted(latest):
            name, y, pop = latest[code]
            w.writerow([code, name, y, pop, "World Bank SP.POP.TOTL"])
        for row in MANUAL:
            w.writerow(row)
    print(f"{len(latest) + len(MANUAL)} countries written to {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
