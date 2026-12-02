"""Shared navigation and page shell used by every generated or preserved page."""
from html import escape
from pathlib import Path
import re

REPOSITORY = 'https://github.com/charlottecrocicchia/martian-dichotomy'
VERSION = '20261204'
BASE_STYLES = ('research.css', 'workspace.css')
STYLESHEET = f'/assets/site.css?v={VERSION}'
SITE_SCRIPT = f'<script defer src="/assets/site.js?v={VERSION}"></script>'
DESTINATIONS = [('/', 'The question'), ('/research/evidence', 'Evidence'), ('/research/data', 'Atlas'),
                ('/research/timeline', 'Timeline'), ('/research/library', 'Sources')]
SECONDARY = [('/research/method', 'Method'), ('/research/explore', 'Reports and archive'), (REPOSITORY, 'Code and provenance ↗')]
FOOTER_NOTE = 'A personal research project by Charlotte Crocicchia. Public data, original calculations, stated limits.'


def navigation(active=''):
    links = ''.join('<a href="'+url+'"'+(' aria-current="page"' if url == active else '')+'>'+escape(label)+'</a>' for url, label in DESTINATIONS)
    return '<nav aria-label="Main navigation" lang="en">'+links+'</nav>'


def header(active=''):
    return ('<header class="workspace-header"><a class="wordmark" href="/"><i aria-hidden="true"></i>'
            '<span>Martian Dichotomy<small>Why the north and south of Mars kept different magnetic records</small></span></a>'
            + navigation(active)
            + '<button type="button" class="search-open" id="searchOpen" aria-haspopup="dialog">Search<kbd>/</kbd></button></header>')


def footer_navigation():
    return '<nav class="footer-nav" aria-label="More">'+''.join(f'<a href="{url}">{escape(label)}</a>' for url, label in SECONDARY)+'</nav>'


def head(title, styles=(), scripts=''):
    """Document head shared by every generated page: one title form, one stylesheet order."""
    links = ''.join(f'<link rel="stylesheet" href="/assets/{name}?v={VERSION}">' for name in (*BASE_STYLES, *styles))
    return (f'<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<meta name="theme-color" content="#f1f4f6"><link rel="preload" href="/assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>'
            f'<title>{title} · Martian Dichotomy</title>{links}<link rel="stylesheet" href="{STYLESHEET}">{SITE_SCRIPT}{scripts}</head>')


def page(title, active, body, scripts='', styles=(), body_class='workspace', main_class='overview', note=FOOTER_NOTE):
    return (f'<!doctype html>\n<html lang="en">{head(title, styles, scripts)}<body class="{body_class}">'
            f'<a class="skip" href="#content">Skip to content</a>{header(active)}'
            f'<main id="content" class="{main_class}">{body}</main>'
            f'<footer><span>{note}</span>{footer_navigation()}</footer></body></html>')


def context(parent, label, description):
    return '<div class="route-context" lang="en"><a href="'+parent+'">← '+escape(label)+'</a><span>'+escape(description)+'</span></div>'


ACTIVE = {'data.html': '/research/data', 'library.html': '/research/library'}


def apply_shell(root):
    """Give the hand-kept pages the shared header, stylesheet, script and footer links. Idempotent."""
    changed = 0
    for path in sorted(Path(root, 'web').rglob('*.html')):
        html = original = path.read_text()
        def shared_header(match):
            current = re.search(r'<a href="([^"]+)" aria-current="page"', match[0])
            kept = current[1] if current and current[1] in dict(DESTINATIONS) else ''
            return header(ACTIVE.get(path.name, kept))
        html = re.sub(r'<header class="workspace-header">.*?</header>', shared_header, html, count=1, flags=re.S)
        html = re.sub(r'<link rel="stylesheet" href="/assets/site\.css[^"]*">|<script defer src="/assets/site\.js[^"]*"></script>', '', html)
        html = html.replace('</head>', f'<link rel="stylesheet" href="{STYLESHEET}"></head>', 1)
        html = html.replace('<head>', '<head>'+SITE_SCRIPT, 1)  # first, so page scripts can read the plot theme
        html = re.sub(r'<nav class="footer-nav".*?</nav>', '', html, flags=re.S)
        html = html.replace('</footer>', footer_navigation()+'</footer>', 1)
        if html != original:
            path.write_text(html)
            changed += 1
    return changed


if __name__ == '__main__':
    print('Applied the shared shell to', apply_shell(Path(__file__).resolve().parents[2]), 'pages.')
