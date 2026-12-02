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

  const latLabel = value => `${Math.abs(Math.round(value))}°${value > 0 ? 'N' : value < 0 ? 'S' : ''}`;
  const mean = values => values.reduce((sum, v) => sum + v, 0) / (values.length || 1);

  function homeMap(figure) {
    const plot = $('#homeMap', figure), caption = $('#homeMapCaption', figure), buttons = $$('[data-layer]', figure);
    const slider = $('#meridian', figure), output = $('#meridianValue', figure), profile = $('#transectPlot', figure), readout = $('#transectReadout', figure),
      tools = $('#transectTools', figure), toggle = $('#transectTableToggle', figure), tableBox = $('#transectTable', figure);
    fetch('/research/files/data/atlas.json').then(response => response.json()).then(atlas => {
      const lon = atlas.boundary.map(p => ((p[0] % 360) + 360) % 360), lat = atlas.boundary.map(p => p[1]);
      const bx = [], by = [];
      lon.forEach((value, i) => { if (i && Math.abs(value - lon[i - 1]) > 180) { bx.push(null); by.push(null); } bx.push(value); by.push(lat[i]); });
      const asked = Number(new URLSearchParams(location.search).get('meridian'));
      if (slider && asked >= 1 && asked <= 359) slider.value = String(asked);
      let current = 'magnetic-150', meridian = slider ? Number(slider.value) : 191, frame = 0, spoken = 0, linked = 0;
      const meridianShape = () => ({type: 'line', x0: meridian, x1: meridian, y0: -90, y1: 90, line: {color: c.ink, width: 2}});

      function draw(name) {
        current = name;
        const layer = LAYERS[name](atlas), narrow = plot.clientWidth < 560;
        const bar = narrow ? {orientation: 'h', thickness: 8, len: 0.8, y: -0.2, yanchor: 'top'} : {thickness: 10, len: 0.8};
        const traces = [
          {type: 'heatmap', x: atlas.longitude, y: atlas.latitude, z: layer.z, customdata: layer.raw, colorscale: layer.scale, zmin: layer.min, zmax: layer.max, zsmooth: false,
            colorbar: Object.assign({outlinewidth: 0, tickfont: {size: 11, color: c.ink2}}, bar, layer.ticks),
            hovertemplate: `%{y:.0f}°, %{x:.0f}°E<br><b>%{customdata:.3~g} ${layer.unit}</b><extra></extra>`},
          {type: 'scatter', mode: 'lines', x: bx, y: by, line: {color: c.boundary, width: 2, dash: 'dash'}, hoverinfo: 'skip', name: 'Dichotomy boundary'}
        ];
        const layout = MD.layout({
          margin: narrow ? {l: 36, r: 6, t: 4, b: 64} : {l: 44, r: 8, t: 8, b: 36}, showlegend: false, dragmode: false,
          xaxis: MD.axis({range: [0, 360], dtick: narrow ? 90 : 60, tickangle: 0, ticksuffix: '°E', showgrid: false, constrain: 'domain', fixedrange: true}),
          yaxis: MD.axis({range: [-90, 90], dtick: 30, ticksuffix: '°', showgrid: false, scaleanchor: 'x', scaleratio: 1, constrain: 'domain', fixedrange: true}),
          shapes: slider ? [meridianShape()] : [],
          annotations: [
            {x: 180, y: 66, text: '<b>Northern lowlands</b>', showarrow: false, font: {size: 12.5, color: c.boundary}},
            {x: 180, y: -78, text: '<b>Southern highlands</b>', showarrow: false, font: {size: 12.5, color: c.surface}}]
        });
        plot.classList.add('is-live');
        Plotly.react(plot, traces, layout, Object.assign({}, MD.config, {scrollZoom: false, displayModeBar: false}));
        caption.textContent = layer.caption;
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.layer === name));
        if (slider) transect();
      }

      // The transect is a plain read of one stored grid column: no smoothing, no new quantity.
      function transect() {
        const column = Math.max(0, Math.min(atlas.longitude.length - 1, Math.round((meridian - atlas.longitude[0]) / (atlas.longitude[1] - atlas.longitude[0]))));
        const altitude = current === 'magnetic-400' ? '400' : '150';
        let nearest = 0;
        lon.forEach((value, i) => { if (Math.abs(value - meridian) < Math.abs(lon[nearest] - meridian)) nearest = i; });
        const edge = lat[nearest];
        const panels = [
          {title: `Modelled field at ${altitude} km (nT, log scale)`, values: atlas.magnetic_nT[altitude], unit: 'nT', axis: {type: 'log'}},
          {title: 'Elevation (km)', values: atlas.topography_km, unit: 'km', axis: {}},
          {title: 'Modelled crustal thickness (km)', values: atlas.crust_km['2900'], unit: 'km', axis: {rangemode: 'tozero'}}
        ];
        const lats = atlas.latitude, traces = [], stats = {north: [], south: []};
        // The first southern cell is repeated in the northern segment so the two lines meet.
        const south = lats.map((value, i) => i).filter(i => lats[i] < edge), north = lats.map((value, i) => i).filter(i => lats[i] >= edge);
        const join = south.length ? [south[south.length - 1], ...north] : north;
        panels.forEach((panel, p) => {
          const value = i => panel.values[i][column];
          for (const [side, rows, drawn] of [['north', north, join], ['south', south, south]]) {
            stats[side].push(mean(rows.map(value)));
            traces.push({type: 'scatter', mode: 'lines', name: side === 'north' ? 'North of the boundary' : 'South of the boundary', legendgroup: side, showlegend: p === 0,
              x: drawn.map(i => lats[i]), y: drawn.map(value), yaxis: p ? `y${p + 1}` : 'y', line: {color: c[side], width: 2},
              hovertemplate: `%{x:.0f}° latitude<br><b>%{y:.3~g} ${panel.unit}</b><extra>${panel.title.split(' (')[0]}</extra>`});
          }
        });
        const gap = 0.09, height = (1 - 2 * gap) / 3;
        const layout = MD.layout({
          height: 490, margin: {l: 48, r: 14, t: 58, b: 46}, hovermode: 'x unified', hoverlabel: {bgcolor: c.surface, bordercolor: c.line, font: {color: c.ink, size: 12}},
          legend: {orientation: 'h', y: 1.07, yanchor: 'bottom', x: 0, xanchor: 'left', font: {color: c.ink2}},
          xaxis: MD.axis({range: [90, -90], tickvals: [90, 60, 30, 0, -30, -60, -90], ticktext: ['90°N', '60°N', '30°N', '0°', '30°S', '60°S', '90°S'],
            title: {text: `Latitude along ${Math.round(meridian)}°E, north pole on the left`, font: {size: 12.5}}, fixedrange: true, anchor: 'y3'}),
          shapes: [{type: 'line', xref: 'x', yref: 'paper', x0: edge, x1: edge, y0: 0, y1: 1, line: {color: c.boundary, width: 1.5, dash: 'dot'}}],
          annotations: panels.map((panel, p) => ({xref: 'paper', yref: 'paper', x: 0, xanchor: 'left', y: 1 - p * (height + gap), yanchor: 'bottom', showarrow: false, text: panel.title, font: {size: 12.5, color: c.ink}}))
            .concat([{x: edge, xref: 'x', yref: 'paper', y: 0, yanchor: 'bottom', xanchor: 'left', xshift: 5, showarrow: false, text: `boundary, ${latLabel(edge)}`, font: {size: 11.5, color: c.ink2}}])
        });
        panels.forEach((panel, p) => {
          layout[p ? `yaxis${p + 1}` : 'yaxis'] = MD.axis(Object.assign({domain: [1 - p * (height + gap) - height, 1 - p * (height + gap)], fixedrange: true, nticks: 4, anchor: 'x'}, panel.axis));
        });
        Plotly.react(profile, traces, layout, Object.assign({}, MD.config, {displayModeBar: false}));
        output.textContent = `${Math.round(meridian)}°E`;
        clearTimeout(spoken);
        spoken = setTimeout(() => {
          if (!tableBox.hidden) {
            const table = el('table'), thead = el('thead'), head = el('tr'), body = el('tbody');
            for (const title of ['Latitude', 'Side', ...panels.map(panel => panel.title.replace(', log scale', ''))]) head.append(el('th', {scope: 'col'}, title));
            for (let i = lats.length - 1; i >= 0; i--) {
              const row = el('tr');
              row.append(el('th', {scope: 'row'}, latLabel(lats[i])), el('td', {}, lats[i] >= edge ? 'North' : 'South'), ...panels.map(panel => el('td', {}, format(panel.values[i][column]))));
              body.append(row);
            }
            thead.append(head);
            table.append(el('caption', {class: 'visually-hidden'}, `Values along ${Math.round(meridian)}°E`), thead, body);
            tableBox.replaceChildren(table);
          }
          const side = (label, key) => {
            const part = el('span');
            part.append(el('span', {class: `swatch ${key}`}), el('b', {}, `${label} of ${latLabel(edge)}: `),
              `field ${stats[key][0].toLocaleString("en", {maximumSignificantDigits: 3})}\u00a0nT, elevation ${format(Math.round(stats[key][1] * 10) / 10)}\u00a0km, crust ${format(Math.round(stats[key][2]))}\u00a0km`);
            return part;
          };
          readout.replaceChildren(el('span', {class: 'readout-lead'}, `Unweighted means along ${Math.round(meridian)}°E:`), side('North', 'north'), side('South', 'south'));
        }, 200);
      }

      function setMeridian(value) {
        meridian = Math.max(1, Math.min(359, value));
        if (slider.value !== String(Math.round(meridian))) slider.value = String(meridian);
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => { Plotly.relayout(plot, {shapes: [meridianShape()]}); transect(); });
        clearTimeout(linked);
        linked = setTimeout(() => {
          const url = new URL(location.href);
          url.searchParams.set('meridian', String(Math.round(meridian)));
          history.replaceState(null, '', url);
        }, 300);
      }

      const fallback = [...plot.childNodes];
      plot.replaceChildren();
      if (slider) { for (const node of [slider.closest('label'), profile, readout, tools]) node.hidden = false; }
      try { draw('magnetic-150'); } catch (error) {
        Plotly.purge(plot); plot.classList.remove('is-live'); plot.replaceChildren(...fallback);
        if (slider) { for (const node of [slider.closest('label'), profile, readout, tools, tableBox]) node.hidden = true; }
        return;
      }
      for (const button of buttons) { button.disabled = false; button.addEventListener('click', () => draw(button.dataset.layer)); }
      if (!slider) return;

      slider.addEventListener('input', () => setMeridian(Number(slider.value)));
      toggle.addEventListener('click', () => {
        tableBox.hidden = !tableBox.hidden;
        toggle.setAttribute('aria-expanded', String(!tableBox.hidden));
        toggle.textContent = tableBox.hidden ? 'Show the values as a table' : 'Hide the table';
        transect();
      });
      // Dragging on the map moves the meridian; vertical touch gestures still scroll the page.
      const longitudeAt = event => {
        const axis = plot._fullLayout.xaxis;
        return axis.p2d(event.clientX - plot.getBoundingClientRect().left - axis._offset);
      };
      let dragging = false;
      plot.addEventListener('pointerdown', event => { if (event.button === 0) { dragging = true; setMeridian(longitudeAt(event)); } });
      window.addEventListener('pointermove', event => { if (dragging) setMeridian(longitudeAt(event)); });
      window.addEventListener('pointerup', () => { dragging = false; });
      window.addEventListener('pointercancel', () => { dragging = false; });

      // The one animation on the site: a single sweep of the meridian the first time the map is seen.
      const target = meridian;
      if (!asked && !matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
        const seen = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          seen.disconnect();
          const start = performance.now(), duration = 1400;
          const step = now => {
            if (dragging || document.activeElement === slider) return;
            const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3);
            meridian = 1 + (target - 1) * eased;
            slider.value = String(meridian);
            Plotly.relayout(plot, {shapes: [meridianShape()]});
            transect();
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }, {threshold: 0.5});
        seen.observe(plot);
      }
    }).catch(() => { /* the static map stays in place */ });
  }

  function chapterRail(rail) {
    const links = $$('a', rail), sections = links.map(link => document.getElementById(link.getAttribute('href').slice(1))).filter(Boolean);
    if (!('IntersectionObserver' in window)) return;
    const visible = new Set();
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
      const first = sections.find(section => visible.has(section));
      if (first) for (const link of links) link.getAttribute('href') === `#${first.id}` ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
    }, {rootMargin: '-30% 0px -55% 0px'});
    sections.forEach(section => watch.observe(section));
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
    if ($('.chapter-rail')) chapterRail($('.chapter-rail'));
  });
})();
