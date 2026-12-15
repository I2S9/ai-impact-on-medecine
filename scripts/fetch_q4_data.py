"""Download the recalls and adverse-event reports of the FDA-authorized AI devices (Q4).

Sources (public):
  - openFDA device recall API - https://open.fda.gov/apis/device/recall
    One record per recalled product, with the 510(k) / De Novo or PMA numbers it
    covers, so recalls are joined to our devices by submission number.
  - openFDA device enforcement API - https://open.fda.gov/apis/device/enforcement
    Recall classification (Class I is the most serious), joined by recall number.
  - openFDA device adverse event API (MAUDE) - https://open.fda.gov/apis/device/event
    Reports do not carry a submission number, so they are matched by brand name
    and manufacturer. This match is approximate: a brand name can cover a whole
    scanner, not only its AI function.

Input : data/raw/fda_ai_devices_2026-06-29.csv
Output: data/raw/fda_ai_recalls_<date>.csv  (one row per recalled product linked to an AI device)
        data/raw/fda_ai_maude_<date>.csv    (one row per AI device: reports by type and year)

The adverse-event part sends about 2,500 requests. openFDA allows 1,000 requests a
day without a key, so get a free key (one minute, by email) at
https://open.fda.gov/apis/authentication and set it before running:
    PowerShell:  $env:OPENFDA_API_KEY = "your-key"
    macOS/Linux: export OPENFDA_API_KEY="your-key"

Only the standard library is used. Run from the repository root:
    python scripts/fetch_q4_data.py            # both parts
    python scripts/fetch_q4_data.py recalls    # recalls only (about 1 minute)
    python scripts/fetch_q4_data.py events     # adverse events only (about 15 minutes)
"""

import csv
import json
import os
import re
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DEVICES = RAW / "fda_ai_devices_2026-06-29.csv"
TODAY = date.today().isoformat()

URL_RECALL = "https://api.fda.gov/device/recall.json"
URL_ENFORCEMENT = "https://api.fda.gov/device/enforcement.json"
URL_EVENT = "https://api.fda.gov/device/event.json"
API_KEY = os.environ.get("OPENFDA_API_KEY", "").strip()
PAUSE = 0.3  # stays under 240 requests per minute
BATCH = 40

HEADERS = {"User-Agent": "ai-impact-on-medicine/1.0 (student data-visualization project)"}

# Words that do not identify a manufacturer on their own
GENERIC = {"the", "inc", "llc", "ltd", "co", "corp", "corporation", "company", "medical", "systems",
           "system", "healthcare", "health", "technologies", "technology", "solutions", "imaging", "usa"}


class BadQuery(Exception):
    """openFDA refused the query itself (HTTP 400), retrying will not help."""


