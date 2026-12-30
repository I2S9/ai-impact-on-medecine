"""Download a baseline for the AI recall rate: how often are all FDA devices recalled? (Q4)

The 112 recalled AI devices (7.3% of the list) only mean something next to the
devices around them. This script counts, for every 510(k) and De Novo decision,
whether the device was recalled at least once after its authorization, with the
same rule as for the AI devices (recall linked by submission number, recall
initiated on or after the decision date).

Sources (public, bulk downloads of openFDA, see https://open.fda.gov/data/downloads):
  - device 510(k) file: every 510(k) and De Novo decision, with date and review panel
  - device recall file: every recalled product, with the submission numbers it covers

PMA approvals are left out: the PMA file mixes original approvals with thousands
of supplements, and only 19 of the 1,524 AI devices are PMA.

Input : data/raw/fda_ai_devices_2026-06-29.csv (to flag the AI devices)
Output: data/raw/fda_recall_baseline_<date>.csv
        one row per decision year, review panel and AI flag, with the number of
        devices, of devices recalled at least once, and of devices with a software recall

Only the standard library is used. The two files are about 540 MB to download.
Run from the repository root:
    python scripts/fetch_recall_baseline.py
    python scripts/fetch_recall_baseline.py 510k.zip recall.zip   # files already downloaded
"""

import csv
import json
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DEVICES = RAW / "fda_ai_devices_2026-06-29.csv"
TODAY = date.today().isoformat()

URL_510K = "https://download.open.fda.gov/device/510k/device-510k-0001-of-0001.json.zip"
URL_RECALL = "https://download.open.fda.gov/device/recall/device-recall-0001-of-0001.json.zip"
HEADERS = {"User-Agent": "ai-impact-on-medicine/1.0 (student data-visualization project)"}

# Decision codes of a cleared 510(k) or a granted De Novo
CLEARED = {"SESE", "SESK", "SESU", "SEKD", "SESD", "SESP", "SN", "ST", "DENG"}


def download(url, folder):
    path = Path(folder) / url.rsplit("/", 1)[-1]
    print(f"Downloading {url}")
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=120) as resp, open(path, "wb") as out:
        shutil.copyfileobj(resp, out)
    return path


def records(zip_path):
    with zipfile.ZipFile(zip_path) as z:
        with z.open(z.namelist()[0]) as f:
            return json.load(f)["results"]


def main(path_510k, path_recall):
    with open(DEVICES, newline="", encoding="utf-8") as f:
        ai = {row["submission_number"].split("/")[0] for row in csv.DictReader(f)}

    decisions = {}
    for r in records(path_510k):
        if r.get("decision_code") in CLEARED and r.get("decision_date"):
            decisions[r["k_number"]] = (r["decision_date"], r.get("advisory_committee") or "")
    print(f"{len(decisions):,} cleared 510(k) and De Novo decisions")

    recalled, software = set(), set()
    for r in records(path_recall):
        start = r.get("event_date_initiated") or ""
        cause = (r.get("root_cause_description") or "").lower()
        for n in r.get("k_numbers") or []:
            d = decisions.get(n)
            if d and start >= d[0]:
                recalled.add(n)
                if "software" in cause:
                    software.add(n)
    print(f"{len(recalled):,} of them recalled at least once")

    cells = defaultdict(lambda: [0, 0, 0])
    for n, (day, panel) in decisions.items():
        c = cells[(int(day[:4]), panel, int(n in ai))]
        c[0] += 1
        c[1] += n in recalled
        c[2] += n in software

    out = RAW / f"fda_recall_baseline_{TODAY}.csv"
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["year", "panel", "ai", "devices", "recalled", "software_recalled"])
        for (year, panel, is_ai), (n, rec, soft) in sorted(cells.items()):
            w.writerow([year, panel, is_ai, n, rec, soft])
    print(f"Wrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    if len(sys.argv) == 3:
        main(Path(sys.argv[1]), Path(sys.argv[2]))
    else:
        with tempfile.TemporaryDirectory() as tmp:
            main(download(URL_510K, tmp), download(URL_RECALL, tmp))
