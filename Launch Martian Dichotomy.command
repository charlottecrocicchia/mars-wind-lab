#!/bin/zsh
set -e
cd "${0:A:h}"
if ! .venv/bin/python -c 'import uvicorn, marswind' 2>/dev/null; then
  print 'First start: preparing the local Python environment. This takes a few minutes.'
  [[ -x .venv/bin/python ]] || python3 -m venv .venv
  .venv/bin/python -m pip install --quiet -e .
fi
print 'Martian Dichotomy : http://127.0.0.1:8765'
print 'Keep this window open while you use the site. Press Ctrl+C to stop.'
(sleep 3; open http://127.0.0.1:8765) &
exec .venv/bin/python -m uvicorn marswind.server:app --app-dir src --host 127.0.0.1 --port 8765
