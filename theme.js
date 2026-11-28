/* © 2026 Alexander Paulus. Alle Rechte vorbehalten. Entwickler und alleiniger Urheber: Alexander Paulus. */
// Design-Auswahl: setzt data-design am <html> (a = Klar, b = Fokus, c = Ruhig). Wird vor dem ersten Zeichnen geladen.
(function(){
  var KEY="baulog_design", OK={a:1,b:1,c:1};
  function get(){ try{ var v=localStorage.getItem(KEY); return OK[v]?v:"a"; }catch(e){ return "a"; } }
  function apply(v){ document.documentElement.setAttribute("data-design",v); }
  apply(get());
  document.addEventListener("DOMContentLoaded",function(){
    var sel=document.getElementById("designSel"); if(!sel) return;
    sel.value=get();
    sel.addEventListener("change",function(){
      var v=OK[sel.value]?sel.value:"a";
      try{ localStorage.setItem(KEY,v); }catch(e){}
      apply(v);
    });
  });
})();
