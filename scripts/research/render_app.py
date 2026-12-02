"""Server-rendered markup of the interactive views (evidence explorer, timeline, home summaries).

The text is complete without JavaScript; web/views.js adds filters and draws the charts from web/app-data.json.
"""
from html import escape
from pathlib import Path
import sys

from site_layout import VERSION

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = f'<script defer src="/assets/plotly.min.js"></script><script defer src="/assets/views.js?v={VERSION}"></script>'
CHIP = {'supports': 'supports', 'weakens': 'constrains', 'constrains': 'constrains', 'undecided': 'undecided', 'unsupported': 'open'}


def app_data():
    sys.path.insert(0, str(ROOT/'scripts/site'))
    from build_app_data import build
    return build()


def chip(study, data):
    return f'<span class="chip chip-{CHIP[study["verdict"]]}">{escape(study.get("verdictLabel") or data["verdicts"][study["verdict"]])}</span>'


def name(study):
    return ('Test ' if study['group'] == 'test' else 'Follow-up ')+study['number']


def tiles(data):
    studies = data['studies']
    count = lambda *kinds: sum(s['verdict'] in kinds for s in studies)
    cells = [(len(studies), 'studies', 'Six declared tests, then six follow-ups run on 28 September 2026.'),
             (count('constrains', 'weakens'), 'add a constraint', 'They narrow what a scenario must satisfy, within declared models.'),
             (count('undecided'), 'not decisive', 'The measured association does not separate the explanations.'),
             (count('unsupported'), 'stop at their own support check', 'Reported as a limit of the design, not as a geological conclusion.'),
             (0, 'select a single origin', 'The work constrains possible histories; it does not pick one.')]
    return '<div class="kpi-row">'+''.join(f'<div class="kpi"><b>{value}</b><span>{escape(label)}</span><small>{escape(text)}</small></div>' for value, label, text in cells)+'</div>'


def glance(data):
    items = ''.join(f'<li><a href="/research/evidence#{s["id"]}"><span class="glance-name">{name(s)}</span><b>{escape(s["topic"])}</b>{chip(s, data)}</a></li>' for s in data['studies'])
    return f'<ol class="glance">{items}</ol>'


READING = {
    'constrains': 'Narrows what a scenario must satisfy, within the declared model and inputs. It does not select an origin of the dichotomy.',
    'undecided': 'The measured association does not separate the two explanations. It is reported as measured, not as support for either.',
    'unsupported': 'The design did not pass its own support check. This is a limit of the test, not a geological conclusion.',
}


def registers(measured, modelled, interpreted, note=''):
    """The margin shared by every view: input, model output and interpretation, always in this order."""
    note = f'<p>{note}</p>' if note else ''
    return (f'<aside class="margin-notes" aria-label="What is measured, modelled and interpreted"><dl>'
            f'<dt class="register measured">Measured or published input</dt><dd>{escape(measured)}</dd>'
            f'<dt class="register modelled">Model output</dt><dd>{escape(modelled)}</dd>'
            f'<dt class="register interpreted">Interpretation</dt><dd>{escape(interpreted)}</dd></dl>{note}</aside>')


def study_card(study, data):
    files = ', '.join(f'<a href="{path}" download>{path.rsplit("/", 1)[1]}</a>' for path in study['chart']['source'])
    text = ' '.join([name(study), study['topic'], study['question'], study['answer'], study['numbers'], data['axes'][study['axis']]]).lower()
    question = study['question'] if study['group'] == 'test' else study['topic']
    numbers = f'<p class="study-numbers"><b>Numbers behind this answer.</b> {escape(study["numbers"])}</p>' if study['numbers'] else ''
    more = ('<a href="'+study['detail']+'">Method, figure and limits</a><a href="'+study['report']+'">Full technical report</a>' if study['group'] == 'test'
            else '<a href="'+study['report']+'">Protocol, result and limits</a>')
    margin = registers(study['input'], study['model'], READING[study['verdict']])
    return f'''<details class="study" id="{study['id']}" data-group="{study['group']}" data-axis="{study['axis']}" data-verdict="{study['verdict']}" data-text="{escape(text, quote=True)}">
<summary><span class="study-index">{study['number']}</span><span class="study-head"><span class="study-topic">{name(study)}<span class="axis">{escape(data['axes'][study['axis']])}</span></span><b class="study-question">{escape(question)}</b><span class="study-answer">{escape(study['answer'])}</span></span>{chip(study, data)}</summary>
<div class="study-body sheet"><div><div class="chart-card"><div class="chart-controls"></div><div class="chart-plot" role="img"></div><p class="chart-note" hidden></p>
<div class="chart-tools"><button type="button" class="table-toggle" aria-expanded="false">Show the values as a table</button><span class="chart-source">Saved outputs plotted here: {files}</span></div><div class="chart-table" hidden></div></div>
{numbers}<p class="study-links">{more}</p></div>{margin}</div></details>'''


