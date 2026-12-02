/* Shared by every page: the plot theme and the site-wide search. Loaded first. */
(() => {
  'use strict';

  // One definition of the chart colours. scripts/site/render_hero_map.py reads `ramp` from this file.
  const ramp = ["#f7f2ec", "#efd3bd", "#de9a72", "#bd5a35", "#7e2a17", "#3a130b"];
  const c = {
    surface: '#ffffff', ink: '#16263a', ink2: '#33445a', muted: '#5b6672', grid: '#e4e9ed', line: '#b4bec8',
    south: '#b5532f', north: '#2a78b5', accent: '#8a63d2', accent2: '#3c9a5f', boundary: '#16263a'
  };
  const font = {family: 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif', color: c.ink2, size: 12};
  const axis = extra => Object.assign({gridcolor: c.grid, linecolor: c.line, zeroline: false, automargin: true,
    ticks: 'outside', ticklen: 4, tickcolor: c.line, title: {standoff: 10}}, extra);
  window.MD = {
    c, ramp, font, axis,
    rampScale: ramp.map((color, i) => [i / (ramp.length - 1), color]),
    layout: extra => Object.assign({paper_bgcolor: c.surface, plot_bgcolor: c.surface, font,
      margin: {l: 60, r: 20, t: 16, b: 52}, hoverlabel: {bgcolor: c.ink, bordercolor: c.ink, font: {color: '#fff', size: 12}},
      legend: {orientation: 'h', y: 1.02, yanchor: 'bottom', x: 0, font: {color: c.ink2}}, xaxis: axis(), yaxis: axis()}, extra),
    config: {displaylogo: false, responsive: true, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d']}
  };

  // ---------------------------------------------------------------- search
  const KINDS = ['Page', 'Study', 'Report', 'Archive note', 'Source'];
  let dialog, input, list, status, index, active = -1;
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const fold = text => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function build() {
    dialog = el('dialog', {class: 'site-search', 'aria-label': 'Search the site'});
    const form = el('form', {method: 'dialog', role: 'search'});
    input = el('input', {type: 'search', placeholder: 'Search studies, reports, notes and sources', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false'});
    const close = el('button', {type: 'submit', class: 'search-close', 'aria-label': 'Close search'}, 'Esc');
    form.append(input, close);
    status = el('p', {class: 'search-status', role: 'status'});
    list = el('ul', {class: 'search-results'});
    dialog.append(form, status, list);
    document.body.append(dialog);
    input.addEventListener('input', render);
    input.addEventListener('keydown', event => {
      const links = [...list.querySelectorAll('a')];
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!links.length) return;
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links.forEach((link, i) => link.classList.toggle('is-active', i === active));
        links[active].scrollIntoView({block: 'nearest'});
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const link = links[Math.max(active, 0)];
        if (link) location.href = link.href;
      }
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  }

  function render() {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    list.replaceChildren();
    active = -1;
    if (!index) { status.textContent = 'Loading the index…'; return; }
    if (!words.length) {
      status.textContent = `${index.length} entries: every page, the 12 studies, the written notes and the core sources. Type a word, an author or a DOI.`;
      return;
    }
    const hits = [];
    for (const entry of index) {
      const title = fold(entry.title), text = entry.haystack;
      if (!words.every(word => text.includes(word))) continue;
      const score = words.reduce((sum, word) => sum + (title.includes(word) ? 3 : 0) + (title.startsWith(word) ? 2 : 0), 0) - KINDS.indexOf(entry.type) * 0.5;
      hits.push([score, entry]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    status.textContent = hits.length ? `${hits.length} result${hits.length > 1 ? 's' : ''}` : 'Nothing matches. Try a shorter word, an author name or a DOI.';
    for (const [, entry] of hits.slice(0, 40)) {
      const link = el('a', {href: entry.url});
      link.append(el('span', {class: 'search-kind'}, entry.type), el('b', {}, entry.title), el('small', {}, entry.text));
      const item = el('li');
      item.append(link);
      list.append(item);
    }
  }

  async function open() {
    if (!dialog) build();
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    render();
    if (!index) {
      try {
        const data = await (await fetch('/assets/search-index.json')).json();
        index = data.map(entry => Object.assign(entry, {haystack: fold(`${entry.title} ${entry.text} ${entry.more || ''} ${entry.type}`)}));
      } catch (error) {
        status.textContent = 'The search index could not be loaded. Start the local server and reload the page.';
        return;
      }
      render();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('searchOpen');
    if (button) button.addEventListener('click', open);
  });
  document.addEventListener('keydown', event => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
    if ((event.key === '/' && !typing) || (event.key === 'k' && (event.metaKey || event.ctrlKey))) { event.preventDefault(); open(); }
  });
})();
