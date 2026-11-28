import asyncio, functools, json, threading
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright
import time, os, tempfile, shutil
HERE=os.path.dirname(os.path.abspath(__file__))
_P=os.path.dirname(HERE)
APP=os.environ.get("APP_DIR") or (_P if os.path.exists(os.path.join(_P,"index.html")) else os.path.join(_P,"baufoto"))
IMG1=os.path.join(HERE,"test.jpg"); IMG2=os.path.join(HERE,"test2.jpg")
TMP=os.environ.get("TEST_TMP") or tempfile.mkdtemp(prefix="baufoto-test-")
CHROME=os.environ.get("CHROME_PATH") or next((p for p in ("/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser") if os.path.exists(p)),None)
KEY="K"*32
FLAT=("Protokolle","Plaene","Aufgaben")
DELAY=[0]
FILES={}
PROJECTS=["Klinik Muster","Praxis Nord","Testprojekt"]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class Flow(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def _send(self,c,o):
        b=json.dumps(o).encode(); self.send_response(c)
        self.send_header("Access-Control-Allow-Origin","*"); self.send_header("Content-Type","application/json"); self.send_header("Content-Length",str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        time.sleep(DELAY[0]); n=int(self.headers.get("Content-Length",0)); d=json.loads(self.rfile.read(n) or b"{}")
        if d.get("key")!=KEY: return self._send(401,{"ok":False})
        if d.get("action")=="list": return self._send(200,{"ok":True,"projects":PROJECTS})
        if d.get("action")=="files":
            if d.get("project") not in PROJECTS: return self._send(404,{"ok":False})
            ar=d.get("area") or "02 Fotos"; loc=d.get("location","")
            out=[{"name":k[3],"size":len(v)*3//4} for k,v in FILES.items() if k[0]==d["project"] and (k[1] or "02 Fotos")==ar and (ar in FLAT or k[2]==loc)]
            if not out and ar not in FLAT and not any(k[0]==d["project"] and k[2]==loc for k in FILES): return self._send(404,{"ok":False})
            return self._send(200,{"ok":True,"files":out})
        if d.get("action")=="file":
            ar=d.get("area") or "02 Fotos"
            for k,v in FILES.items():
                if k[0]==d.get("project") and (ar in FLAT or k[2]==d.get("location")) and k[3]==d.get("filename") and (k[1] or "02 Fotos")==ar: return self._send(200,{"ok":True,"data":v})
            return self._send(404,{"ok":False})
        fn=d.get("filename",""); 
        if d.get("area","") not in ("","03 Notizen")+FLAT: return self._send(400,{"ok":False})
        okdocx=d.get("area")=="Protokolle" and fn.endswith(".docx") and d.get("data","").startswith("UEsD")
        if not okdocx and not(fn.endswith(".jpg") and d.get("data","").startswith("/9j/")) and not fn.endswith(".json"): return self._send(400,{"ok":False})
        if d.get("project") not in PROJECTS: return self._send(404,{"ok":False})
        k=(d["project"],d.get("area","02 Fotos"),d["location"],fn)
        if k in FILES: return self._send(409,{"ok":False})
        FILES[k]=d["data"]; return self._send(200,{"ok":True})
def serve(h,port):
    s=ThreadingHTTPServer(("127.0.0.1",port),h); threading.Thread(target=s.serve_forever,daemon=True).start()
def check(name,cond,info=""):
    print(("PASS " if cond else "FAIL ")+name, "" if cond else info); return bool(cond)
async def launch(p,w=390,h=844):
    b=await p.chromium.launch(executable_path=CHROME,args=["--no-sandbox"]) if CHROME else await p.chromium.launch(args=["--no-sandbox"])
    ctx=await b.new_context(viewport={"width":w,"height":h},accept_downloads=True)
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    return b,ctx,pg,errs
