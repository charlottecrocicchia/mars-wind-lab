"""Reshape saved research outputs into the bundle read by the interactive pages.

No calculation is performed here: every plotted value is copied from a saved file under
research/ and each chart records the file it came from. Outputs:
  web/app-data.json     studies (six tests, six follow-ups) with chart variants, the timeline,
                        and the saved hemisphere contrasts
  web/search-index.json titles and short descriptions of studies, pages, notes and core sources
"""
import csv
import json
import re
import sys
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
R = ROOT/'research'
sys.path.insert(0, str(ROOT/'scripts/research'))
sys.path.insert(0, str(ROOT/'src'))

from reading_collection import PAGES, CURRENT_NOTES  # noqa: E402
from render_collection import followups  # noqa: E402
from render_site import numbers, test_definitions, TEST_META, BEARS, VERDICT_LABEL  # noqa: E402

NORTH, SOUTH = 'north', 'south'          # colour roles resolved by web/views.js
FILES = '/research/files/'


def rows(path):
    with open(R/path, newline='') as handle:
        return list(csv.DictReader(handle))


def load(path):
    return json.loads((R/path).read_text())


def num(value):
    return float(value) if value not in ('', None) else None


def series(name, role, x, y, **extra):
    return {'name': name, 'role': role, 'x': x, 'y': y, **extra}


def variant(kind, data, x, y, **extra):
    return {'type': kind, 'series': data, 'x': x, 'y': y, **extra}


def control(key, label, options):
    return {'id': key, 'label': label, 'options': [{'value': str(v), 'label': l} for v, l in options]}


# ---------------------------------------------------------------- the six tests

def chart_age():
    classes = rows('discriminating/age_transfer_classes.csv')
    labels = load('discriminating/age_transfer.json')['rank_labels']
    skills = rows('discriminating/age_transfer_skills.csv')
    variants = {}
    for altitude in ('150', '400'):
        data = []
        for region, name, role in (('north_of_boundary', 'North of the boundary', NORTH), ('south_of_boundary', 'South of the boundary', SOUTH)):
            sel = sorted((r for r in classes if r['region'] == region and r['altitude_km'] == altitude), key=lambda r: float(r['rank']))
            data.append(series(name, role, [labels[f'{float(r["rank"]):g}'] for r in sel], [num(r['mean_field_nt']) for r in sel],
                               text=[f'{r["cells"]} cells' for r in sel]))
        variants[f'field|{altitude}'] = variant('bar', data, {'title': 'Mapped surface epoch, oldest to youngest'},
                                                {'title': f'Field at {altitude} km (nT, back-transformed log mean)'})
    order = ['hemisphere', 'age', 'age_ordinal', 'structure', 'location', 'hemisphere+age', 'structure+age', 'location+age', 'all']
    for altitude in ('150', '400'):
        pick = {(r['model'], r['split']): num(r['skill_over_training_mean']) for r in skills if r['altitude_km'] == altitude and r['density_kg_m3'] == '2900'}
        data = [series('Six 60° longitude wedges held out', 'accent', order, [pick.get((m, 'regional_0')) for m in order]),
                series('Same wedges rotated by 30°', 'muted', order, [pick.get((m, 'regional_30')) for m in order])]
        variants[f'skill|{altitude}'] = variant('bar', data, {'title': 'Predictor set'}, {'title': 'Out-of-region skill over the training mean'},
                                                refs=[{'axis': 'y', 'value': 0, 'label': 'no skill'}])
    return {'source': ['discriminating/age_transfer_classes.csv', 'discriminating/age_transfer_skills.csv'],
            'controls': [control('view', 'Show', [('field', 'Field strength by surface epoch'), ('skill', 'Predictive skill by predictor set')]),
                         control('altitude', 'Model altitude', [('150', '150 km'), ('400', '400 km')])],
            'variants': variants}


