"""Entry point that regenerates the site from the committed result snapshot.

Draws the home-page map, then renders the pages from the saved test outputs.
Nothing is recomputed here.
"""
import sys
from pathlib import Path
from site_layout import page  # noqa: F401  (shared shell, imported by render_physics)

ROOT = Path(__file__).resolve().parents[2]


def render():
    sys.path.insert(0, str(ROOT/'scripts/site'))
    from render_hero_map import render as render_map
    from render_site import render as render_report
    render_map()
    render_report()


if __name__ == '__main__':
    render()
