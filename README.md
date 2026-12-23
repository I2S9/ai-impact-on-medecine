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

Headlines regularly announce that AI will “revolutionize medicine”, yet few people know which AI tools are really authorized, in which specialties and on what evidence. This website follows the 1,524 AI-enabled medical devices on the list of the US Food and Drug Administration (FDA), and compares them with the research and the clinical trials around them. It is made for health students and professionals, and for anyone curious about health.

## What we found

- **Growth.** The FDA authorized 114 AI devices in 2020 and 333 in 2025.
- **Radiology.** Three AI devices out of four are in radiology, where they mostly outline and measure structures on images.
- **Evidence.** More than one in three AI trials started between 2019 and 2022 now has an unknown status.
- **Geography.** China takes part in the most AI trials, but its companies hold only 79 authorizations, against 713 for American ones.
- **Failures.** 112 AI devices have been recalled at least once, and software is the first known cause.

## Data

- [FDA list of AI-enabled devices](https://www.fda.gov/medical-devices/software-medical-device-samd/artificial-intelligence-enabled-medical-devices), snapshot of 29 June 2026, through the annotated release of [Wang et al. (2026)](https://github.com/wang177777/fda-ai-clinical-function-annotations), v1.3.0
- [openFDA](https://open.fda.gov/apis/device/510k) for the country of each company, the recalls and the adverse events
- [ClinicalTrials.gov](https://clinicaltrials.gov/data-api/api) for 7,001 AI trials, and [PubMed](https://www.ncbi.nlm.nih.gov/books/NBK25501/) for the publications
- [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL) for the population, read through [datasets/population](https://github.com/datasets/population), and the Ministry of the Interior for Taiwan
- [Natural Earth](https://www.naturalearthdata.com) for the borders of the map, through [world-atlas](https://github.com/topojson/world-atlas)

The FDA list covers the United States only and is not comprehensive, and an authorization does not say whether a device is used in hospitals. The other limits are explained on the website.

## Run it locally

Open `index.html` in a browser. To rebuild the chart data and check the figures quoted on the website:

```sh
pip install -r requirements.txt
python scripts/prepare_data.py
python scripts/check_figures.py
```

The charts are made with [D3.js](https://d3js.org), the 3D sphere with [three.js](https://threejs.org) and the data preparation with Python and pandas. The code of the charts is in `js`, the Python scripts are in `scripts` and the raw data is in `data/raw`.

## License

The code is under the [MIT License](LICENSE). The data keeps the license of its source: CC BY 4.0 for Wang et al. (2026) and the World Bank, public domain for the FDA, ClinicalTrials.gov, PubMed and Natural Earth data.

---

<p align="center">
  <sub>Group Polygon · Data Visualization course · Università degli Studi di Genova · 2026/27</sub>
</p>
