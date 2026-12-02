# Visual assets

The README's Python-version and code-license badges are original SVG labels in `docs/images/`. They are served from the repository; the scientific-checks badge is supplied by GitHub Actions.

## Repository screenshots

`docs/images/site-overview.png` is an unaltered browser capture of the current home page, refreshed on 2 December 2026. `docs/images/meteorite-atlas.png`, captured on 27 September, shows the meteorite atlas with Karratha selected. These are interface previews of the saved research snapshot, not new measurements or inferred meteorite locations.

The map and globe use the existing authorized MOLA display grid; meteorite proposals retain their source links and uncertainty labels. Underlying data attribution and terms remain in the [manifest](../research/data/manifest.json) and [meteorite records](../research/data/meteorites.json). Capture only the website viewport when refreshing these images, so browser controls and unrelated personal information are excluded.

## Current research workspace

The interface, restyled on 2 December 2026 with a light paper background, a rust accent and slate for contrast, uses original HTML, CSS and SVG graphics; the shared layer is `web/site.css`. Plotly supplies the interactive charts and retains its own [license](../web/PLOTLY-LICENSE.txt). Chart colors encode the quantities and categories stated in their captions; colors do not rank origin hypotheses.

`web/images/magnetic-dichotomy.svg`, shown on the overview, is a project-generated display of the stored 2° field magnitudes at 150 km from `research/data/atlas.json` (Langlais et al. 2019, Zenodo 3876714, CC BY 4.0) with the Andrews-Hanna et al. (2008) boundary distributed with the Wieczorek et al. (2022) archive (Zenodo 6477509, CC BY 4.0). It involves no new calculation and is redrawn with `python scripts/site/render_hero_map.py`. The atlas magnetic layer uses the same rust colour scale.

Regenerate the map, the chart bundle and the pages with `python scripts/research/render_overview.py`. `scripts/site/build_app_data.py` copies saved outputs into `web/app-data.json` and `web/search-index.json` for the interactive views (`web/views.js`); the charts display saved calculations and perform no inversion or real-time computation. The chart palette (rust for the south, blue for the north, violet and green for other series) is defined once in `web/site.js` and was checked for colour-vision separation.

The scientific export figures retain their original publication palettes and file checksums. Changing the website theme does not modify numerical outputs or recolor those saved evidence files.

## Retained historical image

`web/images/mars-viking.jpg` is the **Mars Planet Globe** mosaic published by NASA and credited to **NASA/JPL-Caltech**. No page currently displays it. The older decorative image remains as an attributed repository asset; it is not a numerical observation layer.

- [Source and credit](https://science.nasa.gov/resource/mars-planet-globe/)
- [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)

NASA/JPL-Caltech does not endorse this personal project. The application's MIT license does not relicense the external asset.

## Fonts

`web/fonts/` holds the Latin subsets of Archivo (variable weight and width) and Source Serif 4 (roman and italic), taken from the `@fontsource-variable` npm packages. Both families are licensed under the SIL Open Font License 1.1; the licence texts are `web/fonts/ARCHIVO-OFL.txt` and `web/fonts/SOURCE-SERIF-4-OFL.txt`. They are served locally so the site needs no network access.

## Interface palette

Interface elements use navy ink (`#16263a`) on a cool sheet (`#f1f4f6`). Colour is reserved for data: rust (`#b5532f`) for the south, blue (`#2a78b5`) for the north, ochre for conditional results. The tokens live in `web/site.css` (`:root`) and the chart colours in `web/site.js`.
