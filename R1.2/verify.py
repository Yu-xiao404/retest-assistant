"""Offline acceptance of the private R1.2 distribution. No model invocation."""
import hashlib,json,subprocess,sys,zipfile
from pathlib import Path
root=Path(__file__).resolve().parent
def check(ok,reason):
    if not ok: raise ValueError(reason)
def sha(data):return hashlib.sha256(data).hexdigest()
def run(*cmd):
    print('>',*cmd,flush=True)
    subprocess.run(cmd,cwd=root,check=True)
def read(name):return json.loads((root/name).read_bytes())
for row in (root/'SHA256SUMS').read_text('utf8').splitlines():
    h,name=row.split('  ',1)
    check(sha((root/name).read_bytes())==h,'File mismatch: '+name)
for key,expected in read('hardware/r1/checks/files.json').items():
    check(sha((root/'hardware/r1'/key).read_bytes())==expected,key)
for k in ['K7-42','K7-18','K7-69','N0']:
    name='N0-reviewed-original' if k=='N0' else k
    with zipfile.ZipFile(root/'sealed'/(name+'.zip')) as z:
        check(z.testzip() is None,name)
        for f in ('item.json','facts.json','pending.json','operator-note.txt'):
            check(z.read(('first/' if k=='N0' else '')+f)==(root/'cases'/k/f).read_bytes(),k+'/'+f)
build=json.loads(subprocess.check_output(['node','gate/preflight.cjs','check'],cwd=root))
check(build['build']==read('sealed/check.json')['build'],'build mismatch')
print('SHA256, sources, frozen cases and build OK',build['build'],flush=True)
run(sys.executable,'-B','jarvis_first/workbench/lookup.py','prepare')
run('node','--test','gate/preflight.test.cjs','gate/private.test.cjs','jarvis_first/workbench/host.test.cjs','mobile/host-review.test.cjs','mobile/blocked-review.test.cjs')
run('node','gate/replay.cjs')
print('PASS | offline replay only | no live model, signature, release or physical measurement')