def chart_cooling():
    ages = rows('discriminating/thermal_acquisition_ages.csv')
    variants = {}
    for hemisphere in ('South', 'North'):
        for carrier, curie in (('magnetite', '580 °C'), ('pyrrhotite', '325 °C'), ('hematite', '670 °C')):
            sel = [r for r in ages if r['hemisphere'] == hemisphere and r[f'{carrier}_age_q50_ga'] != '']
            data = [series(f'Median age of last cooling through {curie}', SOUTH if hemisphere == 'South' else NORTH,
                           [num(r['depth_km']) for r in sel], [num(r[f'{carrier}_age_q50_ga']) for r in sel],
                           lo=[num(r[f'{carrier}_age_q05_ga']) for r in sel], hi=[num(r[f'{carrier}_age_q95_ga']) for r in sel],
                           band='5th to 95th percentile of accepted histories')]
            variants[f'{hemisphere}|{carrier}'] = variant('line', data, {'title': 'Depth (km)'}, {'title': 'Age (Ga)'},
                                                         refs=[{'axis': 'y', 'value': 4.1, 'label': 'dynamo end, 4.1 Ga case'}, {'axis': 'y', 'value': 3.7, 'label': 'dynamo end, 3.7 Ga case'}],
                                                         empty='No accepted history crosses this Curie point at any tabulated depth.')
    return {'source': ['discriminating/thermal_acquisition_ages.csv'],
            'controls': [control('hemisphere', 'Hemisphere', [('South', 'South'), ('North', 'North')]),
                         control('carrier', 'Magnetic carrier', [('magnetite', 'Magnetite'), ('pyrrhotite', 'Pyrrhotite'), ('hematite', 'Hematite')])],
            'variants': variants}


def ecdf(values):
    values = sorted(v for v in values if v is not None)
    return values, [(i + 1) / len(values) for i in range(len(values))]


def chart_amplitude():
    windows = rows('discriminating/amplitude_windows.csv')
    geometries = [('required_thick20_centered_a_m', '20 km layer centred on the source depth'),
                  ('required_thin10_centered_a_m', '10 km layer centred on the source depth'),
                  ('required_surface_to_depth_a_m', 'Layer from the surface to the source depth'),
                  ('required_thick20_after_poisson_cancellation_chron_0.67_myr_a_m', '20 km layer after cancellation, random reversals every 0.67 Myr'),
                  ('required_thick20_after_poisson_cancellation_chron_100_myr_a_m', '20 km layer after cancellation, random reversals every 100 Myr')]
    variants = {}
    for column, _ in geometries:
        data = []
        for region, role in (('North', NORTH), ('South', SOUTH)):
            x, y = ecdf([num(r[column]) for r in windows if r['region'] == region])
            data.append(series(f'{region} ({len(x)} source windows)', role, x, y))
        variants[column] = variant('line', data, {'title': 'Required uniform magnetization (A/m)', 'log': True},
                                   {'title': 'Share of windows at or below this value', 'percent': True},
                                   refs=[{'axis': 'x', 'value': 5, 'label': '5 A/m'}, {'axis': 'x', 'value': 20, 'label': '20 A/m'}], step=True)
    return {'source': ['discriminating/amplitude_windows.csv'], 'controls': [control('geometry', 'Source geometry', geometries)], 'variants': variants}


def chart_coherence():
    table = rows('discriminating/thermal_coherence.csv')
    chrons = ['0.67', '2', '5', '10', '20', '50', '100', '200', '500', '1000']
    variants, cases = {}, []
    for r in table:
        case = f'{r["hemisphere"]}, {r["depth_km"]} km, {r["carrier"]}'
        cases.append((case, f'{case} ({r["histories"]} histories)'))
        for timing in ('poisson', 'periodic'):
            role = SOUTH if r['hemisphere'] == 'South' else NORTH
            data = [series('Median retained fraction', role, [float(c) for c in chrons], [num(r[f'{timing}_retained_median_chron_{c}_myr']) for c in chrons],
                           hi=[num(r[f'{timing}_retained_q95_chron_{c}_myr']) for c in chrons], lo=[num(r[f'{timing}_retained_median_chron_{c}_myr']) for c in chrons],
                           band='median to 95th percentile')]
            variants[f'{case}|{timing}'] = variant('line', data, {'title': 'Mean time between reversals (Myr)', 'log': True},
                                                   {'title': 'Fraction of the magnetization retained', 'percent': True, 'range': [0, 1.02]},
                                                   refs=[{'axis': 'y', 'value': 0.5, 'label': 'half retained'}], markers=True)
    return {'source': ['discriminating/thermal_coherence.csv'],
            'controls': [control('case', 'Hemisphere, depth and carrier', cases),
                         control('timing', 'Reversal timing', [('poisson', 'Random (Poisson)'), ('periodic', 'Perfectly periodic')])],
            'default': {'case': 'South, 30 km, magnetite'}, 'variants': variants}


