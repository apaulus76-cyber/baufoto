/* BauLog: Wände und Türen aus der Unterlage (Foto oder Scan eines Papierplans) erkennen und als Vorschlag nachzeichnen.
   Klassische Bildverarbeitung auf dem Gerät, keine KI und kein Upload. Voraussetzung: Unterlage mit gesetztem Maßstab.
   Ablauf: Schiefstellung schätzen, Bild entzerren (Drehung), dunkle waagerechte und senkrechte Linien suchen (dicke Striche
   oder Doppellinien), Lücken in Wänden als Türen vorschlagen, Verbindungen an Kreuzungen herstellen. Die Vorschläge liegen
   als Überlagerung im Plan und werden erst mit „Übernehmen“ zu Wänden und Türen. Schräge Wände und Rundungen werden nicht erkannt. */
(function(){
  var wk={p:{len:1000,t:70,pair:true,door:true,rot:true},msg:""};
  function g(id){return document.getElementById(id)}
  var DOOR_MIN=700,DOOR_MAX=1300;

  function canvasOf(img,k,th){
    var W=Math.max(10,Math.round(img.naturalWidth*k)),H=Math.max(10,Math.round(img.naturalHeight*k));
    var c=document.createElement("canvas"); c.width=W; c.height=H; var x=c.getContext("2d",{willReadFrequently:true});
    x.fillStyle="#fff"; x.fillRect(0,0,W,H); x.translate(W/2,H/2); x.rotate(th); x.drawImage(img,-W/2,-H/2,W,H);
    var d=x.getImageData(0,0,W,H).data,gr=new Uint8Array(W*H);
    for(var i=0,j=0;j<gr.length;i+=4,j++) gr[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;
    return {W:W,H:H,g:gr};
  }
  function binarize(A){
    var W=A.W,H=A.H,gr=A.g,S=W+1,I=new Float64Array(S*(H+1)),y,x;
    for(y=0;y<H;y++){ var row=0; for(x=0;x<W;x++){ row+=gr[y*W+x]; I[(y+1)*S+x+1]=I[y*S+x+1]+row } }
    var r=Math.max(15,Math.round(Math.max(W,H)/16)),B=new Uint8Array(W*H);
    for(y=0;y<H;y++){ var y0=Math.max(0,y-r),y1=Math.min(H,y+r+1);
      for(x=0;x<W;x++){ var x0=Math.max(0,x-r),x1=Math.min(W,x+r+1),ar=(x1-x0)*(y1-y0),m=(I[y1*S+x1]-I[y0*S+x1]-I[y1*S+x0]+I[y0*S+x0])/ar,v=gr[y*W+x];
        B[y*W+x]=(v<m-35||v<70)?1:0 } }
    return B;
  }
  /* Schiefstellung: Winkel (Bogenmaß), bei dem die dunklen Punkte am stärksten auf waagerechte und senkrechte Linien fallen */
  function skew(img){
    var k=Math.min(1,600/Math.max(img.naturalWidth,img.naturalHeight)),A=canvasOf(img,k,0),B=binarize(A),W=A.W,H=A.H,pts=[],i;
    for(i=0;i<B.length;i++) if(B[i]) pts.push(i);
    var st=Math.max(1,Math.floor(pts.length/60000)),P=[]; for(i=0;i<pts.length;i+=st) P.push([pts[i]%W-W/2,Math.floor(pts[i]/W)-H/2]);
    if(P.length<200) return 0;
    var R=Math.ceil(Math.hypot(W,H)/2)+2,best=0,bs=-1,s0=0;
    for(var a=-6;a<=6.001;a+=0.25){
      var th=a*Math.PI/180,c=Math.cos(th),s=Math.sin(th),hy=new Int32Array(2*R+1),hx=new Int32Array(2*R+1);
      for(var j=0;j<P.length;j++){ var px=P[j][0],py=P[j][1]; hy[Math.round(px*s+py*c)+R]++; hx[Math.round(px*c-py*s)+R]++ }
      var sc=0; for(var q=0;q<hy.length;q++) sc+=hy[q]*hy[q]+hx[q]*hx[q];
      if(Math.abs(a)<0.01) s0=sc; if(sc>bs){bs=sc;best=a}
    }
    return (bs>s0*1.03)?best*Math.PI/180:0;
  }
  /* waagerechte Streifen: Läufe je Zeile zu Blöcken stapeln */
  function blobs(B,W,H,minRun){
    var act=[],out=[],y,x;
    for(y=0;y<H;y++){
      var row=y*W,runs=[]; x=0;
      while(x<W){ if(!B[row+x]){x++;continue} var s=x,e=x; x++; while(x<W&&(B[row+x]||x-e<=2)){ if(B[row+x]) e=x; x++ } if(e-s+1>=minRun) runs.push([s,e]); x=e+1 }
      var nact=[],used={};
      runs.forEach(function(r){
        var hit=null;
        for(var i=0;i<act.length;i++){ if(used[i]) continue; var b=act[i],ov=Math.min(r[1],b.l1)-Math.max(r[0],b.l0)+1; if(ov>=0.6*Math.min(r[1]-r[0]+1,b.l1-b.l0+1)){hit=i;break} }
        if(hit!==null){ used[hit]=1; var b2=act[hit]; b2.y1=y; b2.l0=r[0]; b2.l1=r[1]; b2.x0=Math.min(b2.x0,r[0]); b2.x1=Math.max(b2.x1,r[1]); nact.push(b2) }
        else nact.push({y0:y,y1:y,x0:r[0],x1:r[1],l0:r[0],l1:r[1]});
      });
      for(var i2=0;i2<act.length;i2++) if(!used[i2]) out.push(act[i2]);
      act=nact;
    }
    act.forEach(function(b){out.push(b)});
    return out;
  }
  function transpose(B,W,H){ var T=new Uint8Array(W*H); for(var y=0;y<H;y++) for(var x=0;x<W;x++) T[x*H+y]=B[y*W+x]; return T }

  /* Streifen (in mm, gedrehtes Bild) -> Segmente: dicke Striche und Doppellinien */
  function segsFrom(bl,o,mm,P){
    var solid=[],thin=[];
    bl.forEach(function(b){
      var th=(b.y1-b.y0+1)*mm,len=(b.x1-b.x0+1)*mm; if(len<P.len) return;
      var sg={o:o,c:(b.y0+b.y1+1)/2*mm,a:b.x0*mm,b:(b.x1+1)*mm,t:th};
      if(th>=P.t&&th<=600) solid.push(sg); else if(th<P.t) thin.push(sg);
    });
    if(P.pair){
      var cand=[];
      for(var i=0;i<thin.length;i++) for(var j=i+1;j<thin.length;j++){
        var p=thin[i],q=thin[j],d=Math.abs(p.c-q.c); if(d<60||d>450) continue;
        var ov=Math.min(p.b,q.b)-Math.max(p.a,q.a),mn=Math.min(p.b-p.a,q.b-q.a); if(ov<0.7*mn) continue;
        cand.push({i:i,j:j,ov:ov,d:d});
      }
      cand.sort(function(x,y){return y.ov-x.ov||x.d-y.d});
      var used={};
      cand.forEach(function(c){ if(used[c.i]||used[c.j]) return; used[c.i]=used[c.j]=1; var p=thin[c.i],q=thin[c.j],mn=Math.min(p.b-p.a,q.b-q.a);
        var full=c.ov>=0.9*mn; solid.push({o:o,c:(p.c+q.c)/2,a:full?Math.min(p.a,q.a):Math.max(p.a,q.a),b:full?Math.max(p.b,q.b):Math.min(p.b,q.b),t:c.d}) });
    }
    return solid;
  }
  /* Segmente einer Richtung zusammenfassen; Lücken 700 bis 1300 mm werden Türen */
  function merge(segs,P){
    var out=[],doors=[],used={};
    segs.sort(function(x,y){return x.c-y.c});
    var groups=[],cur=null;
    segs.forEach(function(s){ if(cur&&Math.abs(s.c-cur.c)<=Math.max(40,0.5*Math.max(s.t,cur.list[0].t))){ cur.list.push(s); cur.c=(cur.c*(cur.list.length-1)+s.c)/cur.list.length } else { cur={c:s.c,list:[s]}; groups.push(cur) } });
    groups.forEach(function(gr){
      var l=gr.list.sort(function(x,y){return x.a-y.a}),m=null;
      function close(){ if(m){ m.t=m.tw/m.lw; out.push({o:m.o,c:m.cw/m.lw,a:m.a,b:m.b,t:m.t}) } m=null }
      l.forEach(function(s){
        var len=s.b-s.a;
        if(m){ var gap=s.a-m.b;
          if(gap<=DOOR_MAX){ if(gap>=DOOR_MIN&&P.door) doors.push({o:m.o,c:(m.cw/m.lw+s.c)/2,a:m.b,b:s.a,t:Math.max(m.tw/m.lw,s.t)}); m.b=Math.max(m.b,s.b); m.tw+=s.t*len; m.cw+=s.c*len; m.lw+=len; return }
          close(); }
        m={o:s.o,a:s.a,b:s.b,tw:s.t*len,cw:s.c*len,lw:len};
      });
      close();
    });
    return {segs:out,doors:doors};
  }
  function run(){
    var f=fv.f,b=f&&f.bg; if(!b||!fv.img){ wk.msg="Erst eine Unterlage laden."; return null }
    if(!b.cal){ wk.msg="Erst den Maßstab der Unterlage setzen (Unterlage → Maßstab). Ohne Maßstab sind die Maße falsch."; return null }
    var P=wk.p,img=fv.img,k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),mm=b.s/k,th=P.rot?skew(img):0;
    var A=canvasOf(img,k,th),B=binarize(A),W=A.W,H=A.H,minRun=Math.max(20,Math.round(P.len*0.5/mm));
    var hs=segsFrom(blobs(B,W,H,minRun),"h",mm,P);
    var vs=segsFrom(blobs(transpose(B,W,H),H,W,minRun),"v",mm,P);
    var mh=merge(hs,P),mv=merge(vs,P),Hh=mh.segs,Vv=mv.segs,doors=mh.doors.concat(mv.doors);
    /* Kreuzungen: Haltepunkte je Segment, Enden bis zur Toleranz verlängern */
    Hh.forEach(function(s){s.st=[s.a,s.b]}); Vv.forEach(function(s){s.st=[s.a,s.b]});
    Hh.forEach(function(h){ Vv.forEach(function(v){
      var tol=Math.max(150,0.75*Math.max(h.t,v.t));
      if(v.c>=h.a-tol&&v.c<=h.b+tol&&h.c>=v.a-tol&&h.c<=v.b+tol){ h.st.push(v.c); v.st.push(h.c); h.a=Math.min(h.a,v.c); h.b=Math.max(h.b,v.c); v.a=Math.min(v.a,h.c); v.b=Math.max(v.b,h.c) } }) });
    var C=Math.cos(th),Sn=Math.sin(th);
    function toWorld(u,v){ var dx=u/mm-W/2,dy=v/mm-H/2,ox=(C*dx+Sn*dy+W/2)/k,oy=(-Sn*dx+C*dy+H/2)/k; return {x:b.ox+ox*b.s,y:b.oy+oy*b.s} }
    var walls=[],nodes={};
    function key(u,v){return (Math.round(u*2)/2)+","+(Math.round(v*2)/2)}
    function pieces(s,isH){
      var st=s.st.slice().sort(function(x,y){return x-y}),u=[]; st.forEach(function(p){ if(!u.length||p-u[u.length-1]>1) u.push(p) });
      for(var i=0;i+1<u.length;i++){ var p0=u[i],p1=u[i+1]; if(p1-p0<100) continue;
        var ka=isH?key(p0,s.c):key(s.c,p0),kb=isH?key(p1,s.c):key(s.c,p1);
        walls.push({a:isH?toWorld(p0,s.c):toWorld(s.c,p0),b:isH?toWorld(p1,s.c):toWorld(s.c,p1),ka:ka,kb:kb,t:Math.max(20,Math.round(s.t/5)*5),o:s.o,p0:p0,p1:p1,c:s.c}) }
    }
    Hh.forEach(function(s){pieces(s,true)}); Vv.forEach(function(s){pieces(s,false)});
    var dl=[];
    doors.forEach(function(d){
      var wi=-1; for(var i=0;i<walls.length;i++){ var w=walls[i]; if(w.o===d.o&&Math.abs(w.c-d.c)<=Math.max(60,w.t)&&(d.a+d.b)/2>=w.p0&&(d.a+d.b)/2<=w.p1){wi=i;break} }
      if(wi<0) return; var w2=walls[wi],pos=Math.max(0,d.a-w2.p0),wd=Math.min(Math.round((d.b-d.a)/10)*10,Math.round((w2.p1-w2.p0-pos)/10)*10);
      if(wd>=500) dl.push({wi:wi,pos:Math.round(pos),w:wd});
    });
    return {walls:walls,doors:dl,angle:th*180/Math.PI};
  }
  function open(){
    wk.msg=""; fv.panel="wk"; var r=run(); fv.wk=r; if(r) wk.msg=r.walls.length+" Wandstücke und "+r.doors.length+" Türen erkannt"+(Math.abs(r.angle)>0.2?" (Foto um "+r.angle.toFixed(1).replace(".",",")+"° begradigt)":"")+".";
    fvRenderPanel(); fvDraw();
  }
  function apply(){
    var r=fv.wk,f=fv.f; if(!r||!r.walls.length) return;
    fvPush(); var nm={},wl=[];
    function node(k,p){ if(!nm[k]) nm[k]=fvAddNode(p); return nm[k] }
    r.walls.forEach(function(c){ var na=node(c.ka,c.a),nb=node(c.kb,c.b),w=fvAddWall(na.id,nb.id); if(w){ w.t=c.t; w.ref="c" } wl.push(w) });
    var nd=0;
    r.doors.forEach(function(d){ var w=wl[d.wi]; if(!w) return; f.objs.push({id:f.oid++,type:"door",wall:w.id,pos:d.pos,w:d.w,h:2100,sill:0,d:0,lock:false}); nd++ });
    var nw=wl.filter(Boolean).length; fv.wk=null; fv.panel=""; fvTouch(); fvRenderPanel(); fvDraw();
    fvMsg(nw+" Wände und "+nd+" Türen übernommen. Bitte alles prüfen: Maße der Wände stimmen nur, wenn das Foto gerade von oben aufgenommen und der Maßstab richtig gesetzt ist.","ok");
  }
  function cancel(){ fv.wk=null; fv.panel="bg"; fvRenderPanel(); fvDraw() }
  function inp(id,lab,v,w){return '<label class="snap">'+lab+' <input type="text" id="'+id+'" inputmode="decimal" value="'+v+'" style="width:'+(w||70)+'px;min-height:38px;font-size:16px"></label>'}
  function chk(id,lab,on){return '<label class="snap"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'> '+lab+'</label>'}
  window.wkPanel=function(){
    var P=wk.p,r=fv.wk;
    return '<div class="edhelp"><b>Wände und Türen erkennen (Vorschlag):</b> Die App sucht in der Unterlage dunkle, gerade Linien und legt sie als Vorschlag in Magenta über den Plan. Türen werden an Lücken von 70 bis 130 cm vorgeschlagen. Nichts wird gezeichnet, bevor du „Übernehmen“ tippst. Am besten klappt es mit einem Scan oder einem Foto gerade von oben. Schräge Wände und Rundungen werden nicht erkannt.</div>'
      +'<div class="row">'+inp("wkLen","Mindestlänge (mm)",P.len,80)+inp("wkT","Strichdicke ab (mm)",P.t,70)+chk("wkPair","Doppellinien als Wand",P.pair)+chk("wkDoor","Türen an Lücken",P.door)+chk("wkRot","Schiefstellung ausgleichen",P.rot)+'</div>'
      +'<div class="row"><button type="button" class="primary" data-a="wkRun">Neu erkennen</button><button type="button" class="primary" data-a="wkApply"'+(r&&r.walls.length?'':' disabled')+'>Übernehmen</button><button type="button" data-a="wkCancel">Abbrechen</button></div>'
      +'<div class="help" id="fvMsg">'+esc(wk.msg||"")+(f_has()?' Es sind schon Wände gezeichnet, die erkannten kommen zusätzlich dazu.':'')+'</div>';
  };
  function f_has(){ return fv.f&&fv.f.walls&&fv.f.walls.length>0 }
  function readP(){
    var P=wk.p,l=num(g("wkLen")&&g("wkLen").value),t=num(g("wkT")&&g("wkT").value);
    if(l!==null&&l>=200&&l<=20000) P.len=l; if(t!==null&&t>=10&&t<=500) P.t=t;
    if(g("wkPair")) P.pair=g("wkPair").checked; if(g("wkDoor")) P.door=g("wkDoor").checked; if(g("wkRot")) P.rot=g("wkRot").checked;
  }
  window.wkPaint=function(x){
    var r=fv.wk; if(fv.panel!=="wk"||!r) return;
    x.save(); x.lineCap="butt";
    r.walls.forEach(function(w){ var a=fvScr(w.a),b=fvScr(w.b);
      x.strokeStyle="rgba(194,24,91,.35)"; x.lineWidth=Math.max(3,w.t*fv.s); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke();
      x.strokeStyle="#c2185b"; x.lineWidth=1.5; x.setLineDash([6,4]); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke(); x.setLineDash([]);
      x.fillStyle="#c2185b"; x.beginPath(); x.arc(a.x,a.y,3,0,7); x.arc(b.x,b.y,3,0,7); x.fill() });
    r.doors.forEach(function(d){ var w=r.walls[d.wi]; if(!w) return; var L=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)||1,ux=(w.b.x-w.a.x)/L,uy=(w.b.y-w.a.y)/L,
      p=fvScr({x:w.a.x+ux*d.pos,y:w.a.y+uy*d.pos}),q=fvScr({x:w.a.x+ux*(d.pos+d.w),y:w.a.y+uy*(d.pos+d.w)});
      x.strokeStyle="#1b8a3a"; x.lineWidth=Math.max(5,w.t*fv.s+4); x.beginPath(); x.moveTo(p.x,p.y); x.lineTo(q.x,q.y); x.stroke() });
    x.restore();
  };
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("#fvPanel [data-a^=wk]"),a=b&&b.getAttribute("data-a");
    if(a==="wkRun"){ readP(); open() } else if(a==="wkApply") apply(); else if(a==="wkCancel") cancel();
    else if(a==="wkOpen") open();
  });
  window.wkOpen=open; window.wkRun=run;
})();
