#!/usr/bin/env python3
"""Record actual browser interactions, not reconstructed slides.
Run against the frozen release tree in a disposable copy; only historical,
public synthetic model replay is allowed. No live API credentials are used.
Requires Playwright Chromium + FFmpeg (see RECORDER.md).
"""
import argparse, json, os, shutil, socket, subprocess, tempfile, time, hashlib, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

def wait_health(url, proc):
    for _ in range(80):
        if proc.poll() is not None:
            raise RuntimeError("test server exited")
        try:
            with urllib.request.urlopen(url + "/health", timeout=0.3) as r:
                if json.load(r).get("release") is False:
                    return
        except Exception:
            time.sleep(.2)
    raise RuntimeError("health check failed")

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def main():
    a=argparse.ArgumentParser()
    a.add_argument("repo", type=Path)
    a.add_argument("out",type=Path, help="new empty output directory")
    a.add_argument("--chromium", type=Path, default=None)
    x=a.parse_args()
    src=x.repo.resolve()
    if not (src/"jarvis_first/workbench/server.cjs").is_file():
        raise RuntimeError("Candidate repository missing workbench")
    x.out.mkdir(parents=True,exist_ok=False)
    out=x.out.resolve()
    env={k:v for k,v in os.environ.items() if not k.startswith("RETEST_MODEL_")}
    manifest={}
    for n in ("server.cjs","ai-review.cjs","ai.html","model-adapter.cjs"):
        p=src/"jarvis_first/workbench"/n
        if p.exists(): manifest[n]=sha(p)
    with tempfile.TemporaryDirectory(prefix="retest-record-") as td:
        clone=Path(td)
        for sub in ("jarvis_first","candidate1"):
            shutil.copytree(src/sub,clone/sub,ignore=shutil.ignore_patterns("receipts","__pycache__","missing-B2.zip"))
        work=clone/"jarvis_first/workbench"
        subprocess.run(["python","-B","lookup.py","prepare"],cwd=work,env=env,check=True)
        port=free_port(); base=f"http://127.0.0.1:{port}"
        with (out/"server.log").open("w",encoding="utf-8") as log:
            proc=subprocess.Popen(["node","-e",f"require('./server.cjs').server.listen({port},'127.0.0.1')"],cwd=work,env=env,stdout=log,stderr=subprocess.STDOUT)
            try:
                wait_health(base,proc)
                with sync_playwright() as p:
                    opts={"headless":True}
                    if x.chromium: opts["executable_path"]=str(x.chromium)
                    browser=p.chromium.launch(**opts)
                    ctx=browser.new_context(viewport={"width":1920,"height":1080},
                        record_video_dir=str(out/"capture"),record_video_size={"width":1920,"height":1080},accept_downloads=True)
                    page=ctx.new_page()
                    def pause(ms=850): page.wait_for_timeout(ms)
                    def see(sel, name):
                        page.locator(sel).scroll_into_view_if_needed()
                        pause(700)
                        page.screenshot(path=out/(name+".png"))
                    page.goto(base+"/ai",wait_until="networkidle")
                    status=page.locator("#liveStatus")
                    expect(status).to_contain_text("尚未配置")
                    pause(2500)
                    page.locator("#loadMatrix").click()
                    expect(page.locator("#source")).to_contain_text("F18")
                    see("#source","01-source")
                    pause(1000)
                    expect(page.locator("#anomaly-channel")).to_have_value("")
                    page.locator("#anomaly-channel").select_option("B")
                    page.locator("#anomaly-check").check()
                    pause()
                    page.locator("#backup-channel").select_option("A")
                    page.locator("#backup-eligible").select_option("yes")
                    page.locator("#backup-check").check()
                    pause()
                    page.locator("#reference-normal").select_option("yes")
                    page.locator("#reference-check").check()
                    pause()
                    page.locator("#sampleTest-channel").select_option("A")
                    page.locator("#sampleTest-state").select_option("done")
                    page.locator("#atMeasurement").check()
                    if page.locator("#temporalCheck").count():
                        page.locator("#temporalCheck").check()
                    page.locator("#sampleTest-check").check()
                    pause()
                    page.locator("#referenceTest-channel").select_option("B")
                    page.locator("#referenceTest-state").select_option("missing")
                    page.locator("#referenceTest-check").check()
                    expect(page.locator("#decision")).to_contain_text("G24", timeout=10000)
                    expect(page.locator("#positions")).to_contain_text("B1/B2")
                    see("#decision","02-single-supplement")
                    pause(2500)
                    page.locator("#export").click()
                    expect(page.locator("#receiptState")).to_contain_text("小票已生成")
                    pause(1000)
                    with page.expect_download() as event:
                        page.locator("#download").click()
                    event.value.save_as(out/"review-receipt.json")
                    receipt=json.loads((out/"review-receipt.json").read_text())
                    assert receipt["release"] is False and receipt["signature"] is None
                    see("#receiptState","03-receipt")
                    pause(1700)
                    page.locator("#rev").select_option("R2")
                    expect(page.locator("#positions")).to_have_text("")
                    expect(page.locator("#why")).to_contain_text("不显示图纸位置")
                    see("#decision","04-wrong-version")
                    pause(2500)
                    page.locator("#dispute").click()
                    expect(page.locator("#positions")).to_have_text("")
                    expect(page.locator("#decision")).to_contain_text("先问")
                    see("#decision","05-dispute")
                    pause(2500)
                    video=page.video
                    ctx.close()
                    raw=Path(video.path())
                    browser.close()
                mp4=out/"工作台_历史模型回放_真实操作.mp4"
                # Keep actual capture timestamps; don't inflate frame rate.
                # The scope remains visible in the UI and a fixed title strip.
                subprocess.run(["ffmpeg","-hide_banner","-y","-i",str(raw),
                  "-vf","drawbox=x=0:y=ih-60:w=iw:h=60:color=black@0.85:t=fill,drawtext=font='Noto Sans CJK SC':text='历史真实模型回放 · 虚构练习 · 非本次实时推理 · 不放行':fontcolor=white:fontsize=28:x=(w-tw)/2:y=h-45",
                  "-c:v","libx264","-crf","21","-pix_fmt","yuv420p","-movflags","+faststart",str(mp4)],check=True)
                probe=subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(mp4)])
                (out/"video-probe.json").write_bytes(probe)
                (out/"recorded-source.json").write_text(json.dumps({"scope":"real browser automated operation; public synthetic historical replay; not live model, not human experiment, not physical validation","files":manifest,"receipt_sha256":sha(out/"review-receipt.json"),"video_sha256":sha(mp4),"browser":p.chromium.name},ensure_ascii=False,indent=2))
                print(mp4.name,sha(mp4))
            finally:
                proc.terminate()
                try: proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill();proc.wait()

if __name__=="__main__":main()
