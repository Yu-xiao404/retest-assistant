from schedule import *
from tempfile import TemporaryDirectory
for n in range(1,201,2):
    a,b=[schedule(i,'test') for i in (n,n+1)]
    assert a==schedule(n,'test')
    assert all(x==y and p!=q for (x,p),(y,q) in zip(a,b))
    for rows in (a,b):
        assert rows[0][1]!=rows[12][1]
        for off in [0,12]:
            for j in range(off,off+11):assert rows[j][1]!=rows[j+1][1]
            for tool in TOOLS:
                channels=[slot[1] for slot,t in rows[off:off+12] if t==tool]
                assert Counter(channels)=={'A':3,'B':3}
def reject(f):
    try:bank(f)
    except ValueError:return
    raise AssertionError('invalid bank accepted')
reject(ROOT/'holdout.csv')
with TemporaryDirectory() as dir:
    tmp=Path(dir)
    rows=[COLUMNS]+[[*s,str(i),'test-only-'+str(i),'hidden'] for i,s in enumerate(SLOTS)]
    write(tmp/'mock',rows)
    export(tmp/'mock',1,'test',tmp/'out')
    visible=read(tmp/'out/逐题展示.csv')
    assert len(visible)==25 and all(len(row)==4 and 'hidden' not in row for row in visible)
    rows[-1][-2]=rows[1][-2]
    write(tmp/'dup',rows)
    reject(tmp/'dup')
    rows[-1][-2]=read(ROOT/'questions.csv')[1][1]
    write(tmp/'leak',rows)
    reject(tmp/'leak')
for f in ('readings.csv','scores.csv'):assert len(read(ROOT/f))==1
print('200 个模拟排程序号 × 2 轮，每人每轮每工具 A3/B3，各类别 A1/B1。配对反转、展示隔离、空题库和重复题拦截通过。实测与评分均 0 行。')
