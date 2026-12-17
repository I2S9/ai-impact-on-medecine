<h1 align="center">AI at the Doctor's</h1>

<p align="center">
  <img src="assets/polygon-logo.svg" alt="Polygon logo: an atom with three orbiting electrons" width="120" height="120">
</p>

<p align="center">
  <strong>Where is AI actually entering medicine?</strong><br>
  Data Visualization course, Università degli Studi di Genova, 2026/27
</p>

<p align="center">
  <a href="https://i2s9.github.io/ai-impact-on-medicine/"><strong>Visit the website</strong></a>
</p>

---

## About the project

<p align="justify">
Headlines regularly announce that artificial intelligence will “revolutionize medicine”, yet few people know which AI tools are actually approved, in which specialties and on what evidence. This project follows the measurable trace that AI leaves in healthcare: before an AI tool can be used on patients in the United States, the Food and Drug Administration (FDA) has to authorize it, and every authorization is recorded with a date, a medical specialty and a regulatory pathway.
</p>

<p align="justify">
The website compares the 1,524 AI-enabled medical devices on the FDA list across years, specialties, regulatory pathways and countries, sets them against the AI clinical trials and publications behind them, and shows the gap between the narrative around AI in medicine and the authorized reality.
</p>

## Key findings

| | Finding |
| :---: | --- |
| **×2.9** | FDA authorizations of AI devices rose from 114 in 2020 to 333 in 2025. |
| **76%** | Three AI devices out of four are in radiology. |
| **96%** | Almost every device is cleared through the 510(k) pathway, the shortest route, by equivalence with an existing device. |
| **36%** | Of the AI trials started between 2019 and 2022, more than one in three now has an unknown status. |
| **1,454 vs 79** | China takes part in the most AI clinical trials, but its companies hold only 79 FDA authorizations, against 713 for American ones. |
| **7.3%** | 112 AI devices have been recalled at least once, half of them within about 15 months, and software is the first known cause. |

## Research questions

<p align="justify">
<strong>Main question:</strong> <em>“Despite the narrative that AI ‘will revolutionize medicine’, in which medical fields is AI actually authorized and used?”</em>
</p>

| | Supporting question |
| :---: | --- |
| **Q1** | How has the number of authorized AI medical devices evolved? |
| **Q2** | Why does radiology dominate? |
| **Q3** | How large is the gap between published research, clinical trials and authorized products? |
| **Q4** | Which incidents or failures have been recorded? |

## Intended audience

| Audience | What they want to know |
| --- | --- |
| **Primary:** health students and professionals | Which AI tools are really authorized in their field, and how solid is the evidence behind them? |
| **Secondary:** general public interested in health | What does “AI in medicine” actually mean today, beyond the headlines? |

## Website structure

<p align="justify">
The website follows the four supporting questions, one chart section for each, and keeps only the charts that answer them best. The other charts stay available in a collapsible “More charts” panel at the end of the page.
</p>

| Section | Content |
| --- | --- |
| **Home** | Title, subtitle and a 3D sphere (three.js) with one point per authorized device, coloured by specialty |
| **Inspiration** | Why we chose this topic |
| **Behind the hype** | Key figures, definition of the FDA and sources |
| **Our questions** | Main question and the four supporting questions |
| **Who we are telling this story to** | Intended audience |
| **How fast AI is arriving** (Q1) | Two charts on the growth of authorizations |
| **Why radiology dominates** (Q2) | Three charts on specialties and on what the devices produce |
| **From papers to patients** (Q3) | Four charts comparing research, clinical trials and authorizations |
| **Where the devices come from** | The world map comparing authorized devices with AI clinical trials, and the origin of the devices over time |
| **When AI devices fail** (Q4) | Key figures and two charts on the recalls of AI devices, and what adverse-event reports can and cannot say |
| **What we found** | Answers to the main question and to Q1 to Q4 |
| **How we used AI** | How Claude helped with the animations and interactions, and how we checked its work |
| **Data at hand** | Datasets, known limits and glossary |
| **More charts** | Ten further charts, in a collapsible panel |

## Charts

<p align="justify">
Every chart is drawn with D3.js, animates when it scrolls into view, shows a tooltip on hover and includes a data table for accessibility (“Show the data”).
</p>

### Main story

