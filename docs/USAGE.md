# Using the research website

[Install and start the server](../README.md#run-the-website), then open [localhost:8765](http://127.0.0.1:8765/). The five navigation links and the search button stay in the same place throughout the site; Method and the reports and archive are linked from every footer.

| Section | Use it to… |
| --- | --- |
| **The question** | Read the question, switch map layers, compare the saved hemisphere contrasts, and see the two explanations and where the evidence stands |
| **Evidence** | Filter the six tests and six follow-ups, open one to explore its chart, change the saved assumptions, read the values as a table and follow the links to the full method |
| **Atlas** | Inspect the magnetic field, topography, crust, geology, meteorites and laboratory records |
| **Timeline** | See the dated events with their ranges and caveats on one axis |
| **Sources** | Search the literature catalogue with reading depth, notes and exports |
| **Search** (`/`) | Find a study, a page, a written note or a core source by word, author or DOI |
| **Method** (footer) | Follow inputs, protocol, calculation, checks and verdicts; inspect follow-up execution status |
| **Reports and archive** (footer) | Reach the written reports, five reading dossiers, earlier workshops and dated archives |

## Three useful routes

**Understand a result.** Start with “Where the evidence stands,” open the linked technical report, then inspect its table, figure or manifest. A verdict applies to the named comparison and assumptions, not the whole origin of Mars's dichotomy.

**Explore a place or sample.** Open the Atlas. Change the map layer, select a candidate crater or search a meteorite. Keep source proposals and measured locations distinct. A source depth is a model-dependent equivalent depth; a surface epoch does not automatically date magnetic acquisition.

**Trace a claim.** Open the source catalogue or a reading dossier. Reading-depth labels distinguish metadata, abstracts and selected sections. Follow the original DOI or dataset attribution. The literature collection is selective, not an exhaustive systematic review.

## Controls and downloads

Maps and tables keep their own altitude, layer, region and filtering controls. On small screens, wide tables scroll within their frame. The scenario comparison and event chronology remain available through Reports; different event ages and uncertain source locations retain their labels.

Comparison CSV exports contain the complete curated tables, independent of display filters. The catalogue's RIS export follows the active library filters. Notes can be downloaded as Markdown. Scientific outputs show the saved run; opening a report does not start a calculation.

## Current pages and archives

Current reports are labeled “Current technical reference.” Earlier workshops, the regional pilot and background notes remain accessible with archive context. Use the current synthesis and audit for corrected interpretations, especially cooling durations, density scenarios and reversal statistics.

## Local operation

The browser connects to the server running in your terminal. Keep that terminal open; Ctrl+C stops it. If port 8765 is occupied, either use the existing site or start with `--port 8766` and open the corresponding address. Restart the server after Python server-code changes. Refresh the page after regenerating saved HTML.

GitHub is the code and documentation host. The localhost links work only while the application is running on your computer. No MCD installation is needed to browse the current website.
