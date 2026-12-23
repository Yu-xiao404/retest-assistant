"""Seal explicitly selected synthetic raw artifacts before grading; no external calls."""
import argparse, hashlib, json, os, tempfile, zipfile
from pathlib import Path

def sha(data): return hashlib.sha256(data).hexdigest()
def seal(out, files):
    out = Path(out).absolute()
    if out.suffix.lower() != ".zip" or not out.parent.is_dir() or out.exists():
        raise ValueError("choose a new .zip in an existing durable project directory")
    p = out.parent.resolve()
    if p == Path(tempfile.gettempdir()).resolve() or Path(tempfile.gettempdir()).resolve() in p.parents or any(s.casefold() in {"tmp","temp"} for s in p.parts):
        raise ValueError("temporary destinations are not evidence storage")
    picked={}
    for raw in map(Path,files):
        if raw.is_symlink() or not raw.is_file() or raw.name.startswith(".") or raw.name in picked or raw.name.casefold()=="sha256sums":
            raise ValueError("use distinct named regular files only")
        picked[raw.name]=raw.read_bytes()
    if len(picked)<3: raise ValueError("select at least the input, actual response or failure, and host record")
    hashes={k:sha(v) for k,v in picked.items()}
    # Exclusive creation will not replace an old first answer or race another producer.
    with out.open("xb") as stream:
        try:
            with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
                for name,data in picked.items(): z.writestr(name,data)
                z.writestr("SHA256SUMS","".join(f"{v}  {k}\n" for k,v in hashes.items()))
            stream.flush();os.fsync(stream.fileno())
        except Exception:
            stream.close();out.unlink(missing_ok=True);raise
    with zipfile.ZipFile(out) as z:
        if z.testzip() is not None or any(sha(z.read(k))!=v for k,v in hashes.items()): raise ValueError("re-open and verification failed")
    return {"sha256":sha(out.read_bytes()),"rawFiles":len(picked),"archive":out.name}
if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--out",required=True);ap.add_argument("file",nargs="+")
    a=ap.parse_args(); print(json.dumps(seal(a.out,a.file),ensure_ascii=False))
