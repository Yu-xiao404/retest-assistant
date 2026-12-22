"""Read only the reviewed Retest-AB-R1 snapshot. No editor or model needed."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'hardware/r1'
PROJECT = 'Retest-AB-R1'
# files.json binds the source documents but does not cover the CLI exports.
# Pin those separately to the v0.4 tree, including the manifest itself.
LOCK = {
    'checks/files.json': '35d4c8d04d95bb12477a5e5d087562b1a096fbddb67995986495ea8d9d05bd37',
    'checks/pcb-net.json': '2df97c883adeb047c2175fd29b5abc0a3dc66743759ee29397c62df0f2e6a3d2',
    'checks/sch-net.json': '0144bc49eb3dc29c3aa5d7bf38d7b30f7186310cd9a1c83f92052f86c3f1237a',
    'checks/placement.json': 'c6c840aa5183689a0d230414d568c67bb8b8c77b55189c317e7263da6cd5bc61',
}


class Unknown(ValueError):
    pass


def require(condition, reason):
    if not condition:
        raise Unknown(reason)


def pins(export):
    result = {}
    for uid, part in export['components'].items():
        props = part['props']
        ref = props['Designator']
        for number, pin in part['pinInfoMap'].items():
            key = f'{ref}.{number}'
            require(key not in result and number == pin['number'], '引脚重复或编号冲突')
            result[key] = dict(uid=uid, ref=ref, kind=props['Value'],
                               footprint=props['Footprint'], net=pin['net'])
    return result


def build(root):
    manifest = 'checks/files.json'
    raw = {name: (root / name).read_bytes() for name in LOCK}
    require(hashlib.sha256(raw[manifest]).hexdigest() == LOCK[manifest], '工程清单与 R1 不符')
    expected = dict(LOCK)
    for name, digest in json.loads(raw[manifest]).items():
        if name.startswith(PROJECT + '/'):
            raw[name] = (root / name).read_bytes()
            expected[name] = digest
    hashes = {k: hashlib.sha256(v).hexdigest() for k, v in raw.items()}
    name = json.loads(raw[f'{PROJECT}/{PROJECT}.eprj3'])['name']
    require(name == PROJECT, '工程名称或板版不符')
    pcb, sch = [json.loads(raw[f'checks/{side}-net.json']) for side in ('pcb', 'sch')]
    table = pins(pcb)
    require(pcb['projectId'] == sch['projectId'] and table == pins(sch),
            '原理图与 PCB 元件或引脚网络不一致')
    placement = {}
    for label, x, y, net in json.loads(raw['checks/placement.json']):
        require(label not in placement, '位置表重复')
        placement[label] = (x, y, net)
    require(len(table) == len(placement) == 16, '引脚或位置缺失')
    for key, pin in table.items():
        label = pin['ref'] if pin['kind'] == 'PROBE' else key
        require(label in placement and placement[label][2] == pin['net'], '位置表与网表不一致')
        pin['xy'] = placement[label][:2]

    channels = {}
    for channel in 'AB':
        nets = {channel + '_' + suffix: [] for suffix in ('IN', 'MID', 'OUT')}
        for key, pin in table.items():
            if pin['net'] in nets:
                nets[pin['net']].append(key)

        def unique(suffix, kind):
            candidates = [k for k in nets[channel + '_' + suffix] if table[k]['kind'] == kind]
            require(len(candidates) == 1, '测点或端子缺失或不唯一')
            return candidates[0]

        probes = [unique(s, 'PROBE') for s in ('IN', 'OUT')]
        socket = [unique(s, 'SAMPLE') for s in ('MID', 'OUT')]
        require(table[socket[0]]['uid'] == table[socket[1]]['uid'], '样件端子不一致')
        channels[channel] = dict(nets=nets, probes=probes, socket=socket)
    require(hashes == expected, '工程或导出摘要与 v0.4 的 R1 不符')
    return dict(project=name, revision=name.rsplit('-', 1)[1], projectId=pcb['projectId'],
                source='hardware/r1', commit='62a3e33ed7b09de475f5234f64351951b8582c7a',
                sha256=hashes, channels=channels, pins=table)


def read_board(root=ROOT):
    try:
        return build(root)
    except Unknown as error:
        return {'error': str(error)}
    except (OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError):
        return {'error': '工程依据缺失或格式不可读'}


if __name__ == '__main__':
    board = read_board()
    print(json.dumps(board, ensure_ascii=False, indent=2))
    raise SystemExit(int('error' in board))
