import json,pathlib
rows=json.loads(pathlib.Path('crosscheck-results.json').read_text(encoding='utf-8'))
assert len(rows)==14
assert sum(bool(x['direction_equal']) for x in rows)==13
assert all(x['lookup_equal'] for x in rows)
assert all(x['D']['release'] is False and x['workbench']['release'] is False for x in rows)
assert [(x['D']['action'],x['workbench']['action']) for x in rows if not x['direction_equal']]==[('ask','rejected')]
print('D2/Web: 13/13 mappable actions agree, 14/14 lookup eligibility agree, duplicate identity ask vs reject; release 0')