def evidence(data):
    option = lambda items: ''.join(f'<option value="{key}">{escape(label)}</option>' for key, label in items)
    used = {s['verdict'] for s in data['studies']}
    cards = ''.join(study_card(s, data) for s in data['studies'])
    return f'''<section class="page-head"><h1>Twelve studies, each with its numbers and its limit</h1>
<p class="lead">Each study asks one declared question of public data. Open a line to see the chart, change the saved assumptions and read what the verdict covers. A verdict applies to the tested scenario only.</p></section>
{tiles(data)}
<form class="filters" id="studyFilters" role="search" aria-label="Filter the studies">
<label>Search the studies<input type="search" name="q" placeholder="cooling, Zhurong, magnetite…"></label>
<label>Kind<select name="group"><option value="">Tests and follow-ups</option><option value="test">The six tests</option><option value="followup">The six follow-ups</option></select></label>
<label>Bears on<select name="axis"><option value="">Any part of the question</option>{option(data['axes'].items())}</select></label>
<label>Verdict<select name="verdict"><option value="">Any verdict</option>{option((k, v) for k, v in data['verdicts'].items() if k in used)}</select></label>
<button type="reset" class="quiet">Reset</button></form>
<p id="studyCount" class="filter-count" role="status">All {len(data['studies'])} studies</p>
<div id="studies" class="study-list">{cards}</div>
<p id="studyEmpty" class="chart-empty" hidden>No study matches these filters. Reset them to see all twelve.</p>
<section class="after-list"><h2>What does a verdict cover?</h2><p class="section-lead">A measurement, a model output and an interpretation are three different things. Each line keeps them apart. “Adds a constraint” means a scenario must now satisfy a number, inside the declared model. A study that stops at its support check cannot answer with the present inputs. It says nothing about Mars. The <a href="/research/method">method page</a> gives the inputs, protocols and verdict rules, and the <a href="/research/dossiers/audit">audit</a> lists the corrections made to the first run.</p></section>'''



def timeline(data):
    events = data['timeline']
    sets = sorted({e['set'] for e in events})
    def source(e):
        label = 'DOI' if 'doi.org' in e['source'] else ('Project note' if e['source'].startswith('/') else 'Source')
        return f'<a href="{escape(e["source"], quote=True)}">{label}</a>'
    rows = ''.join(f'<tr data-set="{escape(e["set"], quote=True)}"><th scope="row">{escape(e["label"])}<small>{escape(e["subject"])}</small></th><td>{escape(e["text"])}<small>{escape(e["kind"])}{" · "+escape(e["method"]) if e["method"] else ""}</small></td><td>{escape(e["caveat"])}</td><td>{source(e)}</td></tr>' for e in events)
    options = ''.join(f'<option value="{escape(s, quote=True)}">{escape(s)}</option>' for s in sets)
    return f'''<section class="page-head"><h1>What is dated, and how firmly</h1>
<p class="lead">Rock, alteration and interpreted magnetic ages on one axis. A dot is a reported age, a bar a range, an arrow an open bound. The dotted lines mark the two dynamo-end cases assumed in the cooling tests; they are assumptions, not dated events. No event here dates the dichotomy itself.</p></section>
<form class="filters" id="timelineFilters" aria-label="Timeline options">
<label>Period shown<select name="span"><option value="early">First billion years (4.6 to 3.6 Ga)</option><option value="all">All of Martian history</option></select></label>
<label>Chronology<select name="set"><option value="">Both compilations</option>{options}</select></label></form>
<div class="chart-card"><div id="timelinePlot" class="chart-plot" role="img" aria-label="Dated events on a time axis; the table below lists the same events."><p class="chart-empty">Loading the timeline…</p></div></div>
<section class="after-list"><h2>Every event, with its caveat</h2><p class="section-lead">The two compilations overlap. Duplicates are kept so each entry can be traced to its source. Events without a numerical age are listed, not plotted.</p>
<div class="table-scroll"><table id="timelineTable"><thead><tr><th scope="col">Event</th><th scope="col">Age as reported</th><th scope="col">What it does not show</th><th scope="col">Source</th></tr></thead><tbody>{rows}</tbody></table></div></section>'''