def chart_surface():
    sites = load('discriminating/surface_check.json')['sites']
    zh, ins = sites['Zhurong'], sites['InSight']
    options, variants = [], {}
    for p in zh['predictions']:
        key = f'{p["lmax"]}|{p["radius_label"]}'
        label = f'Degree {p["lmax"]}, {p["radius_label"].replace("_", " ")}'
        options.append((key, label))
        ins_p = next((q for q in ins['predictions'] if q['lmax'] == p['lmax'] and q['radius_label'] == p['radius_label']), ins['predictions'][0])
        cats = ['Zhurong (total field)', 'InSight (total field)']
        data = [series('Orbital model continued to the surface', 'accent', [p['total_nt'], ins_p['total_nt']], cats),
                series('Measured on the ground', 'ink', [sum(zh['observed_total_range_nt']) / 2, ins['observed_total_nt']], cats,
                       lo=[zh['observed_total_range_nt'][0], ins['observed_total_nt']], hi=[zh['observed_total_range_nt'][1], ins['observed_total_nt']],
                       text=[f'reported range {zh["observed_total_range_nt"][0]}–{zh["observed_total_range_nt"][1]} nT (marker at mid-range)', 'about 2,000 nT'])]
        note = '' if ins_p is not ins['predictions'][0] or p is zh['predictions'][0] else 'InSight is tabulated for degree 134 at the local surface only; that value is shown.'
        variants[key] = variant('dots', data, {'title': 'Total field at the surface (nT)', 'log': True}, {'title': ''}, note=note)
    return {'source': ['discriminating/surface_check.json'], 'controls': [control('model', 'Truncation and radius (Zhurong)', options)],
            'default': {'model': '134|reference_sphere_3393.5'}, 'variants': variants}


def chart_crust():
    scenarios = load('discriminating/crust_inversion.json')['scenarios']
    labels = [s['label'] for s in scenarios]
    contrast = [series('South minus north mean thickness', 'accent', [s['south_minus_north_km'] for s in scenarios], labels)]
    means = [series('North mean', NORTH, [s['north_mean_km'] for s in scenarios], labels), series('South mean', SOUTH, [s['south_mean_km'] for s in scenarios], labels)]
    return {'source': ['discriminating/crust_inversion.json'],
            'controls': [control('view', 'Show', [('contrast', 'Thickness contrast by density scenario'), ('means', 'Mean thickness of each hemisphere')])],
            'variants': {'contrast': variant('hbar', contrast, {'title': 'South minus north crustal thickness (km)'}, {'title': ''}, refs=[{'axis': 'x', 'value': 0, 'label': 'no contrast'}]),
                         'means': variant('dots', means, {'title': 'Mean crustal thickness (km)'}, {'title': ''})}}


# ---------------------------------------------------------------- the six follow-ups

def chart_arabia():
    table = rows('followup/arabia/matching_diagnostics.csv')
    gates = load('followup/arabia/protocol.json')['decision_gates']
    data = [series('One matching setting (crust density × caliper)', 'accent', [num(r['target_area_fraction_matched']) for r in table],
                   [num(r['maximum_absolute_post_smd']) for r in table],
                   text=[f'{r["setting"]}: {r["matched_pairs"]} matched pairs' for r in table])]
    return {'source': ['followup/arabia/matching_diagnostics.csv', 'followup/arabia/protocol.json'], 'controls': [],
            'variants': {'': variant('scatter', data, {'title': 'Share of the Arabia target area that finds a match', 'percent': True, 'range': [0, 1]},
                                     {'title': 'Largest remaining covariate imbalance (standardized mean difference)', 'range': [0, None]},
                                     refs=[{'axis': 'x', 'value': gates['minimum_target_coverage_fraction'], 'label': 'coverage needed'},
                                           {'axis': 'y', 'value': gates['maximum_absolute_standardized_mean_difference'], 'label': 'balance needed'}],
                                     note='A setting passes only to the right of the coverage line and below the balance line. None does.')}}