def get_json(url, params):
    if API_KEY:
        params = {**params, "api_key": API_KEY}
    full = url + "?" + urllib.parse.urlencode(params, safe=":()+")
    for attempt in range(5):
        try:
            req = urllib.request.Request(full, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as err:
            if err.code == 404:  # openFDA answers 404 when nothing matches
                return {"results": []}
            if err.code == 400:
                raise BadQuery(full)
            if err.code == 429 and not API_KEY:
                raise SystemExit("Daily openFDA limit reached: set OPENFDA_API_KEY (see the top of this file).")
            if attempt == 4:
                raise
            print(f"  retry after error: {err}")
        except Exception as err:  # network hiccups
            if attempt == 4:
                raise
            print(f"  retry after error: {err}")
        time.sleep(2 * (attempt + 1))


def chunks(items, size):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def quoted(value):
    """A phrase for an openFDA query, without the characters that break its syntax."""
    clean = re.sub(r"[^\w\s.\-/]", " ", value, flags=re.UNICODE)
    return '"' + " ".join(clean.split()) + '"'


# ---------- Recalls ----------

def fetch_recalls(devices):
    """Recalled products whose 510(k), De Novo or PMA number is one of our devices."""
    ours = {d["submission_number"].split("/")[0]: d["submission_number"] for d in devices}
    k_numbers = [n for n in ours if not n.startswith("P")]
    pma_numbers = [n for n in ours if n.startswith("P")]
    rows = {}

    def collect(field, numbers):
        for batch in chunks(numbers, BATCH):
            # "field:A+field:B" means A or B. The grouped form "field:(A+B)"
            # is not accepted by this endpoint and silently matches nothing.
            query = "+".join(f"{field}:{n}" for n in batch)
            page = get_json(URL_RECALL, {"search": query, "limit": 1000})
            for r in page["results"]:
                linked = [n for n in r.get(field, []) if n in ours]
                for n in linked:
                    key = (r.get("product_res_number", ""), ours[n])
                    rows[key] = {
                        "submission_number": ours[n],
                        "recall_number": r.get("product_res_number", ""),
                        "event_number": r.get("res_event_number", ""),
                        "date_initiated": r.get("event_date_initiated", ""),
                        "status": r.get("recall_status", ""),
                        "root_cause": r.get("root_cause_description", ""),
                        "reason": " ".join(r.get("reason_for_recall", "").split()),
                        "firm": r.get("recalling_firm", ""),
                        "classification": "",
                    }
            print(f"  recalls: {len(rows)} linked products after {field} batch")
            time.sleep(PAUSE)

    collect("k_numbers", k_numbers)
    collect("pma_numbers", pma_numbers)
    return list(rows.values())


def add_classification(recalls):
    """Class I, II or III, from the enforcement reports (same recall number)."""
    numbers = sorted({r["recall_number"] for r in recalls if r["recall_number"]})
    classes = {}
    for batch in chunks(numbers, 25):
        query = "+".join(f'recall_number:"{n}"' for n in batch)
        page = get_json(URL_ENFORCEMENT, {"search": query, "limit": 1000})
        for r in page["results"]:
            classes[r.get("recall_number", "")] = r.get("classification", "")
        time.sleep(PAUSE)
    for r in recalls:
        r["classification"] = classes.get(r["recall_number"], "")
    print(f"  classification found for {sum(1 for r in recalls if r['classification'])} / {len(recalls)}")


# ---------- Adverse events (MAUDE) ----------

def manufacturer_token(company):
    for word in re.findall(r"[A-Za-z][A-Za-z0-9]+", company):
        if word.lower() not in GENERIC:
            return word
    return ""


PROGRESS = Path(tempfile.gettempdir()) / "ai_impact_maude_progress.json"


def fetch_events(devices):
    """Reports by type and year for each device. Progress is saved after every
    device, so a new run after an interruption resumes where it stopped."""
    done = json.loads(PROGRESS.read_text(encoding="utf-8")) if PROGRESS.exists() else {}
    if done:
        print(f"  resuming: {len(done)} devices already checked")
    skipped = 0
    for i, d in enumerate(devices, 1):
        number = d["submission_number"]
        if number in done:
            continue
        brands = [b.strip() for b in d["device_name"].split(";") if b.strip()][:5]
        maker = manufacturer_token(d["company"])
        row = {"submission_number": number, "brands": "; ".join(brands), "manufacturer": maker,
               "reports": 0, "malfunction": 0, "injury": 0, "death": 0, "other": 0, "by_year": ""}
        years = Counter()
        for brand in (brands if maker else []):
            # One brand at a time: grouped "(A+B)+AND+C" queries are not reliable on openFDA
            query = f"device.brand_name:{quoted(brand)}+AND+device.manufacturer_d_name:{quoted(maker)}"
            try:
                types = get_json(URL_EVENT, {"search": query, "count": "event_type.exact"}).get("results", [])
                time.sleep(PAUSE)
                found = 0
                for t in types:
                    kind = t["term"].lower()
                    key = kind if kind in ("malfunction", "injury", "death") else "other"
                    row[key] += t["count"]
                    found += t["count"]
                row["reports"] += found
                if found:
                    days = get_json(URL_EVENT, {"search": query, "count": "date_received"}).get("results", [])
                    time.sleep(PAUSE)
                    for day in days:
                        years[day["time"][:4]] += day["count"]
            except BadQuery:
                skipped += 1  # a brand name openFDA cannot parse: counted as no match
        row["by_year"] = "|".join(f"{y}:{n}" for y, n in sorted(years.items()))
        done[number] = row
        PROGRESS.write_text(json.dumps(done), encoding="utf-8")
        if len(done) % 50 == 0:
            print(f"  adverse events: {len(done)} / {len(devices)} devices checked")
    if skipped:
        print(f"  {skipped} brand names skipped because openFDA could not read them")
    return [done[d["submission_number"]] for d in devices]


def write(rows, name):
    out = RAW / name
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {out.relative_to(ROOT)} ({len(rows)} rows)")


def main():
    part = sys.argv[1] if len(sys.argv) > 1 else "all"   # "recalls", "events" or "all"
    if not API_KEY:
        print("No OPENFDA_API_KEY set: the adverse-event part may stop at the daily limit of 1,000 requests.")
    with DEVICES.open(encoding="utf-8") as f:
        devices = list(csv.DictReader(f))

    if part in ("recalls", "all"):
        print("Recalls")
        recalls = fetch_recalls(devices)
        add_classification(recalls)
        recalls.sort(key=lambda r: (r["date_initiated"], r["recall_number"]))
        if not recalls:
            raise SystemExit("No recall found: the query format may have changed, nothing was written.")
        write(recalls, f"fda_ai_recalls_{TODAY}.csv")

    if part in ("events", "all"):
        print("Adverse events (MAUDE), about 15 minutes")
        events = fetch_events(devices)
        print(f"  {sum(1 for e in events if e['reports'])} devices with at least one report")
        write(events, f"fda_ai_maude_{TODAY}.csv")
        PROGRESS.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