| Chart | Type | What it shows | Question |
| --- | --- | --- | :---: |
| Every dot is one authorized device | Radial dot chart (extra), after The Rhythm of Food by Moritz Stefaner | One dot per device, by year and day of decision, coloured by year, with filters by specialty | Q1, Q2 |
| Authorizations have almost tripled since 2020 | Bar chart | Number of authorizations per year, from 2012 to 2026, with three FDA milestones | Q1 |
| Out of 100 AI devices, 76 are in radiology | Waffle chart | Distribution of 100 devices across specialties | Q2 |
| AI mostly outlines and measures, but rarely gives a diagnosis | Small multiple line charts | What devices produce, year by year | Q2 |
| Radiology outlines and measures, other specialties ask AI to classify | Heatmap | Share of each specialty's devices producing each AI output | Q2 |
| Trials and authorizations grow more than twice as fast as research | Indexed line chart (log scale) | Publications, trials and authorizations per year, 2016 = ×1 | Q1, Q3 |
| Neurology publishes 313 AI papers for every authorized device | Line chart | Cumulative publications per authorized device, by specialty | Q3 |
| One AI trial in three goes silent | 100% stacked bar chart | Status of AI trials by start year | Q3 |
| Trials that test an AI tool on patients enrol about 120 people | Box plot and jitter | Participants enrolled, by trial design | Q3 |
| China runs the most AI trials, but the United States obtains the most authorizations | Choropleth world map (Equal Earth projection) | Devices by applicant country, trials by site country, per million inhabitants, or the gap between the two, with a time slider and a full-screen explorer | Q1, Q3 |
| Until 2015 almost every AI device was American, but in 2025, 58% came from abroad | 100% stacked bar chart | Region of the applicant (United States, Europe, Israel, Asia, other) by decision year | Q1 |
| AI that acts is recalled far more often than AI that alerts | Horizontal stacked bar chart | Share of devices recalled at least once by what the AI produces, split between software and other causes | Q4 |
| Half of the recalled devices are recalled within about 15 months | Dot plot (beeswarm) | Time from authorization to the first recall, one dot per recalled device | Q4 |

### More charts

| Chart | Type | What it shows | Question |
| --- | --- | --- | :---: |
| Radiology grows faster than everything else combined | Grouped bar chart | Top five specialties in 2023, 2024 and 2025 | Q1, Q2 |
| A decade of AI, specialty by specialty | Heatmap | Authorizations by specialty and year, 2016 to 2026 | Q1, Q2 |
| Almost every device takes the shortest route | 100% stacked bar chart | Share of the 510(k), De Novo and PMA pathways by specialty | Q2, Q3 |
| Radiology took off first and never slowed down | Line chart | Cumulative authorizations per group, quarter by quarter | Q1, Q2 |
| Each specialty has its own wave | Ridgeline (extra) | Distribution of decision dates per specialty | Q1, Q2 |
| Most companies have a single AI device, but a few giants have dozens | Box plot and jitter | AI devices per company, by specialty group | Q2 |
| The most demanding pathway belongs to the past | Jitter and box plot | Decision dates within each regulatory pathway | Q3 |
| More than half of the AI devices authorized by the FDA come from abroad | Horizontal bar chart | Devices per country of the applicant, with the main companies on hover | Q1 |
| More trials, less uncertainty | Dot and confidence-interval chart | Median size of randomized trials per year, with bootstrap 95% intervals | Q3 |
| Software is the first known cause of AI device recalls | Stacked bar chart | Recall events per year by root cause, 2016 to 2026 | Q4 |

## Data