def chart_boundary():
    table = rows('followup/boundary_walk/contrasts.csv')
    minimum = load('followup/boundary_walk/protocol.json')['blocks']['minimum_blocks_for_calibration']
    names = {'line_0': 'Real boundary', 'line_500': 'Line shifted 500 km south', 'line_1000': 'Line shifted 1,000 km south',
             'real_minus_500': 'Real vs 500 km shift, common stations', 'real_minus_1000': 'Real vs 1,000 km shift, common stations'}
    variants = {}
    for altitude in ('150', '400'):
        for selection in ('both_pure_noachian', 'same_noachian_epoch_rank'):
            sel = [r for r in table if r['altitude_km'] == altitude and r['selection'] == selection and float(r['block_offset_fraction']) == 0]
            for distance in ('200', '400', '600'):
                pick = {r['comparison']: int(r['retained_blocks']) for r in sel if r['distance_each_side_km'] == distance}
                data = [series('Adequately covered blocks', 'accent', list(names.values()), [pick.get(k) for k in names])]
                variants[f'{altitude}|{selection}|{distance}'] = variant(
                    'bar', data, {'title': ''}, {'title': 'Adequately covered 1,000 km blocks'},
                    refs=[{'axis': 'y', 'value': minimum, 'label': f'{minimum} blocks needed to calibrate'}])
    return {'source': ['followup/boundary_walk/contrasts.csv', 'followup/boundary_walk/protocol.json'],
            'controls': [control('altitude', 'Model altitude', [('150', '150 km'), ('400', '400 km')]),
                         control('selection', 'Station pairs kept', [('both_pure_noachian', 'Both sides purely Noachian'), ('same_noachian_epoch_rank', 'Same Noachian epoch on both sides')]),
                         control('distance', 'Station distance from the line', [('200', '200 km'), ('400', '400 km'), ('600', '600 km')])],
            'variants': variants}


def chart_depth_age():
    windows = rows('followup/depth_age/windows.csv')
    decisions = load('followup/depth_age/summary.json')['decisions']
    variants = {}
    for hemisphere, role in (('North', NORTH), ('South', SOUTH)):
        sel = [r for r in windows if r['region'] == hemisphere]
        d = decisions[hemisphere]
        data = [series(f'{hemisphere}: one source window', role, [num(r['noachian_fraction_10deg']) for r in sel], [num(r['depth_best_km']) for r in sel],
                       text=[f'{r["lat"]}°, {r["lon"]}°E; depth interval {r["depth_lower_km"]} to {r["depth_upper_km"]} km' for r in sel])]
        variants[hemisphere] = variant('scatter', data, {'title': 'Noachian share of the surface within 10°', 'percent': True},
                                       {'title': 'Equivalent source depth, best fit (km)', 'reversed': True},
                                       note=f'{len(sel)} windows. Rank correlation {d["primary_rho"]:+.2f}, block interval {d["primary_interval_q05_q95"][0]:+.2f} to {d["primary_interval_q05_q95"][1]:+.2f}: {d["verdict"]}.')
    return {'source': ['followup/depth_age/windows.csv', 'followup/depth_age/summary.json'],
            'controls': [control('hemisphere', 'Hemisphere', [('North', 'North'), ('South', 'South')])], 'variants': variants}


def chart_bodies():
    table = rows('followup/bodies/retention.csv')
    bands = [('magnetite_430_580', 'Magnetite, 430–580 °C'), ('pyrrhotite_175_325', 'Pyrrhotite, 175–325 °C')]
    hosts = sorted({r['host_c'] for r in table}, key=float)
    chrons = sorted({r['chron_myr'] for r in table}, key=float)
    variants = {}
    for band, _ in bands:
        for host in hosts:
            for chron in chrons:
                sel = sorted((r for r in table if r['band'] == band and r['host_c'] == host and r['chron_myr'] == chron), key=lambda r: float(r['thickness_m']))
                data = [series('Median retained fraction', 'accent', [num(r['thickness_m']) for r in sel], [num(r['poisson_median']) for r in sel],
                               lo=[num(r['poisson_q05']) for r in sel], hi=[num(r['poisson_q95']) for r in sel], band='5th to 95th percentile')]
                variants[f'{band}|{host}|{chron}'] = variant('line', data, {'title': 'Body thickness (m)', 'log': True},
                                                            {'title': 'Fraction of the magnetization retained', 'percent': True, 'range': [0, 1.02]},
                                                            refs=[{'axis': 'y', 'value': 0.5, 'label': 'half retained'}], markers=True)
    return {'source': ['followup/bodies/retention.csv'],
            'controls': [control('band', 'Carrier and blocking band', bands), control('host', 'Host-rock temperature', [(h, f'{h} °C') for h in hosts]),
                         control('chron', 'Mean time between reversals', [(c, f'{c} Myr') for c in chrons])],
            'default': {'host': '300', 'chron': '0.67'}, 'variants': variants}


