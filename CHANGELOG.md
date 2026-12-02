# Change log

## 2 December 2026 — Map-sheet design and meridian transect

No numerical result, protocol or saved output changed. Verdict wording is unchanged.

- New visual design: a cool map-sheet background, navy ink for all interface elements, and colour reserved for data (rust for the south, blue for the north, ochre for conditional results).
- Typography: Archivo for titles, interface and charts, Source Serif 4 for long notes. Both are bundled in `web/fonts/` under the SIL Open Font License, so the site still works offline.
- A margin beside the map and beside every study states, always in the same order, what is a measured or published input, what is a model output and what is interpretation.
- **The question** is organised in five chapters. Its map gains a meridian transect: drag on the map or use the slider to read field strength, elevation and crustal thickness from pole to pole along one meridian. It is a plain read of one column of the stored display grid (`research/data/atlas.json`); nothing is recomputed, and the means shown are unweighted along that meridian. The grid holds field magnitude only, not the radial component.
- Accessibility pass: visible keyboard focus everywhere, slider and table alternatives to the drag gesture, reduced-motion respected by the single load animation, shareable `?meridian=` links.

## 2 December 2026 — Five views, interactive evidence and search

No numerical result, protocol or saved output changed. Verdict wording is unchanged.

- The site now has five views: **The question, Evidence, Atlas, Timeline, Sources**. Method and the reports and archive moved to the footer of every page; no page was removed.
- **Evidence** gathers the six tests and six follow-ups in one filterable list. Each opens on an interactive chart drawn from its saved output, with the saved assumptions as controls, a table of the plotted values and links to the full method.
- **The question** gains a map with four layers and a chart of the saved hemisphere contrasts. **Timeline** places the two dated-event compilations on one axis with their ranges and caveats.
- A site-wide search (press `/`) covers pages, the twelve studies, the written notes and the core sources.
- `scripts/site/build_app_data.py` copies saved outputs into `web/app-data.json` and `web/search-index.json`; it computes nothing. A test checks that every chart cites an existing saved file.
- Cleanup: one page shell and one chart palette shared by all pages, follow-up figures read from the saved summaries instead of typed, unused styles, code and the unused globe preview removed.

## 2 December 2026 — Site redesign and project name

No numerical result, protocol or saved output changed.

- Renamed the project to **Martian Dichotomy** in the README, citation file, launchers and package metadata. The Python module stays `marswind` so recorded code paths and checksums remain valid.
- Rebuilt the overview: the question, a data-derived map of the magnetic contrast, the two competing explanations, the six tests at a glance with their verdicts, and a three-tier summary of the evidence.
- Replaced the four-entry navigation with Overview, The six tests, Atlas, Reports, Sources and Method. The former Explore page became Reports and now lists the six follow-up studies with their outcomes.
- Moved every page to one light, readable theme (`web/site.css`) applied by a shared shell in `scripts/research/site_layout.py`; charts and the atlas magnetic layer were recoloured to match.
- Added `Start Martian Dichotomy.bat` for Windows and made both launchers prepare the environment on first start and open the browser.
- Pointed repository links to `charlottecrocicchia/martian-dichotomy`.

## 28 September 2026 — Evidence, follow-ups and a clearer research site

### Research

- Added the six discriminating tests, declared settings, source records, tables, figures and manifests.
- Incorporated the gravity-shell, inversion-filter, basal-flux and Poisson-reversal corrections documented in the implementation audit.
- Added Arabia support checks, boundary transects and the 23-cell regional decomposition, source depth versus surface age, and conditional density–remanence balances.
- Added rapid-body cooling and correlated-stack calculations. Corrected the band-duration diagnostic while preserving the simulated retention values and the earlier audit snapshot.
- Added the synthetic reversal-identifiability prerequisite. Its flexible acquisition clocks admit equivalent reversal histories; an ideal known-clock control succeeds. No observed-map transition date is inferred.
- Added the current evidence synthesis and interdisciplinary reading notes. Failed prerequisites and unexecuted stages remain explicit.

### Website and documentation

- Organized the site into Questions & answers, How we work, Results and Explore, with five reading dossiers and preserved archive URLs.
- Reworked the GitHub overview, research guide, methods, usage, validation, roadmap and reproduction instructions around the current project.
- Preserved historical atmospheric documentation separately and added contribution and citation guidance.
- Included original numerical outputs and attributed existing inputs; raw local archives, private configuration and temporary browser checks remain outside Git.

This is a research snapshot, not a claim of external scientific validation or a new software release number. Follow the Git history and each calculation's manifest for exact revisions.

## Earlier history

The repository began with atmospheric diagnostics and later developed a sourced dichotomy atlas, chronology, regional pilot, thermal and magnetic controls, and physical studies. The [historical documentation](docs/README.md) and Git history retain those stages. Their earlier results and test counts are not silently promoted to current validation.
