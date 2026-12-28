<h1 align="center">AI at the Doctor's</h1>

<p align="center">
  <img src="assets/polygon-logo.svg" alt="Polygon logo: an atom with three orbiting electrons" width="120" height="120">
</p>

<p align="center">
  <strong>Where is AI actually entering medicine?</strong><br>
  Data Visualization course, Università degli Studi di Genova, 2026/27
</p>

<p align="center">
  <a href="https://i2s9.github.io/ai-impact-on-medecine/"><strong>Visit the website</strong></a>
</p>

---

## About the project

Headlines regularly announce that AI will “revolutionize medicine”, yet few people know which AI tools are really authorized, in which specialties and on what evidence. Before an AI tool can be sold as a medical device in the United States, the Food and Drug Administration (FDA) has to authorize it, and each authorization leaves a public record: a date, a company, a medical specialty and a regulatory pathway.

This website follows the 1,524 AI-enabled devices on the FDA list. It shows when they arrived, what they do and where they come from, then compares them with the research, the clinical trials and the recalls around them. It is made for health students and professionals who want to know which tools exist in their field, and for anyone curious about what “AI in medicine” means today.

## Our questions

> Despite the narrative that AI “will revolutionize medicine”, in which medical fields is AI actually authorized and used?

1. How has the number of authorized AI medical devices evolved?
2. Why does radiology dominate?
3. How large is the gap between published research, clinical trials and authorized products?
4. Which incidents or failures have been recorded?

## What we found

| Figure | What it means |
| :---: | --- |
| **×2.9** | The FDA authorized 114 AI devices in 2020 and 333 in 2025. That year, 58% of them came from companies outside the United States. |
| **76%** | Three AI devices out of four are in radiology. They mostly outline and measure structures on images, and only 15% classify or diagnose. |
| **36%** | More than one in three AI trials started between 2019 and 2022 now has an unknown status. |
| **1,454&nbsp;vs&nbsp;79** | China takes part in the most AI trials, but its companies hold only 79 FDA authorizations, against 713 for American ones. |
| **112** | AI devices have been recalled at least once, half of them within about 15 months. That is no more than comparable devices, but software recalls are three times as frequent as for the average device of the same years. |

## What is on the website

The page is read from top to bottom, and each section answers one question.

- **How fast AI is arriving** shows every device as a dot on a radial calendar, then the authorizations year by year.
- **Why radiology dominates** looks at the specialties and at what the AI of each device produces.
- **From papers to patients** compares publications, clinical trials and authorizations.
- **Where the devices come from** is a world map with several layers, a time slider and a full-screen explorer.
- **When AI devices fail** follows the recalls, compares them with all the other FDA devices, and explains what adverse-event reports can and cannot say.

After our findings, an explorer lets you search the 1,524 devices one by one, by name, company, specialty or what the AI produces, with a link to the FDA record of each. The page ends with how we used AI, the data and its limits, a glossary, and ten more charts for those who want to go further. Every chart has a “Show the data” button that opens the figures behind it.

## Data

| Source | What we use it for |
| --- | --- |
| [FDA list of AI-enabled devices](https://www.fda.gov/medical-devices/software-medical-device-samd/artificial-intelligence-enabled-medical-devices) | The 1,524 devices, with date, specialty, company and pathway (June 2026) |
| [Wang et al. (2026)](https://github.com/wang177777/fda-ai-clinical-function-annotations), v1.3.0 | The same list, with what the AI of each device produces |
| openFDA | [Country](https://open.fda.gov/apis/device/510k) of each company, [recalls](https://open.fda.gov/apis/device/recall) and [adverse events](https://open.fda.gov/apis/device/event) |
| [openFDA bulk downloads](https://open.fda.gov/data/downloads) | All 510(k) and De Novo decisions and all device recalls, to compare the AI devices with the other devices |
| [ClinicalTrials.gov](https://clinicaltrials.gov/data-api/api) | 7,001 AI clinical trials |
| [PubMed](https://www.ncbi.nlm.nih.gov/books/NBK25501/) | Number of AI publications per year |
| [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL) | Population of each country, through [datasets/population](https://github.com/datasets/population) (Ministry of the Interior for Taiwan) |
| [Natural Earth](https://www.naturalearthdata.com) | Borders of the world map, through [world-atlas](https://github.com/topojson/world-atlas) |

The raw files are downloaded and analysed with Python. The recalls and the countries are linked to the devices by their FDA authorization number.

### Limits

- The FDA list covers the United States only, and the FDA itself says that it is not comprehensive.
- An authorization does not say whether a device is really used in hospitals.
- 2026 is a partial year, with decisions up to 30 March.
- The country is the one of the company that filed the device, which can be a local subsidiary.
- Adverse-event reports do not record whether the AI was involved, so we measure failures with recalls.

## Run it locally

Open `index.html` in a browser. An internet connection is needed to load the chart libraries. To rebuild the chart data and check that the figures quoted on the website match it:

```sh
pip install -r requirements.txt
python scripts/prepare_data.py
python scripts/check_figures.py
```

The `fetch_` scripts in the same folder download new versions of the raw data.

## How the repository is organized

- `index.html` and `css` hold the page and its style
- `js` holds the charts, made with [D3.js](https://d3js.org), and the 3D sphere, made with [three.js](https://threejs.org)
- `scripts` holds the Python scripts that download, prepare and check the data
- `data` holds the raw files and the data used by the charts

## License

The code is under the [MIT License](LICENSE). The data keeps the license of its source: CC BY 4.0 for Wang et al. (2026) and the World Bank, public domain for the FDA, ClinicalTrials.gov, PubMed and Natural Earth data.

---

<p align="center">
  <sub>Group Polygon · Data Visualization course · Università degli Studi di Genova · 2026/27</sub>
</p>
