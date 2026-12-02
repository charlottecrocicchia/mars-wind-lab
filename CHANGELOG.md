# Change log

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
