#!/usr/bin/env python3
"""Fuehrt alle Baufoto-Tests nacheinander aus. Exitcode 0 nur, wenn alle bestehen.
Aufruf:  python3 run_tests.py            (alle)
         python3 run_tests.py lupe       (nur Tests, deren Name 'lupe' enthaelt)
Umgebung: APP_DIR (Ordner mit index.html), CHROME_PATH (optional)"""
import subprocess, sys, glob, os, time
here=os.path.dirname(os.path.abspath(__file__)); flt=sys.argv[1] if len(sys.argv)>1 else ""
order=["test_statisch.py","test_regression.py","test_drag.py","test_stift.py","test_notiz_text.py","test_notiz_foto.py","test_formen.py","test_wechsel.py","test_lupe.py","test_protokoll.py","test_teams_fotos.py","test_plaene.py","test_plaene_sammeln.py","test_aufgaben.py","test_vorlagen_suche.py"]
res=[]
for t in order:
    if flt and flt not in t: continue
    t0=time.time(); print("\n=== "+t+" ===",flush=True)
    try:
        r=subprocess.run([sys.executable,os.path.join(here,t)],cwd=here,capture_output=True,text=True,timeout=600)
        out=r.stdout+r.stderr
    except subprocess.TimeoutExpired:
        out="FAIL Zeitueberschreitung"; r=None
    print(out.strip()[-3000:])
    good=r is not None and r.returncode==0 and "GESAMT: OK" in out and "FAIL " not in out and "Traceback" not in out
    res.append((t,good,time.time()-t0))
print("\n==== ZUSAMMENFASSUNG ====")
for t,g,s in res: print(("OK     " if g else "FEHLER ")+t+"  (%.0f s)"%s)
sys.exit(0 if res and all(g for _,g,_ in res) else 1)
