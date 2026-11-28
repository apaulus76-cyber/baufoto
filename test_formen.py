import asyncio, functools
from tlib import *
GEN='''()=>{
 const R=(n,f)=>Array.from({length:n},(_,i)=>f(i/n));
 const noise=(a)=>a.map(p=>[p[0]+(Math.random()-.5)*.004,p[1]+(Math.random()-.5)*.004,.5]);
 const circle=noise(R(60,t=>[.5+.15*Math.cos(2*Math.PI*t),.5+.15*Math.sin(2*Math.PI*t)])).concat([[.65,.5,.5]]);
 const ell=noise(R(60,t=>[.5+.25*Math.cos(2*Math.PI*t),.5+.1*Math.sin(2*Math.PI*t)])).concat([[.75,.5,.5]]);
 const seg=(a,b,n)=>R(n,t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
 const poly=(V,n)=>{let o=[];for(let i=0;i<V.length;i++)o=o.concat(seg(V[i],V[(i+1)%V.length],n));o.push(V[0]);return noise(o)};
 const rect=poly([[.3,.3],[.6,.3],[.6,.5],[.3,.5]],15), sq=poly([[.3,.3],[.5,.3],[.5,.5],[.3,.5]],15), tri=poly([[.5,.3],[.65,.55],[.35,.55]],15);
 const line=noise(seg([.2,.2],[.7,.35],30)), arc=noise(R(30,t=>[.5+.2*Math.cos(Math.PI*t),.5+.2*Math.sin(Math.PI*t)]));
 const O=[0,1,2,3,4].map(k=>[.5+.2*Math.cos(-Math.PI/2+2*Math.PI*k/5),.5+.2*Math.sin(-Math.PI/2+2*Math.PI*k/5)]);
 const pent=poly([O[0],O[2],O[4],O[1],O[3]],12);
 const so=[];for(let k=0;k<5;k++){so.push(O[k]);const t=-Math.PI/2+2*Math.PI*(k+.5)/5;so.push([.5+.08*Math.cos(t),.5+.08*Math.sin(t)])}
 const star=poly(so,10);
 const scribble=noise(R(40,t=>[.3+.3*t,.5+.05*Math.sin(t*40)]));
 const r={};for(const [k,v] of Object.entries({circle,ell,rect,sq,tri,line,arc,pent,star,scribble})){const f=shapeFit(v);r[k]=f&&f.name}
 return r}'''
async def main():
    serve(functools.partial(Quiet,directory=APP),8000)
    ok=True
    async with async_playwright() as p:
        b,ctx,pg,errs=await launch(p)
        await pg.goto("http://localhost:8000/index.html"); await pg.wait_for_selector("#chips .chip")
        bad={}
        for rnd in range(8):
            r=await pg.evaluate(GEN)
            for k,v in {"circle":"Kreis","ell":"Ellipse","rect":"Rechteck","sq":"Quadrat","tri":"Dreieck","line":"Linie","arc":None,"pent":"Stern","star":"Stern","scribble":None}.items():
                if r[k]!=v: bad.setdefault(k,[]).append(r[k])
        ok&=check("Formen in 8 Durchlaeufen korrekt erkannt",not bad,bad)
        # Ende-zu-Ende: Kreis zeichnen, halten
        await pg.click("#notesBtn"); await pg.click("#noteNew"); await pg.click('#tplModal button[data-t=""]'); await pg.wait_for_selector("#noteEd:not([hidden])")
        cb=await pg.locator("#ntCv").bounding_box()
        import math
        cx,cy,r0=cb["x"]+cb["width"]*.5,cb["y"]+cb["width"]*.5,cb["width"]*.15
        await pg.mouse.move(cx+r0,cy); await pg.mouse.down()
        for i in range(1,41): 
            t=2*math.pi*i/40; await pg.mouse.move(cx+r0*math.cos(t)+(i%3-1)*1.2,cy+r0*math.sin(t)+(i%2-.5)*1.2)
        await pg.wait_for_timeout(900)
        info=await pg.inner_text("#ntInfo"); ok&=check("Kreis beim Halten erkannt","Kreis" in info,info)
        await pg.mouse.up(); await pg.wait_for_timeout(200)
        n=await pg.evaluate("nt.n.pages[0].strokes[0].pts.length"); ok&=check("Strich durch Kreis ersetzt (viele glatte Punkte)",n>60,n)
        # ohne Halten bleibt es Handschrift
        await pg.click("#ntAdd")
        await pg.mouse.move(cx+r0,cy); await pg.mouse.down()
        for i in range(1,41):
            t=2*math.pi*i/40; await pg.mouse.move(cx+r0*math.cos(t),cy+r0*math.sin(t))
        await pg.mouse.up(); await pg.wait_for_timeout(800)
        n2=await pg.evaluate("nt.n.pages[1].strokes[0].pts.length"); ok&=check("ohne Halten keine Umformung",n2<80,n2)
        ok&=check("keine JS-Fehler",not errs,errs)
        await b.close()
    print("GESAMT:","OK" if ok else "FEHLER")
asyncio.run(main())