| Dataset | What it contributes | Questions | Status |
| --- | --- | :---: | :---: |
| [FDA: AI-Enabled Medical Devices list](https://www.fda.gov/medical-devices/software-medical-device-samd/artificial-intelligence-enabled-medical-devices) | 1,524 devices with decision date, specialty, company and clearance pathway (snapshot of 29 June 2026) | Q1, Q2 | Used |
| [openFDA: 510(k) API](https://open.fda.gov/apis/device/510k) | Applicant country and city of each device, joined by submission number (510(k), De Novo and PMA, downloaded 8 December 2026) | Q1, Q2 | Used |
| [ClinicalTrials.gov: API v2](https://clinicaltrials.gov/data-api/api) | 7,001 AI, machine-learning and deep-learning trials with start date, status, design and enrollment (downloaded 30 November 2026) | Q3 | Used |
| [PubMed: E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25501/) | Number of publications under the MeSH term “Artificial Intelligence” per year, overall and for three specialties | Q3 | Used |
| [openFDA: device recalls](https://open.fda.gov/apis/device/recall) | 377 recalled products linked to 112 AI devices by authorization number, with date, cause and status (downloaded 15 December 2026) | Q4 | Used |
| [openFDA: adverse events (MAUDE)](https://open.fda.gov/apis/device/event) | Adverse-event reports matched to the AI devices by brand name and manufacturer, used as context only (downloaded 15 December 2026) | Q4 | Used |

<p align="justify">
Every source above feeds the charts of the website.
</p>

<p align="justify">
The FDA list used in the charts comes from the versioned release of Wang et al. (2026), <em>Clinical-function annotations for 1524 US artificial intelligence medical-device authorizations</em>, v1.3.0, licensed CC BY 4.0: <a href="https://github.com/wang177777/fda-ai-clinical-function-annotations">github.com/wang177777/fda-ai-clinical-function-annotations</a>.
</p>

<p align="justify">
The world map uses country borders from <a href="https://www.naturalearthdata.com">Natural Earth</a> (1:110m, public domain), packaged as TopoJSON by <a href="https://github.com/topojson/world-atlas">world-atlas</a> v2.0.2. It is drawn on the Equal Earth projection, an equal-area projection: every country keeps its true relative size, so the coloured surfaces of the choropleth can be compared fairly, which Mercator does not allow.
</p>

<p align="justify">
Rates per million inhabitants use the 2025 population of the <a href="https://data.worldbank.org/indicator/SP.POP.TOTL">World Bank</a> (indicator SP.POP.TOTL, read through the <a href="https://github.com/datasets/population">datasets/population</a> mirror). Taiwan, absent from the World Bank data, uses the Ministry of the Interior figure for the end of 2025 (23,299,132). No rate is computed below 1 million inhabitants: a single device or trial would give an extreme value.
</p>

### Known limits

- The FDA list covers the United States only and is updated retroactively, so yearly counts differ between sources.
- The June 2026 snapshot contains decisions up to 30 March 2026, so 2026 is a partial year.
- Europe has no complete public equivalent yet, as EUDAMED is still incomplete.
- The country of a device is the one of the applicant's address in the FDA submission, which can be a local subsidiary rather than the headquarters.
- An authorization does not tell us whether a device is actually used in hospitals.
- MAUDE does not record whether the AI was involved in a report, and 95% of the reports matched to AI devices concern five products, so failures are measured with recalls, which are linked exactly to each device.

## Built with

| Tool | Use |
| --- | --- |
| HTML, CSS and JavaScript | Static single-page website, hosted on GitHub Pages |
| [D3.js](https://d3js.org) v7 | Interactive charts |
| [three.js](https://threejs.org) | 3D sphere on the homepage |
| [topojson-client](https://github.com/topojson/topojson-client) | Decodes the world map borders (copy in `js/vendor/`) |
| Python and pandas | Data preparation |

## Repository structure

```
ai-impact-on-medicine/
├── LICENSE                     MIT License
├── requirements.txt            Python dependencies of the data scripts
├── index.html                  Single page of the website
├── css/style.css               Styles and responsive layout
├── js/main.js                  Mobile menu, scroll animations and animated key figures
├── js/charts.js                D3 charts of the first two chart sections (animations, tooltips, data tables)
├── js/research.js              D3 charts of the "From papers to patients" section
├── js/origin.js                D3 charts of the "Where the devices come from" section
├── js/map.js                   D3 world map (Equal Earth) of the same section
├── js/incidents.js             D3 charts of the "When AI devices fail" section
├── js/vendor/topojson-client.min.js  Decoder for the TopoJSON borders
├── js/hero3d.js                three.js sphere of the homepage
├── assets/polygon-logo.svg     Animated Polygon logo
├── scripts/fetch_q3_data.py    Downloads the ClinicalTrials.gov and PubMed data
├── scripts/fetch_origin_data.py  Downloads the applicant country of each device (openFDA)
├── scripts/fetch_population.py   Downloads the population of each country (World Bank)
├── scripts/fetch_q4_data.py    Downloads the recalls and adverse-event reports of the AI devices (openFDA)
├── scripts/prepare_data.py     Turns the raw data into the chart data
└── data/
    ├── raw/fda_ai_devices_2026-06-29.csv   Raw FDA list (1,524 devices)
    ├── raw/clinicaltrials_ai_<date>.csv    AI clinical trials (ClinicalTrials.gov)
    ├── raw/pubmed_ai_counts_<date>.csv     AI publications per year (PubMed)
    ├── raw/fda_ai_origin_<date>.csv        Applicant country of each device (openFDA)
    ├── raw/country_lookup.csv              ISO codes, map ids and ClinicalTrials.gov names of each country
    ├── raw/population_<year>.csv           Population of each country (World Bank, Taiwan MOI)
    ├── raw/fda_ai_recalls_<date>.csv       Recalled products linked to the AI devices (openFDA)
    ├── raw/fda_ai_maude_<date>.csv         Adverse-event reports per AI device (openFDA MAUDE)
    ├── world-110m.js                      World borders (Natural Earth 1:110m, TopoJSON)
    └── chart-data.js                      Chart data generated by the Python script
```

## Run locally

Open `index.html` in a browser, or start a small local server:

```sh
python -m http.server 8000
```

then go to <http://localhost:8000>.

To regenerate the chart data from the raw files:

```sh
pip install -r requirements.txt
python scripts/fetch_q3_data.py      # optional: download a new ClinicalTrials.gov and PubMed snapshot
python scripts/fetch_origin_data.py  # optional: download a new openFDA snapshot of applicant countries
python scripts/fetch_population.py   # optional: download the latest World Bank population
python scripts/fetch_q4_data.py      # optional: download new recalls and adverse events (needs a free openFDA key)
python scripts/prepare_data.py
python scripts/check_figures.py      # check that every figure quoted on the site matches the data
```

## License

<p align="justify">
The code is released under the <a href="LICENSE">MIT License</a>. The data in <code>data/raw</code> keeps the license of its source: public domain for the FDA, ClinicalTrials.gov, PubMed and Natural Earth data, CC BY 4.0 for the Wang et al. (2026) release and the World Bank population.
</p>

---

<p align="center">
  <sub>Group Polygon · Data Visualization course · Università degli Studi di Genova · 2026/27</sub>
</p>
