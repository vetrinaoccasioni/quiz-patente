// Motore di Quiz Patente D — Autobus di Bisesi Gianluca.
// Modalità: allenamento per argomento, simulazione d'esame (30 domande,
// 20 minuti, massimo 3 errori), ripasso errori, progressi.
// Errori e progressi sono salvati SOLO in localStorage, sul dispositivo
// dell'utente: nessun dato viene inviato a server.
(function () {
  "use strict";

  var ARGOMENTI = window.QUIZ_ARGOMENTI || [];
  var DOMANDE = []
    .concat(window.QUIZ_DOMANDE || [])
    .concat(window.QUIZ_DOMANDE2 || [])
    .concat(window.QUIZ_DOMANDE3 || []);

  var CHIAVE_ERRORI = "quizpatente_errori_d";
  var CHIAVE_PROGRESSI = "quizpatente_progressi_d";

  function leggiJSON(chiave, vuoto) {
    try {
      var v = localStorage.getItem(chiave);
      return v ? JSON.parse(v) : vuoto;
    } catch (e) { return vuoto; }
  }
  function salvaJSON(chiave, valore) {
    try { localStorage.setItem(chiave, JSON.stringify(valore)); } catch (e) {}
  }

  // Errori: mappa testo domanda -> {a, q, v, s}
  function erroriSalvati() { return leggiJSON(CHIAVE_ERRORI, {}); }
  function registraErrore(d) {
    var e = erroriSalvati();
    e[d.q] = { a: d.a, q: d.q, v: d.v, s: d.s };
    salvaJSON(CHIAVE_ERRORI, e);
  }
  function rimuoviErrore(q) {
    var e = erroriSalvati();
    delete e[q];
    salvaJSON(CHIAVE_ERRORI, e);
  }

  // Progressi: {prove, risposte, giuste, perArg: {n: {tot, ok}}}
  function progressi() {
    return leggiJSON(CHIAVE_PROGRESSI, { prove: 0, risposte: 0, giuste: 0, perArg: {} });
  }
  function registraRisposta(d, giusta, fineProva) {
    var p = progressi();
    p.risposte += 1;
    if (giusta) p.giuste += 1;
    if (!p.perArg[d.a]) p.perArg[d.a] = { tot: 0, ok: 0 };
    p.perArg[d.a].tot += 1;
    if (giusta) p.perArg[d.a].ok += 1;
    if (fineProva) p.prove += 1;
    salvaJSON(CHIAVE_PROGRESSI, p);
  }

  function mescola(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---------- Riferimenti alla pagina ----------
  var elSchede = document.querySelectorAll(".schede-modalita .scheda");
  var pannelli = {
    argomenti: document.getElementById("pannello-argomenti"),
    esame: document.getElementById("pannello-esame"),
    errori: document.getElementById("pannello-errori"),
    progressi: document.getElementById("pannello-progressi")
  };
  var boxQuiz = document.getElementById("quiz-box");
  var elArgomenti = document.getElementById("griglia-argomenti");
  var elTotale = document.getElementById("totale-domande");
  if (elTotale) elTotale.textContent = DOMANDE.length;

  // ---------- Sessione corrente ----------
  var sessione = null; // {tipo, domande, indice, risposte:[{d, scelta, giusta}], timerId, secondi}

  function fermaTimer() {
    if (sessione && sessione.timerId) { clearInterval(sessione.timerId); sessione.timerId = null; }
  }

  function mostraPannello(nome) {
    fermaTimer();
    sessione = null;
    Object.keys(pannelli).forEach(function (k) {
      if (pannelli[k]) pannelli[k].style.display = (k === nome) ? "block" : "none";
    });
    elSchede.forEach(function (b) {
      b.classList.toggle("attiva", b.getAttribute("data-pannello") === nome);
    });
    if (boxQuiz) boxQuiz.style.display = "none";
    if (nome === "errori") aggiornaPannelloErrori();
    if (nome === "progressi") aggiornaPannelloProgressi();
    if (nome === "esame") aggiornaPannelloEsame();
  }

  elSchede.forEach(function (b) {
    b.addEventListener("click", function () { mostraPannello(b.getAttribute("data-pannello")); });
  });

  // ---------- Griglia argomenti ----------
  function domandePerArgomento(n) { return DOMANDE.filter(function (d) { return d.a === n; }); }

  if (elArgomenti) {
    var html = "";
    ARGOMENTI.forEach(function (nome, i) {
      var n = i + 1;
      html += '<div class="carta-argomento">' +
        '<span class="num-arg">' + n + "</span>" +
        "<h3>" + esc(nome) + "</h3>" +
        "<p>" + domandePerArgomento(n).length + " domande</p>" +
        '<button type="button" class="pulsante" data-argomento="' + n + '">Inizia l\u2019allenamento</button>' +
        "</div>";
    });
    elArgomenti.innerHTML = html;
    elArgomenti.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-argomento]");
      if (!b) return;
      var n = parseInt(b.getAttribute("data-argomento"), 10);
      avviaSessione("allenamento", mescola(domandePerArgomento(n)), "Allenamento \u00B7 " + ARGOMENTI[n - 1]);
    });
  }

  // ---------- Pannello esame ----------
  function aggiornaPannelloEsame() {
    var el = document.getElementById("info-esame");
    if (el) {
      el.innerHTML = "La simulazione pesca <strong>30 domande</strong> da tutta la banca (" + DOMANDE.length +
        " domande), hai <strong>20 minuti</strong> di tempo e puoi sbagliare al massimo <strong>3 risposte</strong>, come all'esame vero.";
    }
  }
  var btnEsame = document.getElementById("btn-inizia-esame");
  if (btnEsame) btnEsame.addEventListener("click", function () {
    avviaSessione("esame", mescola(DOMANDE).slice(0, 30), "Simulazione d'esame");
  });

  // ---------- Pannello errori ----------
  function aggiornaPannelloErrori() {
    var info = document.getElementById("info-errori");
    var btn = document.getElementById("btn-inizia-errori");
    var n = Object.keys(erroriSalvati()).length;
    if (info) {
      info.innerHTML = n === 0
        ? "Non hai ancora errori da ripassare: le domande che sbaglierai negli allenamenti e nelle simulazioni compariranno qui."
        : "Hai <strong>" + n + " domande</strong> da ripassare: sono quelle che hai sbagliato nelle sessioni precedenti e che restano salvate su questo dispositivo.";
    }
    if (btn) btn.disabled = n === 0;
  }
  var btnErrori = document.getElementById("btn-inizia-errori");
  if (btnErrori) btnErrori.addEventListener("click", function () {
    var lista = Object.values(erroriSalvati());
    if (!lista.length) return;
    avviaSessione("errori", mescola(lista), "Ripasso errori");
  });
  var btnSvuota = document.getElementById("btn-svuota-errori");
  if (btnSvuota) btnSvuota.addEventListener("click", function () {
    salvaJSON(CHIAVE_ERRORI, {});
    aggiornaPannelloErrori();
  });

  // ---------- Pannello progressi ----------
  function aggiornaPannelloProgressi() {
    var box = document.getElementById("tabella-progressi");
    if (!box) return;
    var p = progressi();
    var perc = p.risposte ? Math.round(100 * p.giuste / p.risposte) : 0;
    var h = "<p>Prove completate: <strong>" + p.prove + "</strong> \u00B7 Risposte date: <strong>" + p.risposte +
      "</strong> \u00B7 Risposte giuste: <strong>" + perc + "%</strong></p>";
    h += '<table class="tabella-progressi"><tr><th>Argomento</th><th>Risposte</th><th>Giuste</th><th>Esito</th></tr>';
    ARGOMENTI.forEach(function (nome, i) {
      var n = i + 1;
      var r = p.perArg[n] || { tot: 0, ok: 0 };
      var pr = r.tot ? Math.round(100 * r.ok / r.tot) : 0;
      h += "<tr><td>" + n + ". " + esc(nome) + "</td><td>" + r.tot + "</td><td>" + r.ok + "</td><td>" +
        (r.tot ? pr + "%" : "\u2014") + "</td></tr>";
    });
    h += "</table>";
    h += '<div class="barra-progresso"><div class="riempimento" style="width:' + perc + '%"></div></div>';
    box.innerHTML = h;
  }
  var btnAzzera = document.getElementById("btn-azzera-progressi");
  if (btnAzzera) btnAzzera.addEventListener("click", function () {
    localStorage.removeItem(CHIAVE_PROGRESSI);
    aggiornaPannelloProgressi();
  });

  // ---------- Svolgimento del quiz ----------
  function avviaSessione(tipo, domande, titolo) {
    fermaTimer();
    Object.keys(pannelli).forEach(function (k) { if (pannelli[k]) pannelli[k].style.display = "none"; });
    sessione = { tipo: tipo, domande: domande, indice: 0, risposte: [], titolo: titolo, secondi: 20 * 60, timerId: null };
    if (boxQuiz) boxQuiz.style.display = "block";
    if (tipo === "esame") {
      sessione.timerId = setInterval(function () {
        sessione.secondi -= 1;
        aggiornaTimer();
        if (sessione.secondi <= 0) { concludiSessione(true); }
      }, 1000);
    }
    mostraDomanda();
    if (boxQuiz) boxQuiz.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function aggiornaTimer() {
    var el = document.getElementById("quiz-timer");
    if (!el || !sessione) return;
    var s = Math.max(0, sessione.secondi);
    var mm = String(Math.floor(s / 60)).padStart(2, "0");
    var ss = String(s % 60).padStart(2, "0");
    el.textContent = "\u23F1 " + mm + ":" + ss;
    el.classList.toggle("urgente", s <= 60);
  }

  function mostraDomanda() {
    var d = sessione.domande[sessione.indice];
    var elTitolo = document.getElementById("quiz-titolo");
    var elMeta = document.getElementById("quiz-meta");
    var elTimer = document.getElementById("quiz-timer");
    var elDomanda = document.getElementById("quiz-domanda");
    var elFeedback = document.getElementById("quiz-feedback");
    var elAvanti = document.getElementById("quiz-avanti");
    if (elTitolo) elTitolo.textContent = sessione.titolo;
    if (elMeta) {
      elMeta.textContent = "Domanda " + (sessione.indice + 1) + " di " + sessione.domande.length +
        " \u00B7 Argomento " + d.a + ": " + ARGOMENTI[d.a - 1];
    }
    if (elTimer) elTimer.style.display = sessione.tipo === "esame" ? "inline" : "none";
    if (sessione.tipo === "esame") aggiornaTimer();
    if (elDomanda) elDomanda.textContent = d.q;
    if (elFeedback) { elFeedback.style.display = "none"; elFeedback.innerHTML = ""; }
    if (elAvanti) elAvanti.style.display = "none";
    ["btn-vero", "btn-falso"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) { b.disabled = false; b.classList.remove("scelto"); }
    });
  }

  function rispondi(scelta) {
    if (!sessione) return;
    var d = sessione.domande[sessione.indice];
    if (sessione.risposte[sessione.indice]) return; // già risposto
    var giusta = (scelta === d.v);
    sessione.risposte[sessione.indice] = { d: d, scelta: scelta, giusta: giusta };
    registraRisposta(d, giusta, false);
    if (!giusta) registraErrore(d);
    if (sessione.tipo === "errori" && giusta) rimuoviErrore(d.q);

    var btnV = document.getElementById("btn-vero");
    var btnF = document.getElementById("btn-falso");
    if (btnV) { btnV.disabled = true; if (scelta === true) btnV.classList.add("scelto"); }
    if (btnF) { btnF.disabled = true; if (scelta === false) btnF.classList.add("scelto"); }

    var elFeedback = document.getElementById("quiz-feedback");
    if (elFeedback) {
      elFeedback.className = "quiz-feedback " + (giusta ? "giusta" : "sbagliata");
      elFeedback.innerHTML = '<span class="esito">' + (giusta ? "\u2714 Esatto!" : "\u2718 Sbagliato") + "</span><br>" +
        "La risposta corretta \u00E8: <strong>" + (d.v ? "VERO" : "FALSO") + "</strong>.<br>" + esc(d.s);
      elFeedback.style.display = "block";
    }
    var elAvanti = document.getElementById("quiz-avanti");
    if (elAvanti) {
      elAvanti.textContent = (sessione.indice + 1 >= sessione.domande.length) ? "Vedi il risultato" : "Prossima domanda \u2192";
      elAvanti.style.display = "inline-block";
    }
  }

  var btnVero = document.getElementById("btn-vero");
  var btnFalso = document.getElementById("btn-falso");
  var btnAvanti = document.getElementById("quiz-avanti");
  if (btnVero) btnVero.addEventListener("click", function () { rispondi(true); });
  if (btnFalso) btnFalso.addEventListener("click", function () { rispondi(false); });
  if (btnAvanti) btnAvanti.addEventListener("click", function () {
    if (!sessione) return;
    if (sessione.indice + 1 >= sessione.domande.length) { concludiSessione(false); return; }
    sessione.indice += 1;
    mostraDomanda();
  });
  var btnInterrompi = document.getElementById("quiz-interrompi");
  if (btnInterrompi) btnInterrompi.addEventListener("click", function () {
    mostraPannello(sessione ? (sessione.tipo === "allenamento" ? "argomenti" : sessione.tipo) : "argomenti");
  });

  function concludiSessione(tempoScaduto) {
    if (!sessione) return;
    fermaTimer();
    var risposte = sessione.risposte.filter(Boolean);
    var giuste = risposte.filter(function (r) { return r.giusta; }).length;
    var errori = risposte.length - giuste;
    var p = progressi(); p.prove += 1; salvaJSON(CHIAVE_PROGRESSI, p);

    var elRisultato = document.getElementById("quiz-risultato");
    if (!elRisultato) return;
    var h = "";
    if (sessione.tipo === "esame") {
      var idoneo = errori <= 3 && !tempoScaduto;
      h += '<div class="esito-finale ' + (idoneo ? "idoneo" : "non-idoneo") + '">' +
        '<p class="grande">' + (idoneo ? "\uD83C\uDF89 IDONEO" : "\u274C NON IDONEO") + "</p>" +
        "<p>Hai fatto <strong>" + errori + " errori</strong> su " + risposte.length + " risposte" +
        (tempoScaduto ? " (tempo scaduto: all'esame vero la prova si chiude qui)" : "") +
        ". Per essere idoneo servono al massimo 3 errori su 30 domande.</p></div>";
    } else {
      h += '<div class="esito-finale ' + (errori === 0 ? "idoneo" : "non-idoneo") + '">' +
        '<p class="grande">Sessione completata</p>' +
        "<p>Risposte giuste: <strong>" + giuste + " su " + risposte.length + "</strong> (" +
        (risposte.length ? Math.round(100 * giuste / risposte.length) : 0) + "%). " +
        (errori ? "Le domande sbagliate sono state salvate nel \u00ABRipasso errori\u00BB." : "Nessun errore: ottimo lavoro!") +
        "</p></div>";
    }
    // Correzioni: tutte le risposte, prima gli errori.
    var ordinate = risposte.slice().sort(function (a, b) { return (a.giusta ? 1 : 0) - (b.giusta ? 1 : 0); });
    h += '<div class="lista-correzioni"><h3>Correzioni e spiegazioni</h3>';
    ordinate.forEach(function (r) {
      h += '<div class="correzione' + (r.giusta ? " giusta" : "") + '">' +
        '<div class="c-domanda">' + (r.giusta ? "\u2714" : "\u2718") + " " + esc(r.d.q) + "</div>" +
        "<div>Risposta corretta: <strong>" + (r.d.v ? "VERO" : "FALSO") + "</strong>" +
        (r.giusta ? "" : " \u00B7 La tua risposta: <strong>" + (r.scelta ? "VERO" : "FALSO") + "</strong>") + "</div>" +
        '<div class="c-spiega">' + esc(r.d.s) + "</div></div>";
    });
    h += "</div>";
    h += '<p style="text-align:center"><button type="button" class="pulsante" id="quiz-chiudi-risultato">Torna alle modalit\u00E0</button></p>';
    elRisultato.innerHTML = h;
    elRisultato.style.display = "block";
    if (boxQuiz) {
      var corpo = document.getElementById("quiz-corpo");
      if (corpo) corpo.style.display = "none";
    }
    var btnChiudi = document.getElementById("quiz-chiudi-risultato");
    if (btnChiudi) btnChiudi.addEventListener("click", function () {
      elRisultato.style.display = "none";
      var corpo = document.getElementById("quiz-corpo");
      if (corpo) corpo.style.display = "block";
      mostraPannello(sessione && sessione.tipo === "esame" ? "esame" : sessione && sessione.tipo === "errori" ? "errori" : "argomenti");
    });
    elRisultato.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Avvio: pannello argomenti visibile.
  mostraPannello("argomenti");
})();
