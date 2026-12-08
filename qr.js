"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 7.5: Eigener QR-Code-Erzeuger (Byte-Modus, Fehlerkorrektur M, Version 1 bis 9, bis 180 Zeichen). Keine externe Bibliothek, keine Netzabfrage.
   window.qrMatrix(text) → Array aus Zeilen mit true/false (dunkel), window.qrDraw(ctx,text,x,y,size). */
(function(){
  var ECC=[0,10,16,26,18,24,16,18,22,22,26], BLK=[0,1,1,1,2,2,4,4,4,5,5];
  var EXP=[],LOG=[]; (function(){ var x=1; for(var i=0;i<255;i++){ EXP[i]=x; LOG[x]=i; x<<=1; if(x&256) x^=0x11d } for(i=255;i<512;i++) EXP[i]=EXP[i-255] })();
  function mul(a,b){ return a&&b?EXP[LOG[a]+LOG[b]]:0 }
  function rsGen(n){ var g=[1]; for(var i=0;i<n;i++){ var h=g.concat([0]); for(var j=0;j<g.length;j++){ h[j+1]^=mul(g[j],EXP[i]) } g=h } return g }
  function rsRem(data,n){ var g=rsGen(n), r=[]; for(var i=0;i<n;i++) r.push(0);
    data.forEach(function(b){ var f=b^r.shift(); r.push(0); for(var i=0;i<n;i++) r[i]^=mul(g[i+1],f) }); return r }
  function rawModules(v){ var r=(16*v+128)*v+64; if(v>=2){ var a=Math.floor(v/7)+2; r-=(25*a-10)*a-55; if(v>=7) r-=36 } return r }
  function dataCap(v){ return Math.floor(rawModules(v)/8)-ECC[v]*BLK[v] }
  function utf8(s){ return unescape(encodeURIComponent(s)).split("").map(function(c){ return c.charCodeAt(0) }) }
  function build(text){
    var bytes=utf8(text), v=1; while(v<=9&&dataCap(v)<bytes.length+2) v++; if(v>9) throw new Error("Text zu lang für den QR-Code");
    var bits=[]; function put(val,len){ for(var i=len-1;i>=0;i--) bits.push((val>>>i)&1) }
    put(4,4); put(bytes.length,8); bytes.forEach(function(b){ put(b,8) });
    var cap=dataCap(v)*8; put(0,Math.min(4,cap-bits.length)); while(bits.length%8) bits.push(0);
    for(var pad=0xEC;bits.length<cap;pad^=0xEC^0x11) put(pad,8);
    var data=[]; for(var i=0;i<bits.length;i+=8){ var b=0; for(var j=0;j<8;j++) b=(b<<1)|bits[i+j]; data.push(b) }
    var nb=BLK[v], ne=ECC[v], raw=Math.floor(rawModules(v)/8), sb=nb-raw%nb, sl=Math.floor(raw/nb), blocks=[], k=0;
    for(i=0;i<nb;i++){ var len=sl-ne+(i<sb?0:1), d=data.slice(k,k+len); k+=len; var e=rsRem(d,ne); if(i<sb) d.push(null); blocks.push({d:d,e:e}) }
    var out=[]; for(i=0;i<blocks[nb-1].d.length;i++) blocks.forEach(function(bl,j){ if(i!==sl-ne||j>=sb) out.push(bl.d[i]) });
    for(i=0;i<ne;i++) blocks.forEach(function(bl){ out.push(bl.e[i]) });
    out=out.filter(function(x){ return x!==null&&x!==undefined });
    var size=v*4+17, M=[],F=[]; for(i=0;i<size;i++){ M.push(new Array(size).fill(false)); F.push(new Array(size).fill(false)) }
    function setF(x,y,dark){ if(x<0||y<0||x>=size||y>=size) return; M[y][x]=dark; F[y][x]=true }
    for(i=0;i<size;i++){ setF(6,i,i%2===0); setF(i,6,i%2===0) }
    [[3,3],[size-4,3],[3,size-4]].forEach(function(c){ for(var dy=-4;dy<=4;dy++) for(var dx=-4;dx<=4;dx++){ var d=Math.max(Math.abs(dx),Math.abs(dy)); setF(c[0]+dx,c[1]+dy,d!==2&&d!==4) } });
    if(v>=2){ var n=Math.floor(v/7)+2, st=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2, pos=[6]; for(var p=size-7;pos.length<n;p-=st) pos.splice(1,0,p);
      pos.forEach(function(cy,a){ pos.forEach(function(cx,b){ if((a===0&&b===0)||(a===0&&b===n-1)||(a===n-1&&b===0)) return; for(var dy=-2;dy<=2;dy++) for(var dx=-2;dx<=2;dx++) setF(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1) }) }) }
    if(v>=7){ var rem=v; for(i=0;i<12;i++) rem=(rem<<1)^((rem>>>11)*0x1F25); var vb=(v<<12)|rem;
      for(i=0;i<18;i++){ var bit=((vb>>>i)&1)===1, a=size-11+i%3, b2=Math.floor(i/3); setF(a,b2,bit); setF(b2,a,bit) } }
    function fmt(mask){ var d=(0<<3)|mask, r=d; for(var i=0;i<10;i++) r=(r<<1)^((r>>>9)*0x537); var bits2=((d<<10)|r)^0x5412;
      function g(i){ return ((bits2>>>i)&1)===1 }
      for(i=0;i<=5;i++) setF(8,i,g(i)); setF(8,7,g(6)); setF(8,8,g(7)); setF(7,8,g(8)); for(i=9;i<15;i++) setF(14-i,8,g(i));
      for(i=0;i<8;i++) setF(size-1-i,8,g(i)); for(i=8;i<15;i++) setF(8,size-15+i,g(i)); setF(8,size-8,true) }
    fmt(0);
    var idx=0; for(var right=size-1;right>=1;right-=2){ if(right===6) right=5; for(var vert=0;vert<size;vert++) for(var j2=0;j2<2;j2++){ var x=right-j2, up=((right+1)&2)===0, y=up?size-1-vert:vert;
      if(!F[y][x]&&idx<out.length*8){ M[y][x]=((out[idx>>>3]>>>(7-(idx&7)))&1)===1; idx++ } } }
    function mask(m){ for(var y=0;y<size;y++) for(var x=0;x<size;x++){ var inv; switch(m){ case 0:inv=(x+y)%2===0;break; case 1:inv=y%2===0;break; case 2:inv=x%3===0;break; case 3:inv=(x+y)%3===0;break;
      case 4:inv=(Math.floor(x/3)+Math.floor(y/2))%2===0;break; case 5:inv=x*y%2+x*y%3===0;break; case 6:inv=(x*y%2+x*y%3)%2===0;break; default:inv=((x+y)%2+x*y%3)%2===0 } if(inv&&!F[y][x]) M[y][x]=!M[y][x] } }
    function pen(){ var r=0, i2, j3;
      for(var pass=0;pass<2;pass++){ for(i2=0;i2<size;i2++){ var run=1, hist=[0,0,0,0,0,0,0], col=pass?M[0][i2]:M[i2][0];
        for(j3=1;j3<size;j3++){ var c=pass?M[j3][i2]:M[i2][j3]; if(c===col){ run++; if(run===5) r+=3; else if(run>5) r++ } else { col=c; run=1 } } } }
      for(i2=0;i2<size-1;i2++) for(j3=0;j3<size-1;j3++){ var c0=M[i2][j3]; if(c0===M[i2][j3+1]&&c0===M[i2+1][j3]&&c0===M[i2+1][j3+1]) r+=3 }
      var pat=[true,false,true,true,true,false,true,false,false,false,false], pat2=pat.slice().reverse();
      function cnt(get){ var t=0; for(var a=0;a<size;a++) for(var b=0;b<=size-11;b++){ var m1=true,m2=true; for(var q=0;q<11;q++){ var val=get(a,b+q); if(val!==pat[q]) m1=false; if(val!==pat2[q]) m2=false; if(!m1&&!m2) break } if(m1) t++; if(m2) t++ } return t }
      r+=40*(cnt(function(a,b){ return M[a][b] })+cnt(function(a,b){ return M[b][a] }));
      var dark=0; M.forEach(function(row){ row.forEach(function(c){ if(c) dark++ }) }); var tot=size*size, k2=Math.ceil(Math.abs(dark*20-tot*10)/tot)-1; r+=k2*10; return r }
    var best=0, bp=1e9; for(var m=0;m<8;m++){ mask(m); fmt(m); var pe=pen(); if(pe<bp){ bp=pe; best=m } mask(m) }
    mask(best); fmt(best); return M;
  }
  window.qrMatrix=build;
  window.qrDraw=function(ctx,text,x,y,size){ var M=build(text), n=M.length, q=4, cell=size/(n+2*q); ctx.fillStyle="#fff"; ctx.fillRect(x,y,size,size); ctx.fillStyle="#000";
    for(var r=0;r<n;r++) for(var c=0;c<n;c++) if(M[r][c]) ctx.fillRect(x+(c+q)*cell,y+(r+q)*cell,Math.ceil(cell),Math.ceil(cell)) };
})();