def chart_mixture():
    table = rows('followup/mixture/prior_test_scenarios.csv')
    variants = {}
    for hemisphere in ('South', 'North'):
        data = []
        for corrected, name, role in (('False', 'Target without cancellation', 'accent'), ('True', 'Target already corrected for cancellation', 'accent2')):
            sel = [r for r in table if r['hemisphere'] == hemisphere and r['input_already_cancellation_corrected'] == corrected and r['physical'] == 'True']
            data.append(series(name, role, [num(r['porosity']) for r in sel], [num(r['solid_carrier_fraction_in_source']) for r in sel],
                               text=[f'{float(r["target_a_m"]):.3g} A/m target, carrier remanence {r["carrier_remanence_a_m"]} A/m, source volume fraction {r["source_volume_fraction"]}' for r in sel]))
        variants[hemisphere] = variant('scatter', data, {'title': 'Porosity needed to reach the hemisphere density', 'percent': True},
                                       {'title': 'Magnetite share of the solid (by volume)', 'log': True, 'percent': True},
                                       refs=[{'axis': 'x', 'value': 0.20, 'label': '20% porosity'}, {'axis': 'y', 'value': 0.05, 'label': '5% magnetite'}],
                                       note='Each point is one declared scenario; only physically admissible combinations are plotted.')
    return {'source': ['followup/mixture/prior_test_scenarios.csv'], 'controls': [control('hemisphere', 'Hemisphere', [('South', 'South'), ('North', 'North')])], 'variants': variants}


def chart_reversal():
    table = rows('followup/reversal/classification.csv')
    summary = load('followup/reversal/summary.json')
    variants = {}
    for intervals in ('100', '1000'):
        sel = [r for r in table if r['intervals_per_segment'] == intervals]
        cats = [f'{float(r["rate_early"]):g} → {float(r["rate_late"]):g} per Myr' for r in sel]
        data = [series('Rate truly constant', 'muted', cats, [num(r['fraction_called_change']) if r['truth'] == 'constant' else None for r in sel]),
                series('Rate truly changes', 'accent', cats, [num(r['fraction_called_change']) if r['truth'] == 'change' else None for r in sel])]
        variants[intervals] = variant('bar', data, {'title': 'Reversal rate, early → late segment'}, {'title': 'Share of synthetic draws called “rate changed”', 'percent': True, 'range': [0, 1.02]},
                                      note=f'Positive control with independently known acquisition times. With free acquisition clocks the two histories give the same maps: largest relative difference {summary["counterexample"]["max_relative_map_error"]:.1e} over {summary["counterexample"]["realizations"]} realizations.')
    return {'source': ['followup/reversal/classification.csv', 'followup/reversal/summary.json'],
            'controls': [control('intervals', 'Dated intervals per segment', [('100', '100'), ('1000', '1,000')])], 'variants': variants}


TEST_CHARTS = {'1': chart_age, '2': chart_cooling, '3': chart_amplitude, '4': chart_coherence, '5': chart_surface, '6': chart_crust}
FOLLOWUP_CHARTS = {'arabia_preflight': chart_arabia, 'boundary_walk': chart_boundary, 'depth_age': chart_depth_age,
                   'rapid_bodies': chart_bodies, 'density_remanence': chart_mixture, 'reversal_identifiability': chart_reversal}
FOLLOWUP_AXIS = {'arabia_preflight': 'record', 'boundary_walk': 'record', 'depth_age': 'record', 'rapid_bodies': 'record',
                 'density_remanence': 'record', 'reversal_identifiability': 'field'}
AXES = {**BEARS, 'field': 'History of the ancient field'}
FOLLOWUP_KIND = {'open': 'unsupported', 'conditional': 'constrains'}
VERDICTS = {**VERDICT_LABEL, 'unsupported': 'Design not supported'}


