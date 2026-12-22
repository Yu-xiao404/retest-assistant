"""Host-only, within-participant counterbalancing. No answer key in the display file."""
import csv
import itertools
import random
import sys
import re
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parent
TOOLS=('纸卡','助手')
KINDS=('路径','样件','不足')
STRATA=list(itertools.product('AB',KINDS))
SLOTS=list(itertools.product((1,2),'AB',KINDS,('甲','乙')))
COLUMNS=['轮次','原通道','类别','版本','题号','交班原文及可见证据','评分依据']

def schedule(number,seed):
    if number<1: raise ValueError('编号从 1 开始')
    # Pair consecutive participants. Swap tools on the same item and position.
    pair,arm=divmod(number-1,2)
    rng=random.Random(f'{seed}/{pair}')
    result=[]
    for rnd in (1,2):
        lists=[STRATA.copy(),STRATA.copy()]
        for seq in lists:rng.shuffle(seq)
        versions={s:rng.randrange(2) for s in STRATA}
        for pos in range(12):
            side=(pos+rnd-1)%2
            c,k=lists[side][pos//2]
            v=('甲','乙')[versions[c,k]^side]
            result.append(((rnd,c,k,v),TOOLS[side^arm]))
    check(result)
    return result

def check(rows):
    if Counter(slot for slot,_ in rows)!=Counter(SLOTS):raise ValueError('题目重复或缺失')
    for rnd,tool in itertools.product((1,2),TOOLS):
        group=[(c,k) for (r,c,k,v),t in rows if r==rnd and t==tool]
        if Counter(group)!=Counter(STRATA):raise ValueError('工具与通道或类别失衡')

def read(path):
    with path.open(encoding='utf-8-sig',newline='') as f:return list(csv.reader(f))

def bank(path):
    header,*records=read(path)
    if header!=COLUMNS or len(records)!=24:raise ValueError('需 24 条独立留出题')
    norm=lambda s:re.sub(r'[\s。，、；,.!?！？;]','',s)
    practice=read(ROOT/'questions.csv')[1:]
    texts={norm(x[1]) for x in practice}
    ids={x[0] for x in practice}
    data={}
    for row in records:
        if len(row)!=7 or not all(s.strip() for s in row):raise ValueError('留出题字段缺失')
        r,c,k,v,i,s,a=row
        slot=(int(r),c,k,v)
        if slot not in SLOTS or slot in data or i.strip() in ids or norm(s) in texts:
            raise ValueError('分层不符、重复或与排练重合')
        data[slot]=(i,s,a)
        ids.add(i.strip())
        texts.add(norm(s))
    return data

def write(path,rows):
    with path.open('x',encoding='utf-8-sig',newline='') as f:csv.writer(f).writerows(rows)

def export(path,number,seed,out):
    data=bank(path)
    order=schedule(number,seed)
    key=[['轮次','顺序','工具','原通道','类别','版本','题号','交班原文及可见证据','评分依据']]
    show=[['轮次','顺序','工具','交班原文及可见证据']]
    for j,((r,c,k,v),tool) in enumerate(order):
        i,s,a=data[r,c,k,v]
        cols=[r,j%12+1,tool]
        key.append(cols+[c,k,v,i,s,a])
        show.append(cols+[s])
    out.mkdir()
    write(out/'主持人保密.csv',key)
    write(out/'逐题展示.csv',show)

if __name__=='__main__':
    if len(sys.argv)!=5:sys.exit('python schedule.py 独立题库.csv 参与者序号 固定种子 新目录')
    export(Path(sys.argv[1]),int(sys.argv[2]),sys.argv[3],Path(sys.argv[4]))
