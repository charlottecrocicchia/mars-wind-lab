/* Interactive views: the home map, the evidence explorer and the timeline.
   Everything plotted is read from /assets/app-data.json or the saved atlas grid; nothing is computed here
   beyond display transforms (sorting, unit formatting). */
(() => {
  'use strict';
  const {c} = MD;
  const ROLE = {north: c.north, south: c.south, accent: c.accent, accent2: c.accent2, muted: c.muted, ink: c.ink2};
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const alpha = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
  const format = (value, axis = {}) => {
    if (value === null || value === undefined) return '';
    if (typeof value !== 'number') return String(value);
    if (axis.percent) return (value * 100).toLocaleString('en', {maximumSignificantDigits: 3}) + '%';
    return value.toLocaleString('en', {maximumSignificantDigits: 4});
  };
  let dataPromise;
  const appData = () => dataPromise || (dataPromise = fetch('/assets/app-data.json').then(response => {
    if (!response.ok) throw new Error(response.status);
    return response.json();
  }).catch(error => { dataPromise = null; throw error; }));
  const fail = (node, message) => { node.replaceChildren(el('p', {class: 'chart-empty'}, message)); };

  // ---------------------------------------------------------------- one chart from one saved variant

  function axisLayout(spec, horizontalCategories) {
    const axis = MD.axis({title: {text: spec.title || '', standoff: 10, font: {size: 12.5, color: c.ink2}}});
    if (spec.log) { axis.type = 'log'; axis.dtick = 1; }
    if (spec.percent) axis.tickformat = spec.log ? '.2~%' : '.0%';
    axis.hoverformat = spec.percent ? '.2~%' : '.4~g';
    if (spec.range && spec.range[1] !== null) axis.range = spec.range;
    else if (spec.range) axis.rangemode = 'tozero';
    if (spec.reversed) axis.autorange = 'reversed';
    if (horizontalCategories) { axis.autorange = 'reversed'; axis.showgrid = false; axis.ticks = ''; }
    return axis;
  }

  function hover(series, variant, flipped) {
    const xTitle = (flipped ? variant.y : variant.x).title, yTitle = (flipped ? variant.x : variant.y).title;
    const categorical = ['bar', 'hbar', 'dots'].includes(variant.type);
    const lines = [`<b>${series.name}</b>`];
    if (categorical) lines.push(flipped || variant.type !== 'bar' ? '%{y}: <b>%{x}</b>' : '%{x}: <b>%{y}</b>');
    else lines.push(`${xTitle || 'x'}: %{x}`, `${yTitle || 'y'}: <b>%{y}</b>`);
    if (series.text) lines.push('%{text}');
    return lines.join('<br>') + '<extra></extra>';
  }

  function traces(variant, flipped) {
    const out = [];
    for (const series of variant.series) {
      const color = ROLE[series.role] || c.accent;
      const base = {name: series.name, text: series.text, hovertemplate: hover(series, variant, flipped)};
      if (variant.type === 'bar' || variant.type === 'hbar') {
        const horizontal = variant.type === 'hbar' || flipped;
        const values = variant.type === 'hbar' ? series.x : series.y, labels = variant.type === 'hbar' ? series.y : series.x;
        out.push(Object.assign(base, {type: 'bar', orientation: horizontal ? 'h' : 'v', x: horizontal ? values : labels, y: horizontal ? labels : values,
          marker: {color, line: {color: c.surface, width: 1}}, textposition: 'none'}));
      } else if (variant.type === 'dots') {
        const trace = Object.assign(base, {type: 'scatter', mode: 'markers', x: series.x, y: series.y,
          marker: {color, size: 13, line: {color: c.surface, width: 2}}});
        if (series.lo) trace.error_x = {type: 'data', symmetric: false, array: series.hi.map((v, i) => v - series.x[i]), arrayminus: series.lo.map((v, i) => series.x[i] - v), color, thickness: 2, width: 6};
        out.push(trace);
      } else if (variant.type === 'scatter') {
        out.push(Object.assign(base, {type: 'scatter', mode: 'markers', x: series.x, y: series.y,
          marker: {color: alpha(color, 0.72), size: 9, line: {color: c.surface, width: 1}}}));
      } else {
        if (series.band) {
          out.push({type: 'scatter', mode: 'lines', x: series.x, y: series.lo, line: {width: 0}, hoverinfo: 'skip', showlegend: false});
          out.push({type: 'scatter', mode: 'lines', x: series.x, y: series.hi, line: {width: 0}, fill: 'tonexty', fillcolor: alpha(color, 0.16),
            name: series.band, hoverinfo: 'skip', showlegend: true});
        }
        out.push(Object.assign(base, {type: 'scatter', mode: variant.markers ? 'lines+markers' : 'lines', x: series.x, y: series.y, connectgaps: false,
          line: {color, width: 2, shape: variant.step ? 'hv' : 'linear'}, marker: {color, size: 8, line: {color: c.surface, width: 2}}}));
      }
    }
    return out;
  }

  function references(variant, flipped) {
    const shapes = [], annotations = [];
    for (const ref of variant.refs || []) {
      const onX = (ref.axis === 'x') !== flipped;
      shapes.push(Object.assign({type: 'line', line: {color: c.muted, width: 1.5, dash: 'dot'}, layer: 'below'},
        onX ? {x0: ref.value, x1: ref.value, yref: 'paper', y0: 0, y1: 1} : {y0: ref.value, y1: ref.value, xref: 'paper', x0: 0, x1: 1}));
      const logAxis = ((ref.axis === 'x') ? variant.x : variant.y).log;
      const at = logAxis ? Math.log10(ref.value) : ref.value;
      annotations.push(Object.assign({text: ref.label, showarrow: false, font: {size: 11.5, color: c.ink2}, bgcolor: alpha(c.surface, 0.85)},
        onX ? {x: at, yref: 'paper', y: 1, yanchor: 'bottom', xanchor: 'center'} : {y: at, xref: 'paper', x: 1, xanchor: 'right', yanchor: 'bottom'}));
    }
    return {shapes, annotations};
  }

  function valuesTable(variant) {
    const table = el('table'), head = el('tr'), body = el('tbody');
    const categorical = ['bar', 'hbar', 'dots'].includes(variant.type);
    const labelsOnY = variant.type !== 'bar';
    if (categorical) {
      const labels = [...new Set(variant.series.flatMap(series => series[labelsOnY ? 'y' : 'x']))];
      head.append(el('th', {scope: 'col'}, (labelsOnY ? variant.y : variant.x).title || 'Case'));
      for (const series of variant.series) head.append(el('th', {scope: 'col'}, series.name));
      labels.forEach((label, i) => {
        const row = el('tr');
        row.append(el('th', {scope: 'row'}, label));
        for (const series of variant.series) {
          const index = series[labelsOnY ? 'y' : 'x'].indexOf(label), value = series[labelsOnY ? 'x' : 'y'][index];
          const axis = labelsOnY ? variant.x : variant.y;
          const range = series.lo && series.lo[index] !== series.hi[index] ? ` (${format(series.lo[index], axis)} to ${format(series.hi[index], axis)})` : '';
          row.append(el('td', {}, index < 0 || value === null ? 'not available' : format(value, axis) + range));
        }
        body.append(row);
      });
    } else {
      const banded = variant.series.some(series => series.lo);
      for (const title of ['Series', variant.x.title || 'x', variant.y.title || 'y', ...(banded ? ['Lower', 'Upper'] : [])]) head.append(el('th', {scope: 'col'}, title));
      for (const series of variant.series) series.x.forEach((x, i) => {
        if (series.y[i] === null) return;
        const row = el('tr');
        row.append(el('td', {}, series.name), el('td', {}, format(x, variant.x)), el('td', {}, format(series.y[i], variant.y)));
        if (banded) row.append(el('td', {}, series.lo ? format(series.lo[i], variant.y) : ''), el('td', {}, series.hi ? format(series.hi[i], variant.y) : ''));
        body.append(row);
      });
    }
    const thead = el('thead');
    thead.append(head);
    table.append(thead, body);
    return table;
  }

  function mountChart(card, chart, title) {
    const controls = $('.chart-controls', card), plot = $('.chart-plot', card), note = $('.chart-note', card);
    const tableBox = $('.chart-table', card), toggle = $('.table-toggle', card);
    const state = {};
    for (const control of chart.controls) {
      state[control.id] = (chart.default && chart.default[control.id]) || control.options[0].value;
      const label = el('label', {}, control.label), select = el('select');
      for (const option of control.options) select.append(el('option', {value: option.value}, option.label));
      select.value = state[control.id];
      select.addEventListener('change', () => { state[control.id] = select.value; draw(); });
      label.append(select);
      controls.append(label);
    }
    controls.hidden = !chart.controls.length;

    function draw() {
      const variant = chart.variants[chart.controls.map(control => state[control.id]).join('|')];
      const plotted = variant && variant.series.some(series => (variant.type === 'bar' || variant.type === 'line' || variant.type === 'scatter' ? series.y : series.x).some(v => v !== null));
      note.textContent = (variant && variant.note) || '';
      note.hidden = !note.textContent;
      if (!plotted) {
        Plotly.purge(plot);
        fail(plot, (variant && variant.empty) || 'No saved value for this combination.');
        tableBox.replaceChildren();
        return;
      }
      if ($('.chart-empty', plot)) plot.replaceChildren();
      const labels = variant.type === 'bar' ? variant.series[0].x : [];
      const flipped = variant.type === 'bar' && labels.some(label => String(label).length > 12);
      const horizontal = flipped || variant.type === 'hbar' || variant.type === 'dots';
      const categories = horizontal ? (variant.type === 'bar' ? labels : variant.series[0].y).length : 0;
      const groups = variant.type === 'dots' ? 1 : variant.series.length;
      const refs = references(variant, flipped);
      const layout = MD.layout({
        height: horizontal ? Math.max(220, 96 + categories * (variant.type === 'dots' ? 46 : 16 + 18 * groups)) : 380,
        margin: {l: horizontal ? 12 : 64, r: 28, t: refs.annotations.length ? 30 : 12, b: 56},
        xaxis: axisLayout(flipped ? variant.y : variant.x, false),
        yaxis: axisLayout(flipped ? variant.x : variant.y, horizontal),
        showlegend: variant.series.length > 1 || variant.series.some(series => series.band),
        barmode: 'group', bargap: 0.32, bargroupgap: 0.08, barcornerradius: 4,
        hovermode: variant.type === 'line' ? 'x unified' : 'closest',
        shapes: refs.shapes, annotations: refs.annotations
      });
      if (refs.annotations.length && layout.showlegend) { layout.legend = Object.assign({}, layout.legend, {y: 1.09}); layout.margin.t = 56; }
      if (variant.type === 'line') { layout.xaxis.showspikes = true; layout.xaxis.spikemode = 'across'; layout.xaxis.spikethickness = 1; layout.xaxis.spikecolor = c.muted; layout.xaxis.spikedash = 'solid'; }
      if (horizontal) layout.yaxis.title = {text: ''};
      Plotly.react(plot, traces(variant, flipped), layout, MD.config);
      plot.setAttribute('aria-label', `${title}. Interactive chart; the same values are available as a table below.`);
      tableBox.replaceChildren(valuesTable(variant));
    }

    toggle.addEventListener('click', () => {
      tableBox.hidden = !tableBox.hidden;
      toggle.setAttribute('aria-expanded', String(!tableBox.hidden));
      toggle.textContent = tableBox.hidden ? 'Show the values as a table' : 'Hide the table';
    });
    draw();
  }

  // ---------------------------------------------------------------- evidence explorer

  function evidence(root) {
    const studies = $$('.study', root), form = $('#studyFilters'), count = $('#studyCount'), empty = $('#studyEmpty');
    const mounted = new Set();
    const fold = text => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

    async function mount(study) {
      if (mounted.has(study.id)) return;
      mounted.add(study.id);
      const card = $('.chart-card', study);
      try {
        const data = await appData();
        const record = data.studies.find(item => item.id === study.id);
        mountChart(card, record.chart, record.question);
      } catch (error) {
        mounted.delete(study.id);
        fail($('.chart-plot', card), 'The chart data could not be loaded. Close and reopen this line to retry; the numbers and the report below are unaffected.');
      }
    }
    for (const study of studies) study.addEventListener('toggle', () => { if (study.open) mount(study); });

    function apply() {
      const values = Object.fromEntries(new FormData(form));
      const words = fold(values.q || '').split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const study of studies) {
        const match = (!values.group || study.dataset.group === values.group) && (!values.axis || study.dataset.axis === values.axis)
          && (!values.verdict || study.dataset.verdict === values.verdict) && words.every(word => study.dataset.text.includes(word));
        study.hidden = !match;
        shown += match;
      }
      count.textContent = shown === studies.length ? `All ${studies.length} studies` : `${shown} of ${studies.length} studies`;
      empty.hidden = shown > 0;
    }
    form.addEventListener('input', apply);
    form.addEventListener('reset', () => setTimeout(apply));
    form.addEventListener('submit', event => event.preventDefault());

    const params = new URLSearchParams(location.search);
    for (const name of ['group', 'axis', 'verdict', 'q']) if (params.get(name) && form.elements[name]) form.elements[name].value = params.get(name);
    apply();
    const openFromHash = () => {
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (!target || !target.classList.contains('study')) return;
      if (target.hidden) { form.reset(); apply(); }
      target.open = true;
      target.scrollIntoView({block: 'start'});
    };
    addEventListener('hashchange', openFromHash);
    openFromHash();
  }

  // ---------------------------------------------------------------- timeline

  function timeline(root) {
    const plot = $('#timelinePlot'), form = $('#timelineFilters'), list = $$('#timelineTable tbody tr');
    appData().then(data => {
      const events = data.timeline.filter(event => event.age !== null || event.younger !== null || event.older !== null);
      const sets = [...new Set(events.map(event => event.set))];
      const colors = Object.fromEntries(sets.map((set, i) => [set, [c.accent, c.accent2][i % 2]]));

      function draw() {
        const values = Object.fromEntries(new FormData(form));
        const span = values.span === 'early' ? [4.62, 3.55] : [4.75, -0.12];
        const rows = events.filter(event => (!values.set || event.set === values.set)
          && Math.max(event.age ?? 0, event.older ?? 0, event.younger ?? 0) / 1000 >= span[1]);
        const label = event => `${event.label} · ${event.subject}`.replace(/(.{58})..+/, '$1…');
        const traces = sets.filter(set => rows.some(event => event.set === set)).map(set => {
          const mine = rows.filter(event => event.set === set);
          const centre = mine.map(event => (event.age ?? (event.older !== null && event.younger !== null ? (event.older + event.younger) / 2 : event.younger ?? event.older)) / 1000);
          return {
            type: 'scatter', mode: 'markers', name: set, x: centre, y: mine.map(event => rows.indexOf(event)),
            marker: {color: colors[set], size: mine.map(event => event.age === null && event.older !== null && event.younger !== null ? 1 : 11),
              symbol: mine.map(event => event.age === null && event.older === null ? 'triangle-left' : 'circle'), line: {color: c.surface, width: 2}},
            error_x: {type: 'data', symmetric: false, color: colors[set], thickness: 3, width: 5,
              array: mine.map((event, i) => event.older !== null ? event.older / 1000 - centre[i] : 0),
              arrayminus: mine.map((event, i) => event.younger !== null && (event.age !== null || event.older !== null) ? centre[i] - event.younger / 1000 : 0)},
            customdata: mine.map(event => [event.label, event.subject, event.text, event.kind, event.caveat]),
            hovertemplate: '<b>%{customdata[0]}</b><br>%{customdata[1]}<br>%{customdata[2]}<br><i>%{customdata[3]}</i><extra></extra>'
          };
        });
        const refs = [[4.1, 'dynamo end, 4.1 Ga case'], [3.7, '3.7 Ga case']];
        const layout = MD.layout({
          height: 150 + rows.length * 30, margin: {l: 12, r: 24, t: 30, b: 96}, hovermode: 'closest', legend: {orientation: 'h', y: -0.16, yanchor: 'top', x: 0},
          xaxis: MD.axis({title: {text: 'Age (billion years before present)', font: {size: 12.5}}, range: span, side: 'bottom', dtick: values.span === 'early' ? 0.1 : 0.5}),
          yaxis: MD.axis({tickmode: 'array', tickvals: rows.map((_, i) => i), ticktext: rows.map(label), autorange: 'reversed', showgrid: true, ticks: '', range: [-0.7, rows.length - 0.3]}),
          shapes: refs.map(([value]) => ({type: 'line', x0: value, x1: value, yref: 'paper', y0: 0, y1: 1, line: {color: c.muted, width: 1.5, dash: 'dot'}, layer: 'below'})),
          annotations: refs.map(([value, text]) => ({x: value, yref: 'paper', y: 1, yanchor: 'bottom', xanchor: value > 4 ? 'right' : 'left', text, showarrow: false, font: {size: 11.5, color: c.ink2}}))
        });
        if ($('.chart-empty', plot)) plot.replaceChildren();
        Plotly.react(plot, traces, layout, MD.config);
        for (const row of list) row.hidden = Boolean(values.set) && row.dataset.set !== values.set;
      }
      form.addEventListener('input', draw);
      form.addEventListener('submit', event => event.preventDefault());
      draw();
    }).catch(() => fail(plot, 'The timeline data could not be loaded. The table below lists every event.'));
  }

  // ---------------------------------------------------------------- home: map and contrast

  const SLATE = [[0, '#f4f7fa'], [0.25, '#cfdde9'], [0.5, '#8fb0cc'], [0.75, '#4a7fab'], [1, '#16324a']];
  const LAYERS = {
    'magnetic-150': atlas => ({z: atlas.magnetic_nT['150'].map(row => row.map(v => Math.log10(Math.max(v, 0.01)))), raw: atlas.magnetic_nT['150'], unit: 'nT', scale: MD.rampScale, min: 0.5, max: 2.8,
      ticks: {tickvals: [1, 2], ticktext: ['10 nT', '100 nT']}, caption: 'Modelled crustal field magnitude at 150 km altitude (Langlais et al. 2019, degree 134). Log colour scale.'}),
    'magnetic-400': atlas => ({z: atlas.magnetic_nT['400'].map(row => row.map(v => Math.log10(Math.max(v, 0.01)))), raw: atlas.magnetic_nT['400'], unit: 'nT', scale: MD.rampScale, min: 0.5, max: 2.8,
      ticks: {tickvals: [1, 2], ticktext: ['10 nT', '100 nT']}, caption: 'Same model at 400 km altitude, same colour scale: small sources fade, the hemispheric contrast stays.'}),
    topography: atlas => ({z: atlas.topography_km, raw: atlas.topography_km, unit: 'km', scale: SLATE, min: -8, max: 12,
      ticks: {ticksuffix: ' km'}, caption: 'MOLA elevation relative to the areoid. The dashed boundary follows the edge of the southern highlands.'}),
    crust: atlas => ({z: atlas.crust_km['2900'], raw: atlas.crust_km['2900'], unit: 'km', scale: SLATE, min: 0, max: 110,
      ticks: {ticksuffix: ' km'}, caption: 'Crustal thickness model with equal density (2,900 kg/m³) on both sides (Wieczorek et al. 2022 family). Test 6 shows how much this contrast depends on density.'})
  };

  function homeMap(figure) {
    const plot = $('#homeMap', figure), caption = $('#homeMapCaption', figure), buttons = $$('[data-layer]', figure);
    fetch('/research/files/data/atlas.json').then(response => response.json()).then(atlas => {
      const lon = atlas.boundary.map(p => ((p[0] % 360) + 360) % 360), lat = atlas.boundary.map(p => p[1]);
      const bx = [], by = [];
      lon.forEach((value, i) => { if (i && Math.abs(value - lon[i - 1]) > 180) { bx.push(null); by.push(null); } bx.push(value); by.push(lat[i]); });
      function draw(name) {
        const layer = LAYERS[name](atlas);
        const traces = [
          {type: 'heatmap', x: atlas.longitude, y: atlas.latitude, z: layer.z, customdata: layer.raw, colorscale: layer.scale, zmin: layer.min, zmax: layer.max, zsmooth: false,
            colorbar: Object.assign({thickness: 10, len: 0.8, outlinewidth: 0, tickfont: {size: 11, color: c.ink2}}, layer.ticks),
            hovertemplate: `%{y:.0f}°, %{x:.0f}°E<br><b>%{customdata:.3~g} ${layer.unit}</b><extra></extra>`},
          {type: 'scatter', mode: 'lines', x: bx, y: by, line: {color: c.boundary, width: 2, dash: 'dash'}, hoverinfo: 'skip', name: 'Dichotomy boundary'}
        ];
        const layout = MD.layout({
          margin: {l: 44, r: 8, t: 8, b: 36}, showlegend: false, dragmode: 'pan',
          xaxis: MD.axis({range: [0, 360], dtick: 60, ticksuffix: '°E', showgrid: false, constrain: 'domain'}),
          yaxis: MD.axis({range: [-90, 90], dtick: 30, ticksuffix: '°', showgrid: false, scaleanchor: 'x', scaleratio: 1, constrain: 'domain'}),
          annotations: [
            {x: 180, y: 66, text: '<b>NORTHERN LOWLANDS</b>', showarrow: false, font: {size: 12, color: c.boundary}},
            {x: 180, y: -78, text: '<b>SOUTHERN HIGHLANDS</b>', showarrow: false, font: {size: 12, color: c.surface}}]
        });
        plot.classList.add('is-live');
        Plotly.react(plot, traces, layout, Object.assign({}, MD.config, {scrollZoom: false}));
        caption.textContent = layer.caption;
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.layer === name));
      }
      const fallback = [...plot.childNodes];
      plot.replaceChildren();
      try { draw('magnetic-150'); } catch (error) { Plotly.purge(plot); plot.classList.remove('is-live'); plot.replaceChildren(...fallback); return; }
      for (const button of buttons) { button.disabled = false; button.addEventListener('click', () => draw(button.dataset.layer)); }
    }).catch(() => { /* the static map stays in place */ });
  }

  function contrastChart(plot) {
    appData().then(data => {
      const rows = data.contrasts;
      const labels = rows.map(row => row.label);
      const trace = (name, key, color) => ({type: 'scatter', mode: 'markers', name, x: rows.map(row => row[key]), y: labels,
        marker: {color, size: 13, line: {color: c.surface, width: 2}}, customdata: rows.map(row => row.ratio),
        hovertemplate: `<b>${name}</b><br>%{y}<br>mean field <b>%{x:.3~g} nT</b><br>south / north ratio %{customdata:.2f}<extra></extra>`});
      const layout = MD.layout({
        height: 120 + rows.length * 42, margin: {l: 12, r: 70, t: 8, b: 52}, hovermode: 'closest',
        xaxis: MD.axis({title: {text: 'Mean modelled field (nT, log scale)', font: {size: 12.5}}, type: 'log'}),
        yaxis: MD.axis({autorange: 'reversed', showgrid: false, ticks: ''}),
        shapes: rows.map((row, i) => ({type: 'line', x0: row.north, x1: row.south, y0: i, y1: i, line: {color: c.line, width: 3}, layer: 'below'})),
        annotations: rows.map((row, i) => ({x: Math.log10(row.south), y: i, xanchor: 'left', xshift: 12, showarrow: false, text: `<b>${row.ratio.toFixed(1)}×</b>`, font: {size: 12.5, color: c.ink}}))
      });
      plot.replaceChildren();
      Plotly.newPlot(plot, [trace('North', 'north', c.north), trace('South', 'south', c.south)], layout, MD.config);
    }).catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', () => {
    if ($('#studies')) evidence($('#studies'));
    if ($('#timelinePlot')) timeline(document);
    if ($('#homeMap')) homeMap($('#homeMap').closest('figure'));
    if ($('#contrastPlot')) contrastChart($('#contrastPlot'));
  });
})();
