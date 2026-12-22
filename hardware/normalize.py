"""Complete optional UI defaults omitted by 4.1.128 on the pilot PCB only."""
from pathlib import Path
import json
file = Path(__file__).parent / 'Retest-TP-Pilot/pcb/PCB1.epcb2'
lines = file.read_text().splitlines(keepends=True)
for i,line in enumerate(lines):
    left,right = line.split('||',1)
    header = json.loads(left)
    if header['type'] == 'PREFERENCE':
        key, value = 'preferenceConfig', ''
    elif header['type'] == 'PRIMITIVE' and json.loads(header['id']) in [
        ['PRIMITIVE', name, 0] for name in ('DRC','PROHIBITEDREGION','PARTITION')
    ]:
        key, value = 'display', True
    else:
        continue
    if key not in json.loads(right.strip().removesuffix('|')):
        lines[i] = left+'||{'+json.dumps(key)+':'+json.dumps(value)+','+right[1:]
if ''.join(lines)!=file.read_text():
    file.write_text(''.join(lines))
