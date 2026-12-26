"use strict";
/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
/* BauLog 10.17: Gestaltung. Eine Hauptfarbe, Kopf in einer Zeile mit einer Statusanzeige, gegliederte Leiste, „Mehr“ als Kacheln, „Heute“ im neuen Stil.
   Ändert keine Daten; alle bisherigen Knöpfe bleiben erhalten und werden nur anders angeordnet.
   Symbole aus Lucide (ISC-Lizenz, https://lucide.dev). */
(function(){
  var IC={"camera": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\" /> <circle cx=\"12\" cy=\"13\" r=\"3\" />", "mic": "<path d=\"M12 19v3\" /> <path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" /> <rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\" />", "timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\" /> <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\" /> <circle cx=\"12\" cy=\"14\" r=\"8\" />", "square": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" />", "check": "<path d=\"M20 6 9 17l-5-5\" />", "moon": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\" />", "triangle-alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\" /> <path d=\"M12 9v4\" /> <path d=\"M12 17h.01\" />", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />", "calendar": "<path d=\"M8 2v3\" /> <path d=\"M16 2v3\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" /> <path d=\"M3 9h18\" />", "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /> <path d=\"M14 2v5a1 1 0 0 0 1 1h5\" /> <path d=\"M10 9H8\" /> <path d=\"M16 13H8\" /> <path d=\"M16 17H8\" />", "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />", "send": "<path d=\"M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z\" /> <path d=\"M20.7 3.3 9.34 14.66\" />", "message-square": "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\" />", "history": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" /> <path d=\"M3 3v5h5\" /> <path d=\"M12 7v5l4 2\" />", "search": "<path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" />", "chart-column": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"M18 17V9\" /> <path d=\"M13 17V5\" /> <path d=\"M8 17v-3\" />", "wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z\" />", "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />", "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />", "map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\" /> <path d=\"M15 5.764v15\" /> <path d=\"M9 3.236v15\" />", "layout-panel-left": "<rect width=\"7\" height=\"18\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" />", "briefcase": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\" /> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\" />", "notebook-pen": "<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\" /> <path d=\"M2 6h4\" /> <path d=\"M2 10h4\" /> <path d=\"M2 14h4\" /> <path d=\"M2 18h4\" /> <path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\" />", "radio": "<path d=\"M16.247 7.761a6 6 0 0 1 0 8.478\" /> <path d=\"M19.075 4.933a10 10 0 0 1 0 14.134\" /> <path d=\"M4.925 19.067a10 10 0 0 1 0-14.134\" /> <path d=\"M7.753 16.239a6 6 0 0 1 0-8.478\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />", "app-window": "<rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\" /> <path d=\"M14 4v4\" /> <path d=\"M18 4v4\" /> <path d=\"M2 8h20\" />", "info": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 16v-4\" /> <path d=\"M12 8h.01\" />", "phone": "<path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\" />", "image": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /> <circle cx=\"9\" cy=\"9\" r=\"2\" /> <path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" />", "video": "<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\" /> <rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\" />", "ruler": "<path d=\"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z\" /> <path d=\"m14.5 12.5 2-2\" /> <path d=\"m11.5 9.5 2-2\" /> <path d=\"m8.5 6.5 2-2\" /> <path d=\"m17.5 15.5 2-2\" />", "text-quote": "<path d=\"M17 5H3\" /> <path d=\"M21 12H8\" /> <path d=\"M21 19H8\" /> <path d=\"M3 12v7\" />", "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"19\" cy=\"12\" r=\"1\" /> <circle cx=\"5\" cy=\"12\" r=\"1\" />", "chevron-right": "<path d=\"m9 18 6-6-6-6\" />", "package-check": "<path d=\"M12 22V12\" /> <path d=\"m16 17 2 2 4-4\" /> <path d=\"M21 11.127V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.32-.753\" /> <path d=\"M3.29 7 12 12l8.71-5\" /> <path d=\"m7.5 4.27 8.997 5.148\" />", "arrow-left": "<path d=\"m12 19-7-7 7-7\" /> <path d=\"M19 12H5\" />", "plus": "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />"};
  window.dzIcon=function(n,s){ return '<svg class="dzi" viewBox="0 0 24 24" width="'+(s||24)+'" height="'+(s||24)+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[n]||"")+'</svg>' };
  var D='html[data-design="d"] ', head=document.querySelector("header .wrap"), rail=document.getElementById("rail");
  if(!head||!rail) return;
  var css=document.createElement("style");
  css.textContent=D+'body{--accent:#0B4FD6}'
  /* Lesbarkeit: Apple-Systemschrift, Grundgröße 16, nichts unter 14, ruhiger Zeilenabstand, dunkleres Grau, keine Versalien, Zahlen gleich breit */
  +D+'body{--muted:#4B5768;--ink:#0F172A;line-height:1.45;font-variant-numeric:tabular-nums}'
  /* größere Schrift braucht Platz: Werkzeugzeilen dürfen umbrechen, nichts wird abgeschnitten */
  +'@media (max-width:699px){'+D+'.edtop{flex-wrap:wrap!important;row-gap:8px;height:auto!important}'+D+'.edtop>strong{min-width:60%}}'
  +D+'small{font-size:14px}'+D+'body :is(input:not([type=checkbox]):not([type=radio]),select,textarea){font-size:16px}'
  +D+'.snrow small{opacity:1!important}'+D+'body :not(svg):not(svg *){text-transform:none!important;letter-spacing:0!important}'
  +D+'body :is(h1,h2,h3){line-height:1.25;text-wrap:balance}'+D+'body ::placeholder{color:#5B6678;opacity:1}'
  +D+'body header .wrap{padding-right:8px!important}'+D+'header .wrap>.row{flex:0 1 auto!important}'
  /* Kopf: eine Zeile */
  +D+'body header h1{display:none!important}'+D+'header .wrap{flex-wrap:nowrap!important;align-items:center;min-height:55px;height:55px;padding-top:0!important;padding-bottom:0!important;position:relative}'
  +D+'header .wrap>.row{min-width:0;margin:0}'+D+'header #projBtn{max-width:100%;min-height:48px;font-size:16px;font-weight:700;border:0;background:none;box-shadow:none}'
  +D+'body header .wrap #v6pills{position:absolute!important;right:8px;top:100%;width:1px;height:1px;overflow:hidden;visibility:hidden;margin:0!important}'
  +'#dzSt{flex:none;margin-left:auto;display:flex;align-items:center;justify-content:center;gap:6px;min-width:64px;min-height:48px;border:0;border-radius:12px;background:#E5F4EA;color:#146C36;font:700 16px system-ui;padding:0 12px}#dzSt.warn{background:#FDF0DA;color:#8A4B00}#dzSt.bad{background:#FCE9E7;color:#B3261E}'
  +'#dzPanel{position:fixed;right:8px;top:calc(60px + env(safe-area-inset-top));width:min(420px,calc(100vw - 16px));max-height:70vh;overflow:auto;z-index:70;background:var(--surface,#fff);border:1px solid #D5DCE6;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:8px}#dzPanel[hidden]{display:none}'
  +'#dzPanel button{display:block;width:100%;min-height:48px;height:auto;text-align:left;white-space:normal;margin:0 0 6px;padding:10px 12px;border-radius:12px;border:1px solid #D5DCE6;background:var(--surface,#fff);font-size:16px}#dzPanel button.warn{background:#FDF0DA;border-color:#FDF0DA;color:#8A4B00}#dzPanel button.bad{background:#FCE9E7;border-color:#FCE9E7;color:#B3261E}'
  +D+'#stDot{opacity:0!important;pointer-events:none!important}'+D+'main #alerts{display:none!important}'
  +D+'body #toast{top:calc(4px + env(safe-area-inset-top))!important;bottom:auto!important}'
  /* Leiste */
  +'.dz-sep{display:none}'
  +'@media (min-width:700px){'+D+'{--rail:104px}'+D+'body:not(:has(#planView:not([hidden]),#editor:not([hidden]))){--rail:104px}'+D+'body #rail#rail{width:104px!important;background:#0F172A!important;overflow-y:auto;gap:2px!important}'
    +D+'body #rail#rail>button{width:96px!important;min-height:56px!important;height:56px;flex:none;margin-left:auto;margin-right:auto;font-size:14px!important;border-radius:12px}'
    +D+'body #rail#rail>button span{font-size:14px!important;letter-spacing:0!important}'
    +D+'body #rail#rail>button[aria-current=page]{background:#0B4FD6!important;color:#fff!important}'
    +D+'body #rail .dz-sep{display:block;order:6;flex:none;width:88px;margin:4px auto 2px;padding-top:6px;border-top:1px solid #33405A;text-align:center;color:#94A3B8;font:600 14px system-ui}'
    +['navStart','navHome','tasksBtn','plansBtn','floorBtn','','navProj','schedBtn','notesBtn','dokBtn','navSend'].map(function(id,i){ return id?D+'body #rail#rail>#'+id+'#'+id+'{order:'+(i+1)+'!important}':'' }).join("")
    +D+'body #rail#rail>#navMore#navMore{order:20!important;margin-top:auto}}'
  +'@media (min-width:700px) and (max-height:790px){'+D+'#rail .v6logo{display:none!important}}'
  +'@media (max-width:699px){'+D+'body #rail#rail{background:#fff!important;border-top:1px solid #D5DCE6}'
    +D+'body #rail#rail>button{color:#4B5768!important;min-height:56px!important;background:transparent!important;box-shadow:none!important}'
    +D+'body #rail#rail>button span,'+D+'body #rail#rail>button{font-size:14px!important}'
    +D+'body #rail#rail>button[aria-current=page]{color:#0B4FD6!important;font-weight:700}}'
  /* „Mehr“ als Kacheln */
  +D+'body #v6more#v6more.dz-grid:not([hidden]){display:grid!important;grid-template-columns:repeat(3,1fr);gap:8px;align-content:start;padding:12px;overflow:auto;background:#F2F4F7;border:1px solid #D5DCE6;border-radius:14px;width:440px;max-width:calc(100vw - 16px);max-height:calc(100vh - 140px)!important}'
  +'#v6more.dz-grid .a9head,#v6more.dz-grid .sep{display:none}#v6more .dz-h{grid-column:1/-1;font:700 14px system-ui;color:#4B5768;padding:4px 4px 0}'
  +D+'#v6more.dz-grid>button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:84px;height:auto;width:auto;margin:0;padding:6px;border:1px solid #D5DCE6;border-radius:12px;background:#fff;color:#0F172A;font:700 14px system-ui;text-align:center;white-space:normal;overflow-wrap:anywhere}'
  +'#v6more.dz-grid>button::before,#v6more.dz-grid>button::after{display:none!important}'
  +'@media (max-width:699px){'+D+'body #v6more#v6more.dz-grid{left:8px!important;right:8px!important;width:auto}}'
  /* Heute */
  +D+'#jt .jtc{border:1px solid #D5DCE6;border-radius:14px;padding:16px}'+D+'#jt .jtk{text-transform:none;letter-spacing:0;font-size:14px;color:#4B5768;opacity:1}'+D+'#jt h2{font-size:26px}'
  +D+'#jt .jtg small{font-size:14px;color:#4B5768;opacity:1}'+D+'#jt .jtg.da .jtx{border-color:#0F172A;color:#0F172A}'+D+'#jt .jtg.on .jtx{background:#146C36;border-color:#146C36}'
  +D+'#jt .jtbig{min-height:56px;font-size:20px;display:flex;align-items:center;justify-content:center;gap:8px}'
  +D+'#jt .jtq{display:flex;gap:8px}'+D+'#jt .jtq button{flex:1 1 0;width:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:68px;margin:0;font-size:14px;font-weight:700;border-radius:12px}'
  +D+'#jt .jtzt{border:1px solid #D5DCE6!important;color:#0F172A!important}'+D+'#jt .jtzt.run{background:#0F172A!important;color:#fff!important}'
  +D+'#jt .jtn{background:#fff;border:1px solid #D5DCE6;border-radius:14px;padding:12px 16px 16px;margin-top:8px}'+D+'#jt .jtn .jtq{margin-top:8px}'
  +D+'#jt .jtl{border-radius:14px}'+D+'#jt .jtl span:last-child{font-size:14px;opacity:1;color:#4B5768}'
  +D+'#jt .jtfa{background:#fff!important;color:#0F172A!important;border:1px solid #D5DCE6!important;display:flex;align-items:center;justify-content:center;gap:8px}'
  +D+'#wk8 input[type=checkbox]{width:48px!important;height:48px!important;flex:none}'+D+'#wk8 button{min-height:48px!important;min-width:56px}'+D+'#wk8 .wk8r{min-height:56px}'
  +'@media (min-width:1000px){'+D+'body[data-v6] #startView:has(>#jt:not([hidden])):not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;align-items:start;align-content:start}'
    +D+'#startView:has(>#jt:not([hidden]))>*{grid-column:1/-1;min-width:0}'+D+'#startView:has(>#jt:not([hidden]))>#jt{grid-column:1;grid-row:1;max-width:none}'+D+'#startView:has(>#jt:not([hidden]))>#wk8{grid-column:2;grid-row:1;margin-top:0}}';
  [["schedBtn","calendar"],["notesBtn","file-text"],["dokBtn","folder"]].forEach(function(x){ var u='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+IC[x[1]]+'</svg>')+'")'; css.textContent+=D+'body #rail #'+x[0]+'#'+x[0]+'::before{-webkit-mask-image:'+u+'!important;mask-image:'+u+'!important}' });
  /* Fotos: Raumzeile zum Wischen, Bilder oben, unten ein Hauptknopf */
  var F=D+'body[data-v6=fotos] ';
  function maske(n){ return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+IC[n]+'</svg>')+'")' }
  function sym(sel,n,s){ return sel+'::before{content:""!important;display:inline-block!important;flex:none;width:'+(s||24)+'px!important;height:'+(s||24)+'px!important;background:currentColor!important;-webkit-mask:'+maske(n)+' center/contain no-repeat!important;mask:'+maske(n)+' center/contain no-repeat!important;margin:0!important}' }
  css.textContent+=F+'main>*{min-width:0}'+F+'main .hint,'+F+'.v6addtile{display:none!important}'
  +F+'#chips{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;gap:8px!important;padding:2px 0 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}'
  +F+'#chips::-webkit-scrollbar{display:none}'+F+'#chips .v6grp,'+F+'#chips .gc{display:contents!important}'+F+'#chips .gl{display:none!important}'
  +F+'#chips .chip{flex:none!important;width:auto!important;min-width:56px;height:48px;min-height:48px;margin:0!important;padding:0 14px;white-space:nowrap;border-radius:12px;border:1.5px solid #D5DCE6;background:#fff;color:#0F172A;font-size:16px;font-weight:700}'
  +F+'#chips .chip[aria-pressed=true]{background:#0F172A;border-color:#0F172A;color:#fff}'
  +F+'#chips .num .chip{font-size:0!important}'+F+'#chips .num .chip::after{content:attr(data-loc);font-size:16px}'
  +F+'#list{display:flex;flex-wrap:wrap;align-items:center;column-gap:8px}'+F+'#list>*{order:3;width:100%}'
  +F+'#list>.v6head{order:1;width:auto;flex:1;display:flex;align-items:center;gap:8px;margin:0}'+F+'.v6head h2{display:none}'
  +F+'.v6head .pill{background:none;border:0;padding:0;font-size:20px;font-weight:700;color:#0F172A;margin-right:auto}'
  +F+'.v6head .v6seg{background:none;border:0;padding:0}'+F+'.v6seg button[aria-pressed=true]{display:none}'
  +F+'#list button.mf-tog,'+F+'#fbBtn,'+F+'.v6seg button{width:auto;min-height:48px;margin:0!important;padding:0 8px;border:0!important;background:none!important;box-shadow:none!important;color:#0B4FD6!important;font-size:16px;font-weight:700}'
  +F+'#list>button.mf-tog,'+F+'#list>#fbBtn{order:2}'
  +'@media (max-width:699px){'+F+'#fbBtn{display:none}}'
  +F+'#list .photos{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}'+'@media (min-width:700px){'+F+'#list .photos{grid-template-columns:repeat(4,1fr)}}'
  +F+'#list .ph{border-radius:12px}'+F+'#list .v6cap,'+F+'#list .nb{font-size:14px}'
  /* Dock */
  +F+'.bar{background:#fff!important;border-top:1px solid #D5DCE6;padding-top:8px;padding-bottom:8px}'+'@media (max-width:699px){'+F+'.bar{padding-bottom:calc(71px + env(safe-area-inset-bottom))!important}}'
  +F+'#nbFab,'+F+'#qkH,'+D+'body[data-v6=fotos][data-v6room=room] #list .v6cap{display:none!important}'
  +F+'.bar .noteRow{display:flex;gap:8px;align-items:center;margin:0 0 8px}'+F+'.bar .noteRow input{flex:1;min-width:0;height:48px;border-radius:12px}'
  +F+'.bar .noteRow button{flex:none;width:56px;height:48px;min-height:48px;padding:0;font-size:0!important;border-radius:12px;display:flex;align-items:center;justify-content:center;margin:0}'
  +F+'.bar .noteRow button[hidden]{display:none}'+F+'.bar #noteDict.on{background:#B3261E!important;border-color:#B3261E!important;color:#fff!important}'
  +sym(F+'.bar .noteRow #noteDict','mic')+sym(F+'.bar .noteRow [data-tbb]','text-quote')
  +F+'.bar .in{display:flex!important;gap:8px;align-items:stretch}'
  +F+'.bar .in>label,'+F+'.bar .in>button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;height:56px;margin:0;border-radius:12px;font-weight:700;font-size:16px;white-space:nowrap;flex:none;width:auto;padding:0 14px}'
  +F+'.bar .in>label.shoot{flex:1 1 auto;background:#0B4FD6!important;border-color:#0B4FD6!important;color:#fff!important;font-size:20px}'
  +sym(F+'.bar .in>label.shoot','camera')+sym(F+'.bar .in>label[for=lib]','image')+sym(F+'.bar .in>#liveBtn','video')+sym(F+'.bar .in>#mzBtn','ruler')+sym(F+'.bar .in>#dzFm','ellipsis')
  +'#dzFm{display:none}'+F+'#dzFm{display:flex;background:#fff;border:1.5px solid #D5DCE6;color:#0F172A;width:56px!important;padding:0!important}'
  +'@media (max-width:699px){'+F+'.bar .in>#liveBtn,'+F+'.bar .in>#mzBtn{display:none!important}'+F+'.bar .in>label[for=lib]{width:56px;padding:0;font-size:0!important}}'
  +'@media (min-width:700px){'+F+'#dzFm{display:none}'+F+'.bar{display:flex;gap:8px;align-items:center}'+F+'.bar .noteRow{flex:1;margin:0;min-width:240px}'+F+'.bar .in{flex:none;margin:0;width:auto}}'
  +'#dzFmenu{position:fixed;right:8px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:60;width:260px;background:#fff;border:1px solid #D5DCE6;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:8px}#dzFmenu[hidden]{display:none}#dzFmenu button{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;margin:0;border:0;background:none;font-size:16px;font-weight:700;color:#0F172A;text-align:left}'
  /* Geräte */
  +'#s3X.s3-dz .s3-tree,#s3X.s3-dz .s3-toggle{display:none!important}#s3X.s3-dz .s3-wrap{grid-template-columns:minmax(0,1fr)!important}'
  +'.dz-dev{padding-bottom:88px}.dz-gh{display:flex;gap:12px;align-items:center;margin-bottom:12px}.dz-gh h1{margin:0}'+D+'.dz-gh h1{display:block!important;font-size:26px!important;margin:0}'+'.dz-gh p{margin:0;color:#4B5768;font-size:14px}'
  +'.dz-gh .dz-back{flex:none;width:48px;height:48px;min-height:48px;padding:0;border:1px solid #D5DCE6;border-radius:12px;background:#fff;color:#0F172A;display:flex;align-items:center;justify-content:center}'
  +'.dz-room{break-inside:avoid;margin-bottom:12px}.dz-room h3{margin:0 0 4px 4px;font-size:14px;color:#4B5768}'
  +'.dz-g{display:flex;align-items:stretch;background:#fff;border:1px solid #D5DCE6;border-radius:14px;margin-bottom:8px;min-height:68px}'
  +D+'.dz-g>button{border:0;background:none;box-shadow:none;margin:0;min-height:64px;color:#0F172A}'
  +D+'.dz-g>.dz-x{flex:none;width:72px;padding:0;display:flex;align-items:center;justify-content:center}.dz-x i{width:48px;height:48px;border-radius:12px;border:2px solid #7B8798;display:flex;align-items:center;justify-content:center}.dz-g.da i{border-color:#0F172A}.dz-g.ok i{background:#146C36;border-color:#146C36;color:#fff}'
  +D+'.dz-g>.dz-t{flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:8px 12px 8px 0;white-space:normal}.dz-t span{min-width:0;overflow-wrap:anywhere}.dz-t b{display:block;font-size:16px;font-weight:700}.dz-t small{display:block;color:#4B5768;font-weight:400}.dz-t small.w{color:#8A4B00;font-weight:700}.dz-t svg{flex:none;color:#7B8798}'
  +'.dz-gbar{position:fixed;left:0;right:0;bottom:calc(69px + env(safe-area-inset-bottom));z-index:20;display:flex;gap:8px;padding:8px 12px;background:#fff;border-top:1px solid #D5DCE6}'
  +D+'.dz-gbar .dz-plus{flex:1;min-height:56px;border:0;border-radius:12px;background:#0B4FD6;color:#fff;font-size:20px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:8px;margin:0}'
  +'.dz-more{position:relative;flex:none}.dz-more summary{list-style:none;width:56px;height:56px;border:1.5px solid #D5DCE6;border-radius:12px;display:flex;align-items:center;justify-content:center;cursor:pointer}.dz-more summary::-webkit-details-marker{display:none}'
  +'.dz-more>div{position:absolute;right:0;bottom:64px;width:270px;background:#fff;border:1px solid #D5DCE6;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:8px}'+D+'.dz-more .dz-mi{display:block;width:100%;min-height:52px;margin:0;border:0;background:none;text-align:left;font-size:16px;font-weight:700;color:#0F172A}'
  +'@media (min-width:700px){.dz-dev{padding-bottom:0;position:relative}.dz-gh{min-height:56px;padding-right:300px}.dz-gbar{position:absolute;left:auto;right:0;top:0;bottom:auto;width:290px;padding:0;border:0;background:none}.dz-more>div{bottom:auto;top:64px}.dz-rooms{columns:2;column-gap:16px}}';
  document.head.appendChild(css);

  /* Fotos: „…“ für Live-Kamera, Messen und Fotobuch (Handy) */
  var inn=document.querySelector(".bar .in");
  if(inn){
    var fm=document.createElement("button"); fm.type="button"; fm.id="dzFm"; fm.setAttribute("aria-label","Weitere Aufnahme-Funktionen"); inn.appendChild(fm);
    var fmn=document.createElement("div"); fmn.id="dzFmenu"; fmn.hidden=true; document.body.appendChild(fmn);
    fm.addEventListener("click",function(e){ e.stopPropagation(); fmn.hidden=!fmn.hidden;
      fmn.innerHTML=[["live","video","Live-Kamera"],["mz","ruler","Messen"],["fb","file-text","Fotobuch"]].map(function(x){ return '<button type="button" data-f="'+x[0]+'">'+dzIcon(x[1],24)+x[2]+'</button>' }).join("") });
    fmn.addEventListener("click",function(e){ e.stopPropagation(); var b=e.target.closest("button"); if(!b) return; var f=b.getAttribute("data-f"); fmn.hidden=true;
      if(f==="live") document.getElementById("liveBtn").click();
      else if(f==="mz"){ var c=document.getElementById("mzCam"); if(c) c.click() }
      else { var k=document.getElementById("fbBtn"); if(k) k.click(); else toast("Für das Fotobuch braucht es mindestens 2 Fotos.") } });
    document.addEventListener("click",function(){ fmn.hidden=true });
  }
  /* die gewählte Raum-Kachel in Sicht bringen */
  var zuletzt="";
  setInterval(function(){ var c=document.getElementById("chips"), a=c&&c.querySelector(".chip[aria-pressed=true]"); if(!a||!c.offsetWidth) return; var k=S.project+"|"+a.getAttribute("data-loc")+"|"+c.querySelectorAll(".chip").length; if(k===zuletzt) return; zuletzt=k;
    var d=a.getBoundingClientRect().left-c.getBoundingClientRect().left; if(d<0||d+a.offsetWidth>c.clientWidth) c.scrollLeft+=d-8 },500);

  /* ---------- Statusanzeige ---------- */
  var st=document.createElement("button"); st.type="button"; st.id="dzSt"; st.setAttribute("aria-haspopup","true"); head.appendChild(st);
  var pan=document.createElement("div"); pan.id="dzPanel"; pan.hidden=true; document.body.appendChild(pan);
  var ziele=[];
  function sammeln(){
    var l=[];
    [].forEach.call(document.querySelectorAll("#v6pills>*"),function(e){ var t=e.textContent.trim(); if(t) l.push({t:t,k:e.classList.contains("p-bad")||e.classList.contains("p-off")?"bad":e.classList.contains("p-warn")?"warn":"",el:e}) });
    [].forEach.call(document.querySelectorAll("#alerts>*"),function(e){ var t=e.textContent.trim(); if(t&&!e.hidden) l.push({t:t,k:e.classList.contains("bad")?"bad":"warn",el:e.querySelector("button,a")}) });
    var d=document.getElementById("stDot"); if(d&&!d.hidden) l.push({t:"Speichern und Abgleich: Einzelheiten ansehen",k:/st-bad/.test(d.className)?"bad":"",el:d});
    return l;
  }
  function status(){
    var l=sammeln(), w=l.filter(function(x){ return x.k }), bad=w.some(function(x){ return x.k==="bad" });
    var h=w.length?dzIcon("triangle-alert",20)+w.length:dzIcon("check",20);
    if(st._h!==h){ st._h=h; st.innerHTML=h }
    st.className=w.length?(bad?"bad":"warn"):""; st.setAttribute("aria-label",w.length?w.length+" Hinweise":"Alles in Ordnung");
    if(!pan.hidden){ ziele=l; var p=l.map(function(x,i){ return '<button type="button" class="'+x.k+'" data-i="'+i+'">'+esc(x.t)+'</button>' }).join(""); if(pan._h!==p){ pan._h=p; pan.innerHTML=p } }
  }
  st.addEventListener("click",function(e){ e.stopPropagation(); pan.hidden=!pan.hidden; pan._h=null; status() });
  pan.addEventListener("click",function(e){ e.stopPropagation(); var b=e.target.closest("button"); if(!b) return; var x=ziele[+b.getAttribute("data-i")]; pan.hidden=true; if(x&&x.el) x.el.click() });
  document.addEventListener("click",function(){ pan.hidden=true });

  /* ---------- Leiste: Überschrift der zweiten Gruppe ---------- */
  var sep=document.createElement("div"); sep.className="dz-sep"; sep.textContent="Meeting"; rail.appendChild(sep);

  /* ---------- „Mehr“ als Kacheln ---------- */
  var GRUPPEN=[["Besprechung",["protBtn","notesBtn","schedBtn","dokBtn","navSend","navProj","chatBtn","vlBtn"]],["Werkzeuge",["floorBtn","plansBtn","dz-nb","dz-mp","searchBtn","calBtn","ovBtn","statBtn","a9tools"]],["Projekt und App",["projSetBtn","itBtn","a9profile","settingsBtn","lvBtn","wnBtn","netToggle","retryBtn"]]];
  var KURZ={protBtn:["Protokoll","file-text"],notesBtn:["Protokoll","file-text"],schedBtn:["Termine","calendar"],dokBtn:["Dokumente","folder"],navSend:["Senden","send"],navProj:["Projekte","users"],chatBtn:["Teams-Chat","message-square"],vlBtn:["Verlauf","history"],
    floorBtn:["Grundriss","layout-panel-left"],plansBtn:["Pläne","map"],"dz-nb":["Notizbuch","notebook-pen"],"dz-mp":["Mappe","briefcase"],searchBtn:["Suche","search"],calBtn:["Kalender","calendar"],ovBtn:["Übersicht","chart-column"],statBtn:["Statistik","chart-column"],a9tools:["Listen & Sprache","wrench"],
    projSetBtn:["Projekt-Angaben","info"],itBtn:["IT & Technik","wrench"],a9profile:["Mein Profil","user"],settingsBtn:["Einstellungen","settings"],lvBtn:["Live-Übersicht","radio"],wnBtn:["Neues Fenster","app-window"]};
  function kacheln(){
    var m=document.getElementById("v6more"); if(!m||m.hidden||m.querySelector(".dz-h")) return;
    m.classList.add("dz-grid");
    [["dz-nb","nbFab"],["dz-mp","mpPill"]].forEach(function(x){ if(!document.getElementById(x[1])) return; var b=document.createElement("button"); b.type="button"; b.setAttribute("role","menuitem"); b.setAttribute("data-v6m",x[1]); b.setAttribute("data-dz",x[0]); m.appendChild(b) });
    var btn=[].slice.call(m.querySelectorAll("button"));
    btn.forEach(function(b){ var id=b.getAttribute("data-dz")||b.getAttribute("data-v6m"), k=KURZ[id];
      var g=2; GRUPPEN.forEach(function(G,i){ if(G[1].indexOf(id)>=0) g=i }); b.style.order=g*100+1+Math.max(0,GRUPPEN[g][1].indexOf(id));
      b.innerHTML=dzIcon(k?k[1]:"info",26)+"<span>"+esc(k?k[0]:b.textContent.trim())+"</span>" });
    GRUPPEN.forEach(function(G,i){ if(!btn.some(function(b){ return Math.floor(b.style.order/100)===i&&getComputedStyle(b).display!=="none" })) return; var d=document.createElement("div"); d.className="dz-h"; d.textContent=G[0]; d.style.order=i*100; m.appendChild(d) });
  }
  new MutationObserver(function(){ kacheln() }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden"]});
  setInterval(function(){ if(!document.hidden) status() },1200); setTimeout(status,300);
})();