# What each study takes as input and what it computes, kept apart from the interpretation (the verdict text).
REGISTERS = {
    'test-1': ('Langlais et al. (2019) field model at 150 and 400 km; USGS SIM 3292 surface epochs; relief and crustal thickness on 2° cells.',
               'Fixed ridge regressions scored on held-out 60° longitude wedges.'),
    'test-2': ('Present-day temperature envelope of Thiriet et al. (2018); compiled Noachian elastic-thickness range.',
               'Conductive crust columns from 4.5 Ga to today, 5,000 per hemisphere; only accepted histories are kept.'),
    'test-3': ('Source-depth windows of Gong & Wieczorek (2021); RMS field within 10° at 150 km.',
               'Uniform vertical magnetization of an equivalent cylinder, for the declared layer geometries.'),
    'test-4': ('No new observation: the accepted thermal histories of Test 2.',
               'Cooling kernels integrated against periodic and randomly timed reversal sequences.'),
    'test-5': ('Ground field at Zhurong (Du et al. 2023) and at InSight (Johnson et al. 2020).',
               'Langlais et al. (2019) model continued from orbit down to the surface.'),
    'test-6': ('GMM-3 gravity, MOLA shape and the 39 km seismic anchor at InSight.',
               'Finite-amplitude gravity inversion under the declared density scenarios.'),
    'arabia_preflight': ('Surface epochs, elevation and crustal thickness; no magnetic value is used.',
                         'Covariate matching of Arabia Terra cells to southern controls.'),
    'boundary_walk': ('Field model at 150 and 400 km at stations paired across the Andrews-Hanna et al. (2008) boundary; surface epochs.',
                      'Paired contrasts in 1,000 km blocks, with two lines shifted south as controls.'),
    'depth_age': ('Equivalent source depths of Gong & Wieczorek (2021), themselves model-dependent; surface epochs.',
                  'Rank correlations with block-bootstrap intervals.'),
    'rapid_bodies': ('None: a declared physical scenario.',
                     'Conductive cooling of a slab integrated against reversal sequences.'),
    'density_remanence': ('Hemisphere bulk densities from Goossens & Sabaka (2026).',
                          'Joint mass and remanence balance over a declared grid of material scenarios.'),
    'reversal_identifiability': ('None: a synthetic prerequisite.',
                                 'Two reversal histories with free acquisition clocks, compared at 150 and 400 km.'),
}


def studies():
    out = []
    for number, question, result, kind, conclusion, _ in test_definitions(numbers()):
        short, axis = TEST_META[number]
        out.append({'id': f'test-{number}', 'group': 'test', 'number': number, 'topic': short, 'axis': axis, 'question': question,
                    'answer': conclusion, 'numbers': result, 'verdict': kind, 'detail': f'/research/tests#test-{number}',
                    'report': '/assets/reading/discriminating_tests.html', 'chart': TEST_CHARTS[number]()})
    for letter, (title, stem, kind, label, text) in zip('ABCDEF', followups()):
        out.append({'id': stem, 'group': 'followup', 'number': letter, 'topic': title, 'axis': FOLLOWUP_AXIS[stem], 'question': title,
                    'answer': text, 'numbers': '', 'verdict': FOLLOWUP_KIND[kind], 'verdictLabel': label, 'detail': f'/assets/reading/{stem}.html',
                    'report': f'/assets/reading/{stem}.html', 'chart': FOLLOWUP_CHARTS[stem]()})
    for study in out:
        study['input'], study['model'] = REGISTERS[study['id']]
        study['chart']['source'] = [FILES+path for path in study['chart']['source']]
    return out


# ---------------------------------------------------------------- timeline and contrasts

def timeline():
    events = []
    for r in rows('comparison/events.csv'):
        events.append({'label': r['event'], 'subject': r['sample'], 'set': 'Meteorite and scenario chronology', 'kind': r['kind'], 'text': r['label'],
                       'age': num(r['value_ma']), 'younger': num(r['younger_ma']), 'older': num(r['older_ma']), 'method': r['method'], 'caveat': r['caveat'],
                       'source': r['sources'].split(';')[0].strip()})
    for r in rows('interdisciplinary/chronology.csv'):
        events.append({'label': r['event'], 'subject': r['material'], 'set': 'Interdisciplinary review', 'kind': r['age_type'].replace('_', ' '), 'text': r['note'],
                       'age': num(r['age_ma']), 'younger': num(r['younger_bound_ma']), 'older': num(r['older_bound_ma']), 'method': '', 'caveat': r['limit'],
                       'source': '/assets/reading/interdisciplinary_chronology.html'})
    def key(e):
        return -max(v for v in (e['age'], e['younger'], e['older'], 0) if v is not None)
    return sorted(events, key=key)


