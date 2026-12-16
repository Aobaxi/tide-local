"""Tide desktop launcher. Start the UI only when invoked by its user."""
import os, sys, subprocess, shutil, json, time, pathlib, urllib.request
root=pathlib.Path(__file__).resolve().parent
url='http://127.0.0.1:18436/'
local=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def up():
    try:
        with local.open(url+'status',timeout=0.4) as r:
            return json.load(r).get('app')=='tide-workspace'
    except Exception:
        return False
def start():
    if up(): return True
    program=shutil.which('node.exe')
    if not program: return False
    env=os.environ.copy()
    env.pop('TIDE_TEST_PORT',None)
    proc=subprocess.Popen([program,str(root/'server.cjs')],cwd=str(root),stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW|subprocess.CREATE_NEW_PROCESS_GROUP,env=env,close_fds=True)
    for _ in range(70):
        time.sleep(.12)
        if up():return True
        if proc.poll()!=None:break
    return up()
def main():
    if start():
        if '--open' in sys.argv:os.startfile(url)
        return
    raise RuntimeError("Tide could not start. Check Node.js and local port 18436.")
if __name__=='__main__':
    try:main()
    except Exception as err:
        try:
            name=root/('launch-error-'+str(time.time_ns())+'.txt')
            name.write_text(str(err),encoding='utf-8')
            assert name.read_text(encoding='utf-8')==str(err)
        except Exception:pass
        sys.exit(1)
