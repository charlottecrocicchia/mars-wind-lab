"""Draw the overview map of the magnetic dichotomy from the saved display grid.

Input: research/data/atlas.json (Langlais et al. 2019 field at 150 km, CC BY 4.0;
Andrews-Hanna et al. 2008 boundary distributed with Wieczorek et al. 2022, CC BY 4.0).
Output: web/images/magnetic-dichotomy.svg, a project-generated display figure.
No new calculation: the plotted values are the stored 2-degree cell-centre field magnitudes.
"""
import json
import re
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, LogNorm
import numpy as np

ROOT = Path(__file__).resolve().parents[2]


def render():
    # The colour ramp is defined once, in web/site.js, and shared with the interactive maps.
    ramp = json.loads(re.search(r'const ramp = (\[.*?\]);', (ROOT/'web/site.js').read_text())[1])
    atlas = json.loads((ROOT/'research/data/atlas.json').read_text())
    lat = np.array(atlas['latitude']); lon = np.array(atlas['longitude'])
    field = np.array(atlas['magnetic_nT']['150'], float)
    boundary = np.array(atlas['boundary'])

    # Native 0-360 deg E frame: the strongest southern anomalies (Terra Cimmeria and Sirenum) sit mid-map.
    b_lon = boundary[:, 0] % 360; b_lat = boundary[:, 1]
    breaks = np.where(np.abs(np.diff(b_lon)) > 180)[0] + 1

    cmap = LinearSegmentedColormap.from_list('field', ramp)
    plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 9, 'text.color': '#3b342f', 'axes.labelcolor': '#5d544d', 'xtick.color': '#5d544d', 'ytick.color': '#5d544d'})
    fig, ax = plt.subplots(figsize=(10, 5.2), dpi=100)
    mesh = ax.pcolormesh(lon, lat, field, cmap=cmap, norm=LogNorm(3, 600), shading='nearest', rasterized=True)
    for seg_lon, seg_lat in zip(np.split(b_lon, breaks), np.split(b_lat, breaks)):
        ax.plot(seg_lon, seg_lat, color='#1d2b3a', lw=1.6, ls=(0, (5, 3)))
    ax.text(180, 60, 'NORTHERN LOWLANDS', ha='center', fontsize=11, weight='bold', color='#1d2b3a')
    ax.text(180, -80, 'SOUTHERN HIGHLANDS', ha='center', fontsize=11, weight='bold', color='#f7f2ec')
    ax.set_xlim(0, 360); ax.set_ylim(-90, 90); ax.set_aspect('equal')
    ax.set_xticks(range(0, 361, 60)); ax.set_xticklabels([f'{v}°E' for v in range(0, 361, 60)])
    ax.set_yticks(range(-90, 91, 30)); ax.set_yticklabels([f'{v}°' for v in range(-90, 91, 30)])
    for s in ax.spines.values(): s.set_color('#d8cfc6')
    cb = fig.colorbar(mesh, ax=ax, orientation='vertical', fraction=0.025, pad=0.015)
    cb.set_label('|B| at 150 km altitude (nT, log scale)'); cb.outline.set_edgecolor('#d8cfc6')
    fig.tight_layout()
    out = ROOT/'web/images/magnetic-dichotomy.svg'
    fig.savefig(out, bbox_inches='tight', transparent=True, metadata={'Date': None})
    print('wrote', out.relative_to(ROOT))


if __name__ == '__main__':
    render()
