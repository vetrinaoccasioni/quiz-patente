// Rendering della pagina «Le affermazioni vere» di Quiz Patente B.
// Legge window.QUIZ_AFFERMAZIONI (dati generati dalla nostra banca domande)
// e costruisce l'elenco per argomento.
(function () {
  "use strict";
  var ARGOMENTI = window.QUIZ_ARGOMENTI || [];
  var AFFERMAZIONI = window.QUIZ_AFFERMAZIONI || {};
  var box = document.getElementById("elenco-affermazioni");
  var elTotale = document.getElementById("totale-affermazioni");
  if (!box) return;

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var totale = 0;
  var html = "";
  ARGOMENTI.forEach(function (nome, i) {
    var n = i + 1;
    var lista = AFFERMAZIONI[n] || AFFERMAZIONI[String(n)] || [];
    totale += lista.length;
    html += "<h2>" + n + ". " + esc(nome) + ' <span class="nota">(' + lista.length + " affermazioni)</span></h2>";
    html += '<ul class="elenco-affermazioni">';
    lista.forEach(function (t) { html += "<li>" + esc(t) + "</li>"; });
    html += "</ul>";
  });
  box.innerHTML = html;
  if (elTotale) elTotale.textContent = totale;
})();
