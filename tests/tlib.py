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
CREATED=[]
DELETE_OK=[False]
class Flow(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def _send(self,c,o):
        b=json.dumps(o).encode(); self.send_response(c)
        try:
            self.send_header("Access-Control-Allow-Origin","*"); self.send_header("Content-Type","application/json"); self.send_header("Content-Length",str(len(b))); self.end_headers(); self.wfile.write(b)
        except (BrokenPipeError,ConnectionResetError): pass   # die App hat die Anfrage abgebrochen (Zeitlimit/Wechsel): kein Testfehler
    def do_POST(self):
        time.sleep(DELAY[0]); n=int(self.headers.get("Content-Length",0)); d=json.loads(self.rfile.read(n) or b"{}")
        if d.get("key")!=KEY: return self._send(401,{"ok":False})
        if d.get("action")=="list": return self._send(200,{"ok":True,"projects":PROJECTS})
        if d.get("action")=="createProject":
            CREATED.append(d)
            if d.get("project") in PROJECTS: return self._send(409,{"ok":False})
            PROJECTS.append(d["project"]); return self._send(200,{"ok":True})
        def NK(k):
            a=k[1] or "02 Fotos"
            return (a+"/"+k[2],"") if a=="03 Notizen" and k[2] else (a,k[2])
        def NQ(ar,loc):
            return (ar+"/"+loc,"") if ar=="03 Notizen" and loc else (ar,loc)
        if d.get("action")=="files":
            if d.get("project") not in PROJECTS: return self._send(404,{"ok":False})
            ar,loc=NQ(d.get("area") or "02 Fotos",d.get("location",""))
            out=[{"name":k[3],"size":len(v)*3//4} for k,v in FILES.items() if k[0]==d["project"] and (NK(k)[0]==ar) and (ar in FLAT or NK(k)[1]==loc)]
            if not out and ar not in FLAT and not any(k[0]==d["project"] and NK(k)==(ar,loc) for k in FILES): return self._send(404,{"ok":False})
            return self._send(200,{"ok":True,"files":out})
        if d.get("action")=="delete" and DELETE_OK[0]:
            ar,loc=NQ(d.get("area") or "02 Fotos",d.get("location",""))
            for k in list(FILES.keys()):
                if k[0]==d.get("project") and NK(k)[0]==ar and k[3]==d.get("filename"): del FILES[k]; return self._send(200,{"ok":True})
            return self._send(404,{"ok":False})
        if d.get("action")=="delete": return self._send(400,{"ok":False})
        if d.get("action")=="file":
            ar,loc=NQ(d.get("area") or "02 Fotos",d.get("location",""))
            for k,v in FILES.items():
                kk=NK(k)
                if k[0]==d.get("project") and (ar in FLAT or kk[1]==loc) and k[3]==d.get("filename") and kk[0]==ar: return self._send(200,{"ok":True,"data":v})
            return self._send(404,{"ok":False})
        fn=d.get("filename",""); 
        if d.get("area","") not in ("","03 Notizen")+FLAT: return self._send(400,{"ok":False})
        okdocx=d.get("area")=="Protokolle" and fn.endswith(".docx") and d.get("data","").startswith("UEsD")
        okpl=d.get("area")=="Plaene" and ((fn.endswith(".pdf") and d.get("data","").startswith("JVBER")) or (fn.endswith(".dxf") and d.get("data","").startswith(("MApTRUNU","MA0KU0VD"))))
        if not okdocx and not okpl and not(fn.endswith(".jpg") and d.get("data","").startswith("/9j/")) and not fn.endswith(".json"): return self._send(400,{"ok":False})
        if d.get("create") and d.get("project")=="Neuprojekt" and d["project"] not in PROJECTS: PROJECTS.append(d["project"])
        if d.get("project") not in PROJECTS: return self._send(404,{"ok":False})
        k=(d["project"],d.get("area","02 Fotos"),d["location"],fn)
        if k in FILES: return self._send(409,{"ok":False})
        FILES[k]=d["data"]; return self._send(200,{"ok":True})
def serve(h,port):
    s=ThreadingHTTPServer(("127.0.0.1",port),h); threading.Thread(target=s.serve_forever,daemon=True).start()
def check(name,cond,info=""):
    print(("PASS " if cond else "FAIL ")+name, "" if cond else info); return bool(cond)
async def launch(p,w=390,h=844,touch=False):
    b=await p.chromium.launch(executable_path=CHROME,args=["--no-sandbox"]) if CHROME else await p.chromium.launch(args=["--no-sandbox"])
    ctx=await b.new_context(viewport={"width":w,"height":h},accept_downloads=True,has_touch=touch,is_mobile=touch)
    await ctx.add_init_script("try{if(!localStorage.getItem('bf_sqoff')) localStorage.setItem('bf_sqoff','true')}catch(e){}")
    await ctx.add_init_script("try{if(!localStorage.getItem('baulog_design')) localStorage.setItem('baulog_design','"+os.environ.get('BL_DESIGN','a')+"')}catch(e){}")
    await ctx.add_init_script("try{var d=new Date(),p=function(n){return (n<10?'0':'')+n},k='bf_ztask'; if(!localStorage.getItem(k)) localStorage.setItem(k,JSON.stringify({Testprojekt:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}))}catch(e){}")
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    return b,ctx,pg,errs