def contrasts():
    data = load('data/results.json')
    out = [{'label': f'Dichotomy boundary, {r["altitude_km"]} km', 'ratio': r['south_north_ratio'], 'north': r['north_mean_nT'], 'south': r['south_mean_nT'], 'primary': r['altitude_km'] == 150}
           for r in data['boundary_magnetic_contrast']]
    for r in data['magnetic_contrast']:
        cut = 'equator' if not r['exclude_equatorial_degrees'] else f'equator, ±{r["exclude_equatorial_degrees"]}° excluded'
        out.append({'label': f'Split at the {cut}, {r["altitude_km"]} km', 'ratio': r['south_north_ratio'], 'north': r['north_mean_nT'], 'south': r['south_mean_nT'], 'primary': False})
    return out


# ---------------------------------------------------------------- search index

def first_paragraph(markdown_text):
    for block in re.split(r'\n\s*\n', markdown_text):
        block = block.strip()
        if block and not block.startswith(('#', '|', '!', '<', '[', '```', '- ', '* ', '>')):
            text = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', block)
            return re.sub(r'[*_`]', '', text).replace('\n', ' ')[:220]
    return ''


def search_index(study_list):
    from marswind.research import in_site_scope
    items = [{'type': 'Page', 'title': t, 'text': d, 'url': u} for t, d, u in [
        ('The question', 'Why the north and south of Mars kept different magnetic records; the map and the two explanations.', '/'),
        ('Evidence', 'The six tests and six follow-up studies with interactive charts and verdicts.', '/research/evidence'),
        ('Atlas', 'Magnetic field, topography, crust, geology, meteorites and laboratory records on one map.', '/research/data'),
        ('Timeline', 'Dated events with their uncertainties and caveats.', '/research/timeline'),
        ('Sources', 'Literature catalogue with reading depth and notes.', '/research/library'),
        ('Method', 'Inputs, protocols, checks and how verdicts are worded.', '/research/method'),
        ('All reports', 'Written reports, reading dossiers, workshops and archive.', '/research/explore')]]
    for s in study_list:
        label = f'Test {s["number"]}' if s['group'] == 'test' else f'Follow-up {s["number"]}'
        title = f'{label}: {s["question"]}' if s['group'] == 'test' else f'{label}: {s["topic"]}'
        items.append({'type': 'Study', 'title': title, 'text': s['answer'], 'more': f'{s["topic"]} {s["numbers"]}', 'url': f'/research/evidence#{s["id"]}'})
    current = set(CURRENT_NOTES)
    for stem, label in PAGES.items():
        text = (R/f'{stem}.md').read_text()
        items.append({'type': 'Report' if stem in current else 'Archive note', 'title': label, 'text': first_paragraph(text),
                      'more': ' '.join(re.findall(r'^#+ +(.+)$', text, flags=re.M)), 'url': f'/assets/reading/{stem.lower()}.html'})
    for r in load('catalog.json'):
        if r['core'] and in_site_scope(r):
            authors = unescape(', '.join(a if isinstance(a, str) else a.get('family', '') for a in (r.get('authors') or [])[:3]))
            items.append({'type': 'Source', 'title': unescape(r['title']), 'text': f'{authors} · {r.get("year") or ""} · {r.get("journal") or ""}'.strip(' ·'),
                          'url': '/research/library?search='+r['doi']})
    return items


def build():
    study_list = studies()
    bundle = {'axes': AXES, 'verdicts': VERDICTS, 'studies': study_list, 'timeline': timeline(), 'contrasts': contrasts()}
    (ROOT/'web/app-data.json').write_text(json.dumps(bundle, separators=(',', ':'), ensure_ascii=False))
    (ROOT/'web/search-index.json').write_text(json.dumps(search_index(study_list), separators=(',', ':'), ensure_ascii=False))
    print(f'Wrote {len(study_list)} studies, {len(bundle["timeline"])} dated events and the search index.')
    return bundle


if __name__ == '__main__':
    build()
