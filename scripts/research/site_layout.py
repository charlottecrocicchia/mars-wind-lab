"""Shared navigation and page shell used by every generated or preserved page."""
from html import escape
from pathlib import Path
import re

REPOSITORY = 'https://github.com/charlottecrocicchia/martian-dichotomy'
STYLESHEET = '/assets/site.css?v=20261202'
DESTINATIONS = [('/', 'Overview'), ('/research/tests', 'The six tests'), ('/research/data', 'Atlas'),
                ('/research/explore', 'Reports'), ('/research/library', 'Sources'), ('/research/method', 'Method')]


def navigation(active=''):
    if active and active not in dict(DESTINATIONS): active = '/research/explore'
    links = ''.join('<a href="'+url+'"'+(' aria-current="page"' if url == active else '')+'>'+escape(label)+'</a>' for url, label in DESTINATIONS)
    return '<nav aria-label="Main navigation" lang="en">'+links+'</nav>'


def header(active=''):
    return ('<header class="workspace-header"><a class="wordmark" href="/"><i aria-hidden="true"></i>'
            '<span>Martian Dichotomy<small>Why the north and south of Mars kept different magnetic records</small></span></a>'
            + navigation(active)+'</header>')


def context(parent, label, description):
    return '<div class="route-context" lang="en"><a href="'+parent+'">← '+escape(label)+'</a><span>'+escape(description)+'</span></div>'


ACTIVE = {'home.html': '/', 'tests.html': '/research/tests', 'data.html': '/research/data',
          'library.html': '/research/library', 'method.html': '/research/method'}
OLD_REPOSITORIES = ('https://github.com/charlottecrocicchia-netizen/mars-wind-lab', 'https://github.com/charlottecrocicchia/mars-wind-lab')


def apply_shell(root):
    """Give every web page the same header, stylesheet and repository links. Idempotent."""
    pages = sorted(Path(root, 'web').rglob('*.html'))
    for path in pages:
        html = path.read_text()
        active = ACTIVE.get(path.name, '/research/explore') if path.parent.name == 'web' else '/research/explore'
        html = re.sub(r'<header class="workspace-header">.*?</header>', lambda m: header(active), html, count=1, flags=re.S)
        html = re.sub(r'<link rel="stylesheet" href="/assets/site\.css[^"]*">', '', html)
        html = html.replace('</head>', f'<link rel="stylesheet" href="{STYLESHEET}"></head>', 1)
        for old in OLD_REPOSITORIES: html = html.replace(old, REPOSITORY)
        html = re.sub(r'<title>(.*?) [·—] (?:Martian dichotomy|Mars Dichotomy|Mars regional study)</title>', r'<title>\1 · Martian Dichotomy</title>', html)
        path.write_text(html)
    return len(pages)


if __name__ == '__main__':
    print('Applied the shared shell to', apply_shell(Path(__file__).resolve().parents[2]), 'pages.')
