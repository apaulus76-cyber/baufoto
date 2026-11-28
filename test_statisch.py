import re, os, subprocess, sys
from tlib import APP, check
ok=True
html=open(os.path.join(APP,"index.html"),encoding="utf-8").read()
scripts=re.findall(r'<script src="([^"]+)"',html)
ok&=check("Skripte gefunden",len(scripts)>=7,scripts)
names={}; 
for f in scripts:
    code=open(os.path.join(APP,f),encoding="utf-8").read()
    r=subprocess.run(["node","--check",os.path.join(APP,f)],capture_output=True,text=True)
    ok&=check("Syntax "+f,r.returncode==0,r.stderr[:200])
    for m in re.finditer(r'^(?:function\s+([A-Za-z0-9_$]+)|var\s+([A-Za-z0-9_$]+))',code,re.M):
        n=m.group(1) or m.group(2); names.setdefault(n,[]).append(f)
dups={k:v for k,v in names.items() if len(v)>1}
ok&=check("keine doppelten globalen Namen (Module teilen einen Scope)",not dups,dups)
sw=open(os.path.join(APP,"sw.js"),encoding="utf-8").read()
ok&=check("alle Skripte im Service-Worker-Cache",all('"'+f+'"' in sw for f in scripts),[f for f in scripts if '"'+f+'"' not in sw])
ok&=check("Cache-Version vorhanden",re.search(r'CACHE\s*=\s*"baufoto-v\d+"',sw) is not None)
ok&=check("CSP ohne unsafe-inline bei script-src","script-src 'self'" in html and "script-src 'self' 'unsafe" not in html)
ids=re.findall(r'id="([^"]+)"',html); d=[i for i in set(ids) if ids.count(i)>1]
ok&=check("keine doppelten HTML-IDs",not d,d)
print("GESAMT:","OK" if ok else "FEHLER")
