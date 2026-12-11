/* Wahrscheinlichkeit: Vorwissen – Seitenlogik (Theme, Menü, Formeln, Widgets, Quiz) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- Formeln ---------- */
  function tex(el, src, display) {
    if (window.katex) {
      try { window.katex.render(src, el, { displayMode: !!display, throwOnError: false }); return; } catch (e) {}
    }
    el.textContent = src; el.classList.add("tex-fallback");
  }
  function renderAll(root) {
    $$("[data-tex]", root).forEach(function (el) { tex(el, el.getAttribute("data-tex"), el.hasAttribute("data-display")); });
  }

  /* ---------- Toast ---------- */
  var toastT;
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------- Theme ---------- */
  function initTheme() {
    var btn = $("#theme-btn"); if (!btn) return;
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    function current() { return document.documentElement.getAttribute("data-theme") || (mq.matches ? "dark" : "light"); }
    function sync() {
      var dark = current() === "dark";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Helles Design einschalten" : "Dunkles Design einschalten");
    }
    btn.addEventListener("click", function () {
      var next = current() === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      store.set("wkeit:theme", next); sync();
    });
    if (mq.addEventListener) mq.addEventListener("change", sync);
    sync();
  }

  /* ---------- Menü und Inhaltsverzeichnis ---------- */
  function initToc() {
    var btn = $("#menu-btn"), toc = $("#toc");
    if (btn && toc) {
      btn.addEventListener("click", function () {
        var open = toc.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      $$("a", toc).forEach(function (a) {
        a.addEventListener("click", function () { toc.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); });
      });
    }
    var links = {};
    $$(".toc a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    if (!("IntersectionObserver" in window)) return;
    var tocObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = links[en.target.id]; if (!a) return;
        $$(".toc a.is-current").forEach(function (x) { x.classList.remove("is-current"); });
        a.classList.add("is-current");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    $$("main .chapter").forEach(function (s) { tocObs.observe(s); });
  }

  /* ---------- Hilfen für Mengen ---------- */
  function setStr(arr) { return arr.length ? "\\{" + arr.join(", ") + "\\}" : "\\emptyset"; }
  function plainSet(arr) { return arr.length ? "{" + arr.join(", ") + "}" : "∅"; }
  function key(arr) { return arr.slice().sort(function (a, b) { return a - b; }).join(","); }

  function seg(el, items, cur, onPick) {
    el.innerHTML = items.map(function (it) {
      return '<button type="button" data-v="' + it.id + '" aria-pressed="' + (it.id === cur ? "true" : "false") + '">' + it.html + "</button>";
    }).join("");
    $$("button", el).forEach(function (b) {
      b.addEventListener("click", function () {
        $$("button", el).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        onPick(b.getAttribute("data-v"));
      });
    });
  }

  /* ---------- Mengen-Labor ---------- */
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dieHtml(n, cls) {
    var cells = "";
    for (var i = 0; i < 9; i++) cells += PIPS[n].indexOf(i) >= 0 ? '<span class="pip"></span>' : "<span></span>";
    return '<span class="die ' + cls + '" role="img" aria-label="Würfel ' + n + '">' + cells + "</span>";
  }
  function initLab() {
    var box = $("#lab"); if (!box) return;
    var OM = [1, 2, 3, 4, 5, 6];
    var EV = [
      { id: "gerade", html: "gerade", s: [2, 4, 6] },
      { id: "ungerade", html: "ungerade", s: [1, 3, 5] },
      { id: "klein", html: "höchstens 3", s: [1, 2, 3] },
      { id: "gross", html: "mindestens 5", s: [5, 6] },
      { id: "sechs", html: "eine 6", s: [6] }
    ];
    var inn = function (s, x) { return s.indexOf(x) >= 0; };
    /* r(inA, inB): liegt ein Element mit dieser Zugehörigkeit im Ergebnis? */
    var OPS = [
      { id: "A", html: "A", t: "A", w: "A tritt ein", r: function (x) { return x; } },
      { id: "B", html: "B", t: "B", w: "B tritt ein", r: function (x, y) { return y; } },
      { id: "or", html: "A ∪ B", t: "A \\cup B", w: "A oder B (oder beide)", r: function (x, y) { return x || y; } },
      { id: "and", html: "A ∩ B", t: "A \\cap B", w: "A und B gleichzeitig", r: function (x, y) { return x && y; } },
      { id: "amb", html: "A \\ B", t: "A \\setminus B", w: "A, aber nicht B", r: function (x, y) { return x && !y; } },
      { id: "bma", html: "B \\ A", t: "B \\setminus A", w: "B, aber nicht A", r: function (x, y) { return y && !x; } },
      { id: "sym", html: "A △ B", t: "A \\triangle B", w: "entweder A oder B, aber nicht beide", r: function (x, y) { return x !== y; } },
      { id: "na", html: '<span class="ovl">A</span> (nicht A)', t: "\\overline{A}", w: "nicht A", r: function (x) { return !x; } },
      { id: "nb", html: '<span class="ovl">B</span> (nicht B)', t: "\\overline{B}", w: "nicht B", r: function (x, y) { return !y; } }
    ];
    var st = { a: "gerade", b: "klein", op: "and" };
    var find = function (arr, id) { return arr.filter(function (x) { return x.id === id; })[0]; };
    var CA = '<circle cx="95" cy="75" r="50"/>', CB = '<circle cx="145" cy="75" r="50"/>';
    function venn(op) {
      var on = function (x, y) { return op.r(x, y) ? "vr on" : "vr"; };
      $("#lab-venn").innerHTML =
        '<defs><clipPath id="vcA">' + CA + '</clipPath>' +
        '<mask id="vmA"><rect width="240" height="150" fill="#fff"/><circle cx="95" cy="75" r="50" fill="#000"/></mask>' +
        '<mask id="vmB"><rect width="240" height="150" fill="#fff"/><circle cx="145" cy="75" r="50" fill="#000"/></mask></defs>' +
        '<g mask="url(#vmA)"><rect class="' + on(false, false) + '" x="4" y="4" width="232" height="142" rx="12" mask="url(#vmB)"/></g>' +
        '<circle class="' + on(true, false) + '" cx="95" cy="75" r="50" mask="url(#vmB)"/>' +
        '<circle class="' + on(false, true) + '" cx="145" cy="75" r="50" mask="url(#vmA)"/>' +
        '<circle class="' + on(true, true) + '" cx="145" cy="75" r="50" clip-path="url(#vcA)"/>' +
        '<rect class="v-frame" x="4" y="4" width="232" height="142" rx="12"/>' +
        '<circle class="v-a" cx="95" cy="75" r="50"/><circle class="v-b" cx="145" cy="75" r="50"/>' +
        '<text class="v-t v-ta" x="52" y="30">A</text><text class="v-t v-tb" x="180" y="30">B</text><text class="v-t" x="14" y="24">Ω</text>';
    }
    function draw() {
      var A = find(EV, st.a).s, B = find(EV, st.b).s, op = find(OPS, st.op);
      var R = OM.filter(function (n) { return op.r(inn(A, n), inn(B, n)); });
      venn(op);
      $("#lab-dice").innerHTML = OM.map(function (n) {
        var marks = (inn(A, n) ? '<span class="mk mk-a">A</span>' : "") + (inn(B, n) ? '<span class="mk mk-b">B</span>' : "");
        return '<span class="die-wrap">' + dieHtml(n, inn(R, n) ? "is-res" : "is-out") + '<span class="marks">' + marks + "</span></span>";
      }).join("");
      var lr = $("#lab-res");
      lr.innerHTML = "<span></span><span></span><span></span>";
      var sp = $$("span", lr);
      tex(sp[0], "A = " + setStr(A), false);
      tex(sp[1], "B = " + setStr(B), false);
      tex(sp[2], op.t + " = " + setStr(R), false);
      var w = "<b>" + op.w + ":</b> " + R.length + " von 6 Ergebnissen";
      w += R.length ? ", also P = " + R.length + "/6 (Laplace, B01-probspace, Folie 37)." : ". Das ist das unmögliche Ereignis, P = 0.";
      if (st.op === "and" && !R.length) w += " A und B sind <b>disjunkt</b>.";
      if (st.op === "na" || st.op === "nb") w += " Zusammen mit " + (st.op === "na" ? "A" : "B") + " ergibt das ganz Ω: Die beiden sind komplementär.";
      $("#lab-words").innerHTML = w;
    }
    seg($("#lab-a"), EV, st.a, function (v) { st.a = v; draw(); });
    seg($("#lab-b"), EV, st.b, function (v) { st.b = v; draw(); });
    seg($("#lab-op"), OPS, st.op, function (v) { st.op = v; draw(); });
    draw();
  }

  /* ---------- σ-Algebra Schritt für Schritt (Aufbau wie der Median-Stepper der Lagemaße-Seite) ---------- */
  function initBuilder() {
    var box = $("#builder"); if (!box) return;
    var EXS = [
      { id: "e1", html: "A = {1, 2, 3, 4}, B = {1, 2}", om: [1, 2, 3, 4, 5, 6], given: [{ s: [1, 2, 3, 4], n: "A" }, { s: [1, 2], n: "B" }] },
      { id: "e2", html: "A = {1, 2}, B = {2}", om: [1, 2, 3, 4], given: [{ s: [1, 2], n: "A" }, { s: [2], n: "B" }] },
      { id: "e3", html: "nur A = {2, 4, 6}", om: [1, 2, 3, 4, 5, 6], given: [{ s: [2, 4, 6], n: "A" }] }
    ];
    var TITLES = ["Vorgegeben.", "Regel 1: Ω dazu.", "Regel 2: Komplemente dazu.", "Regel 3: Vereinigungen dazu.", "Regel 2 noch einmal.", "Prüfen, ob noch etwas fehlt."];
    var TODO = [
      "Die vorgegebenen Ereignisse kommen in die Kiste.",
      "Ω muss immer drin sein.",
      "Zu jedem Kasten kommt sein Komplement: alles aus Ω, was nicht drin ist.",
      "Bilde Vereinigungen aus je zwei Kästen. Ist etwas Neues dabei?",
      "Hat jeder neue Kasten schon sein Komplement?",
      "Bringen „nicht“ und „oder“ jetzt noch etwas Neues?"
    ];
    var ex = EXS[0], steps = [], k = 0;
    var showSet = function (s) { return s.length ? plainSet(s) : "∅ (leere Menge)"; };

    function plan() {
      var OM = ex.om, coll = [], have = {};
      /* n: Beschriftung auf dem Kasten (HTML), sn: kurzes Zeichen für Vereinigungen, z. B. A oder Ā */
      var add = function (s, name, list, sn) {
        var kk = key(s); if (have[kk]) return false;
        have[kk] = true; var o = { s: s.slice().sort(function (a, b) { return a - b; }), n: name, sn: sn === undefined ? name : sn, step: steps.length };
        coll.push(o); if (list) list.push(o); return true;
      };
      var ov = function (x) { return '<span class="ovl">' + x + "</span>"; };
      var simple = function (o) { return o.sn && o.sn.indexOf("<") < 0 && o.n !== "Ω"; };
      var comp = function (s) { return OM.filter(function (x) { return s.indexOf(x) < 0; }); };
      var uni = function (a, b) { return OM.filter(function (x) { return a.indexOf(x) >= 0 || b.indexOf(x) >= 0; }); };
      steps = [];
      // Schritt 1: vorgegeben
      var l = []; ex.given.forEach(function (g) { add(g.s, g.n, l); });
      steps.push({ added: l, text: ex.given.map(function (g) { return g.n + " = " + plainSet(g.s); }).join(" und ") + (ex.given.length === 1 ? " kommt" : " kommen") + " in die Kiste." });
      // Schritt 2: Ω
      l = []; add(OM, "Ω", l);
      steps.push({ added: l, text: "Ω = " + plainSet(OM) + " kommt dazu. Das ist ein einziger Kasten, das sichere Ereignis." });
      // Schritt 3: Komplemente
      l = []; var parts = [];
      coll.slice().forEach(function (o) {
        var c = comp(o.s);
        var nm = o.n === "Ω" ? "leere Menge" : (simple(o) ? ov(o.sn) + " (nicht " + o.sn + ")" : "");
        var sn = simple(o) ? ov(o.sn) : "";
        var lhs = o.n === "Ω" ? ov("Ω") : (simple(o) ? ov(o.sn) + " (nicht " + o.sn + ")" : "Das Komplement von " + plainSet(o.s));
        if (add(c, nm, l, sn)) parts.push(lhs + " = " + showSet(c));
      });
      steps.push({ added: l, text: parts.length ? parts.join(", ") + "." : "Alle Komplemente sind schon da." });
      // Schritt 4: Vereinigungen
      l = []; parts = [];
      var snap = coll.slice();
      snap.forEach(function (a, i) {
        snap.slice(i + 1).forEach(function (b) {
          var u = uni(a.s, b.s), nm = a.sn && b.sn && a.n !== "Ω" && b.n !== "Ω" ? a.sn + " ∪ " + b.sn : "";
          if (add(u, nm, l, "")) parts.push(plainSet(a.s) + " ∪ " + plainSet(b.s) + " = " + plainSet(u) + " ist neu");
        });
      });
      steps.push({ added: l, text: parts.length ? parts.join(", ") + ". Alle anderen Vereinigungen gibt es schon." : "Keine Vereinigung bringt etwas Neues. Alle gibt es schon." });
      // Schritt 5: Komplemente der neuen Kästen
      var fresh = l; l = []; parts = [];
      fresh.forEach(function (o) {
        var c = comp(o.s);
        if (add(c, "", l, "")) parts.push("Das Komplement von " + plainSet(o.s) + " ist " + showSet(c) + ". Neu!");
      });
      steps.push({ added: l, text: parts.length ? parts.join(" ") : "Alle Komplemente sind schon da. Nichts Neues." });
      // Schritt 6: Probe
      var more = false;
      coll.forEach(function (a) {
        if (!have[key(comp(a.s))]) more = true;
        coll.forEach(function (b) { if (!have[key(uni(a.s, b.s))]) more = true; });
      });
      steps.push({ added: [], text: more ? "Es kommt noch etwas dazu, also weiter mit Regel 2 und 3." : "Nichts Neues mehr. Fertig: Die kleinste σ-Algebra hat " + coll.length + " Ereignisse." });
      return coll;
    }
    var all = plan();

    function blocks() {
      // Bausteine: Zahlen, die in genau denselben Kästen liegen, gehören zusammen
      var sig = {}, order = [];
      ex.om.forEach(function (x) {
        var s = all.map(function (o) { return o.s.indexOf(x) >= 0 ? 1 : 0; }).join("");
        if (!sig[s]) { sig[s] = []; order.push(s); }
        sig[s].push(x);
      });
      return order.map(function (s) { return sig[s]; });
    }

    function render(anim) {
      $("#b-steps").innerHTML = TITLES.map(function (t, i) {
        var cls = i <= k ? "is-done" : (i === k + 1 ? "is-active" : "is-todo");
        return '<li class="' + cls + '"><div class="sg-step"><strong>' + t + "</strong> " + (i <= k ? steps[i].text : TODO[i]) + "</div></li>";
      }).join("");
      var shown = all.filter(function (o) { return o.step <= k; });
      shown.sort(function (p, q) { return p.s.length - q.s.length || key(p.s).localeCompare(key(q.s)); });
      $("#b-sets").innerHTML = shown.map(function (o) {
        var isNew = anim && o.step === k;
        return '<span class="set-chip' + (o.step === k ? " is-new" : "") + (isNew ? "" : " no-anim") + '">' + plainSet(o.s) + (o.n ? "<small>" + o.n + "</small>" : "") + "</span>";
      }).join("");
      $("#b-count").textContent = shown.length + (shown.length === 1 ? " Ereignis" : " Ereignisse");
      var fin = k === TITLES.length - 1, bl = blocks(), cls = ["b1", "b2", "b3", "b4", "b5", "b6"];
      $("#sg-omega").innerHTML = ex.om.map(function (x) {
        var bi = -1; bl.forEach(function (b, i) { if (b.indexOf(x) >= 0) bi = i; });
        return '<span class="cell' + (fin ? " " + cls[bi % cls.length] : "") + '">' + x + "</span>";
      }).join("");
      var res = $("#b-blocks");
      res.hidden = !fin;
      if (fin) {
        res.innerHTML = "<p><b>Fertig!</b> " + "𝒜 = {" + shown.map(function (o) { return o.s.length ? plainSet(o.s) : "∅"; }).join(", ") + "}</p>" +
          '<p class="small">Der Trick: Die Zahlen zerfallen in ' + bl.length + " Bausteine, " + bl.map(plainSet).join(", ") +
          " (farbig in Ω). Jedes Ereignis ist eine Auswahl dieser Bausteine, also gibt es 2" + ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶"][bl.length] + " = " + Math.pow(2, bl.length) + " Ereignisse (B02-combin, Folie 65).</p>";
        if (anim) { replay(res, "fade-in"); toast(shown.length + " Ereignisse, fertig! Yippie!"); celebrate($("#b-next"), false); }
      }
      $("#b-back").disabled = k === 0;
      var nx = $("#b-next");
      nx.disabled = fin;
      nx.classList.toggle("is-fin", fin);
      nx.innerHTML = fin ? 'Fertig <span aria-hidden="true">✓</span>' : 'Weiter <span class="arrow" aria-hidden="true">→</span>';
    }
    seg($("#sg-ex"), EXS, ex.id, function (v) { ex = EXS.filter(function (e) { return e.id === v; })[0]; all = plan(); k = 0; render(false); });
    $("#b-next").addEventListener("click", function () { if (k < TITLES.length - 1) { k++; render(true); } });
    $("#b-back").addEventListener("click", function () { if (k > 0) { k--; render(false); } });
    $("#b-reset").addEventListener("click", function () { k = 0; render(false); });
    render(false);
  }

  /* ---------- Übung: Ereignisse anklicken ---------- */
  function initPick() {
    var grid = $("#pick-grid"); if (!grid) return;
    var SUBS = [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]];
    var RIGHT = ["", "1", "2,3", "1,2,3"];
    var sel = {};
    function draw() {
      grid.innerHTML = SUBS.map(function (s) {
        var k = key(s);
        return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="' + (sel[k] ? "true" : "false") + '">' + plainSet(s) + "</button>";
      }).join("");
      $$("button", grid).forEach(function (b) {
        b.addEventListener("click", function () {
          var k = b.getAttribute("data-k"); sel[k] = !sel[k];
          b.setAttribute("aria-pressed", sel[k] ? "true" : "false"); $("#pick-fb").textContent = ""; $("#pick-fb").className = "feedback";
        });
      });
    }
    $("#pick-check").addEventListener("click", function () {
      var chosen = Object.keys(sel).filter(function (k) { return sel[k]; });
      var miss = RIGHT.filter(function (k) { return chosen.indexOf(k) < 0; });
      var extra = chosen.filter(function (k) { return RIGHT.indexOf(k) < 0; });
      var fb = $("#pick-fb");
      if (!miss.length && !extra.length) {
        fb.className = "feedback ok";
        fb.textContent = "Richtig! {1} ist gegeben, Ω = {1, 2, 3} kommt aus Regel 1, die Komplemente {2, 3} und ∅ aus Regel 2. Mehr erzwingt keine Regel.";
        toast("Richtig! Yippie!");
      } else {
        fb.className = "feedback miss";
        var parts = [];
        if (miss.length) parts.push(miss.length + (miss.length === 1 ? " Ereignis fehlt noch" : " Ereignisse fehlen noch") + " (denk an Regel 1 und 2)");
        if (extra.length) parts.push(extra.length + (extra.length === 1 ? " ist zu viel" : " sind zu viel") + " (das erzwingt keine Regel)");
        fb.textContent = parts.join(", ") + ".";
      }
    });
    $("#pick-reset").addEventListener("click", function () { sel = {}; $("#pick-fb").textContent = ""; draw(); });
    draw();
  }

  /* ---------- Kombinatorik-Rechner ---------- */
  function fact(m) { var r = 1n; for (var j = 2n; j <= BigInt(m); j++) r *= j; return r; }
  function initKalk() {
    var box = $("#kalk"); if (!box) return;
    var st = { wdh: "1", rf: "1" };
    var EX = {
      abc: { wdh: "1", rf: "1", n: 3, k: 2, note: "2-Auswahl aus {a, b, c} wie auf Folie 53 (B02-combin). Stell Wiederholung und Reihenfolge um: 9, 6, 6 oder 3 Möglichkeiten." },
      toto: { wdh: "1", rf: "1", n: 3, k: 11, note: "Fußballtoto: 11 Spiele, je Spiel 0, 1 oder 2 tippen (B02-combin, Folie 55)." },
      pferd: { wdh: "0", rf: "1", n: 12, k: 5, note: "Pferderennen: die ersten 5 von 12 Pferden in der richtigen Reihenfolge (B02-combin, Folie 58)." },
      lotto: { wdh: "0", rf: "0", n: 49, k: 6, note: "Lotto: 6 aus 49, keine Kugel doppelt, Reihenfolge egal (B02-combin, Folie 64)." },
      hand: { wdh: "0", rf: "0", n: 50, k: 2, note: "50 Personen geben sich die Hand: jedes Paar einmal, Reihenfolge egal (B02-combin, Folie 66)." },
      kugeln: { wdh: "0", rf: "0", n: 5, k: 3, note: "3 rote und 2 grüne Kugeln anordnen: Man wählt die 3 Plätze der roten Kugeln aus 5 (B02-combin, Folie 68)." },
      wuerfel: { wdh: "1", rf: "0", n: 6, k: 3, note: "Drei nicht unterscheidbare Würfel: n = 6 Augenzahlen, k = 3 Würfel. Mit Wiederholung, Reihenfolge egal (B02-combin, Folie 71)." },
      wuerfel6: { wdh: "1", rf: "0", n: 6, k: 6, note: "Sechs nicht unterscheidbare Würfel (Übungsblatt 8, Aufgabe 36 a): Erst oben 6 − 1 + 6 = 11 rechnen, dann 11 über 6 mit 11 − 6 = 5 → daher kommt die 5! im Nenner." }
    };
    function falling(top, cnt) {
      var a = [];
      for (var i = 0; i < cnt; i++) a.push(top - i);
      return a.join(" \\cdot ");
    }
    /* Alle Auswahlen auflisten (nur bei kleinen n, k), Schreibweise wie Folie 53 */
    function listAll(n, k, wdh, rf) {
      var L = "abcdefgh".split("").slice(0, n), out = [];
      (function rec(cur, start) {
        if (cur.length === k) { out.push(cur.slice()); return; }
        for (var j = rf ? 0 : start; j < n; j++) {
          if (!wdh && cur.indexOf(j) >= 0) continue;
          cur.push(j); rec(cur, wdh ? j : j + 1); cur.pop();
        }
      })([], 0);
      var open = rf ? "(" : (wdh ? "[" : "{"), close = rf ? ")" : (wdh ? "]" : "}");
      return out.map(function (c) { return open + c.map(function (j) { return L[j]; }).join(", ") + close; });
    }
    var note = "";
    function setSeg(id, v) { $$("#" + id + " button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-v") === v ? "true" : "false"); }); }
    function draw() {
      var n = parseInt($("#k-n").value, 10), k = parseInt($("#k-k").value, 10);
      $$("#k-four .cellk").forEach(function (c) { c.classList.toggle("is-on", c.getAttribute("data-c") === st.wdh + st.rf); });
      var res = $("#k-res"), calc = $("#k-calc"), en = $("#k-enum"), stEl = $("#k-steps");
      $("#k-note").textContent = note;
      en.innerHTML = ""; if (stEl) { stEl.innerHTML = ""; stEl.hidden = true; }
      if (!(n >= 1 && n <= 200 && k >= 0 && k <= 200)) { res.textContent = "Bitte n zwischen 1 und 200 und k zwischen 0 und 200."; calc.textContent = ""; return; }
      if (st.wdh === "0" && k > n) { res.textContent = "Ohne Wiederholung geht k ≤ n."; calc.textContent = ""; return; }
      if (n <= 8 && k >= 1 && k <= 4) {
        var items = listAll(n, k, st.wdh === "1", st.rf === "1");
        if (items.length <= 60) {
          en.innerHTML = '<p class="small muted">Alle Auswahlen aus {' + "abcdefgh".slice(0, n).split("").join(", ") + "}:</p>" +
            '<div class="enum">' + items.map(function (x) { return '<span class="set-chip">' + x + "</span>"; }).join("") + "</div>";
        }
      }
      var r, t, how = [], rStr;
      if (st.wdh === "1" && st.rf === "1") {
        r = BigInt(n) ** BigInt(k);
        rStr = r.toLocaleString("de-DE");
        var prodStr = k >= 2 && k <= 7 ? " = " + Array(k + 1).join(n + " ").trim().split(" ").join(" \\cdot ") : "";
        t = n + "^{" + k + "}" + prodStr;
        how = [
          "<b>Mit Wiederholung, Reihenfolge wichtig:</b> Für jeden der <i>k</i> = " + k + " Plätze stehen wieder alle <i>n</i> = " + n + " Elemente zur Wahl.",
          "<b>Potenzieren:</b> " + (k === 0 ? n + "⁰ = 1." : "Du nimmst " + n + " genau " + k + "-mal mit sich selbst mal → <b>" + rStr + "</b>.")
        ];
      } else if (st.wdh === "0" && st.rf === "1") {
        var d01 = n - k;
        r = fact(n) / fact(d01);
        rStr = r.toLocaleString("de-DE");
        var fall01 = k >= 1 && k <= 7 ? " = " + falling(n, k) : "";
        t = "\\frac{" + n + "!}{(" + n + "-" + k + ")!} = \\frac{" + n + "!}{" + d01 + "!}" + fall01;
        how = [
          "<b>Ohne Wiederholung, Reihenfolge wichtig:</b> In <code>n! / (n − k)!</code> einsetzen gibt unten <code>(" + n + " − " + k + ")! = " + d01 + "!</code>.",
          "<b>Wegkürzen:</b> " + (k === 0 ? "<code>" + n + "! / " + n + "! = 1</code>." : "Alles von " + d01 + " abwärts kürzt sich weg – es bleiben die <i>k</i> = " + k + " Faktoren ab " + n + " rückwärts übrig → <b>" + rStr + "</b>.")
        ];
      } else if (st.wdh === "0" && st.rf === "0") {
        var d00 = n - k;
        r = fact(n) / (fact(k) * fact(d00));
        rStr = r.toLocaleString("de-DE");
        var fall00 = k >= 1 && k <= 7 ? " = \\frac{" + falling(n, k) + "}{" + falling(k, k) + "}" : "";
        t = "\\binom{" + n + "}{" + k + "} = \\frac{" + n + "!}{" + k + "!\\,(" + n + "-" + k + ")!} = \\frac{" + n + "!}{" + k + "!\\," + d00 + "!}" + fall00;
        how = [
          "<b>Klammer aufstellen („" + n + " über " + k + "“):</b> Oben steht <i>n</i> = " + n + ", unten steht <i>k</i> = " + k + ".",
          "<b>Klammer mit Fakultäten auflösen:</b> Unten steht <code>k! · (oben − unten)! = " + k + "! · (" + n + " − " + k + ")! = " + k + "! · " + d00 + "!</code>.",
          "<b>Kürzen &amp; ausrechnen:</b> " + (k === 0 ? "Wegen <code>0! = 1</code> kürzt sich <code>" + n + "! / " + n + "!</code> zu <b>1</b>." : "<code>" + d00 + "!</code> kürzt sich gegen <code>" + n + "!</code> weg (oder kurz: oben " + k + " Zahlen ab " + n + " rückwärts, unten durch <code>" + k + "!</code> teilen) → <b>" + rStr + "</b>.")
        ];
      } else {
        var top10 = n - 1 + k, d10 = n - 1;
        r = fact(top10) / (fact(k) * fact(d10));
        rStr = r.toLocaleString("de-DE");
        var fall10 = k >= 1 && k <= 7 ? " = \\frac{" + falling(top10, k) + "}{" + falling(k, k) + "}" : "";
        t = "\\binom{" + n + "-1+" + k + "}{" + k + "} = \\binom{" + top10 + "}{" + k + "} = \\frac{" + top10 + "!}{" + k + "!\\,(" + top10 + "-" + k + ")!} = \\frac{" + top10 + "!}{" + k + "!\\," + d10 + "!}" + fall10;
        how = [
          "<b>Zuerst oben zusammenrechnen:</b> <code>n − 1 + k = " + n + " − 1 + " + k + " = " + top10 + "</code> (das sind <i>k</i> = " + k + " Ziehungen plus <i>n</i> − 1 = " + d10 + " Trennstriche). Deine Klammer heißt jetzt <b>„" + top10 + " über " + k + "“</b> (oben = <b>" + top10 + "</b>, unten = <b>" + k + "</b>).",
          "<b>Jetzt die Klammer mit Fakultäten auflösen:</b> Regel <code>oben! / (unten! · (oben − unten)!)</code> anwenden → unten steht <code>" + k + "! · (" + top10 + " − " + k + ")! = " + k + "! · " + d10 + "!</code>. <i>(Achtung: <b>oben minus unten</b> = " + top10 + " − " + k + " = " + d10 + " rechnen, nicht " + n + " − " + k + "!)</i>",
          "<b>Kürzen &amp; ausrechnen:</b> " + (k === 0 ? "Wegen <code>0! = 1</code> ergibt sich <b>1</b>." : "Oben " + k + " Zahlen ab " + top10 + " rückwärts malnehmen und unten durch <code>" + k + "!</code> teilen → <b>" + rStr + "</b>.")
        ];
      }
      var rTex = rStr.replace(/\./g, "\\,");
      tex(calc, t + " = " + rTex, true);
      res.textContent = rStr + (r === 1n ? " Möglichkeit" : " Möglichkeiten");
      if (stEl && how.length) {
        stEl.innerHTML = how.map(function (h) { return "<li><div>" + h + "</div></li>"; }).join("");
        stEl.hidden = false;
      }
    }
    $$("#k-wdh button").forEach(function (b) { b.addEventListener("click", function () { st.wdh = b.getAttribute("data-v"); setSeg("k-wdh", st.wdh); note = ""; draw(); }); });
    $$("#k-rf button").forEach(function (b) { b.addEventListener("click", function () { st.rf = b.getAttribute("data-v"); setSeg("k-rf", st.rf); note = ""; draw(); }); });
    $$("#k-four .cellk").forEach(function (c) {
      c.addEventListener("click", function () {
        var code = c.getAttribute("data-c");
        st.wdh = code.charAt(0); st.rf = code.charAt(1);
        setSeg("k-wdh", st.wdh); setSeg("k-rf", st.rf); note = ""; draw();
      });
    });
    ["#k-n", "#k-k"].forEach(function (s) { $(s).addEventListener("input", function () { note = ""; draw(); }); });
    $$("[data-ex]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var e = EX[b.getAttribute("data-ex")];
        st.wdh = e.wdh; st.rf = e.rf; setSeg("k-wdh", e.wdh); setSeg("k-rf", e.rf);
        $("#k-n").value = e.n; $("#k-k").value = e.k; note = e.note; draw();
      });
    });
    note = EX.abc.note; setSeg("k-wdh", st.wdh); setSeg("k-rf", st.rf); draw();
  }

  /* ---------- Quiz ---------- */
  var QUIZ = {
    mengen: [
      { q: "A = {1, 2, 3} und B = {3, 4}. Was ist A ∩ B?", o: ["{3}", "{1, 2, 3, 4}", "{1, 2}", "∅ (leere Menge)"], a: 0, w: ["A ∩ B heißt „A und B“: Welche Zahlen liegen in beiden Mengen?", "A = {1, 2, 3} und B = {3, 4}.", "Nur die 3 ist in beiden. Also A ∩ B = {3}."] },
      { q: "Ω = {1, 2, 3, 4, 5, 6} und A = {2, 4, 6}. Was ist das Komplement von A?", o: ["{2, 4, 6}", "{1, 3, 5}", "∅ (leere Menge)", "{1, 2, 3, 4, 5, 6}"], a: 1, w: ["Das Komplement Ā ist alles aus Ω, was nicht in A liegt.", "Ω = {1, 2, 3, 4, 5, 6}, davon liegen 2, 4 und 6 in A.", "Übrig bleiben 1, 3 und 5. Also Ā = {1, 3, 5}."] },
      { q: "Sind {1, 2} und {3, 4} disjunkt?", o: ["ja", "nein"], a: 0, w: "Sie haben kein gemeinsames Element, ihr Durchschnitt ist ∅ (B01-probspace, Folie 12)." },
      { q: "Würfel: Sind {1, 2} und {3, 4} komplementär?", o: ["ja", "nein"], a: 1, w: "Disjunkt sind sie, aber zusammen ergeben sie nicht Ω: 5 und 6 fehlen." },
      { q: "Würfel: Sind {1, 3, 5} und {2, 4, 6} komplementär?", o: ["ja", "nein"], a: 0, w: "Disjunkt und zusammen ganz Ω: Das eine ist genau das Komplement des anderen." },
      { q: "A = {a, b}, B = {b, c}, C = {a, c}. Sind sie paarweise disjunkt?", o: ["ja", "nein"], a: 1, w: "A ∩ B = {b} ist nicht leer. Dass alle drei zusammen nichts gemeinsam haben, reicht nicht (B01-probspace, Folie 12)." }
    ],
    experiment: [
      { q: "Was ist ein Ereignis?", o: ["ein einzelnes Ergebnis", "eine Teilmenge von Ω", "eine Wahrscheinlichkeit"], a: 1, w: "Ereignisse sind Teilmengen der Ergebnismenge (B01-probspace, Folie 22)." },
      { q: "Du würfelst eine 5. Ist das Ereignis {1, 3, 5} eingetreten?", o: ["ja", "nein"], a: 0, w: "Ein Ereignis tritt ein, wenn das Ergebnis in ihm liegt. Die 5 liegt in {1, 3, 5}." },
      { q: "Welches Ereignis tritt immer ein?", o: ["∅ (leere Menge)", "Ω = {1, 2, 3, 4, 5, 6}", "{6}"], a: 1, w: "Ω ist das sichere Ereignis, ∅ das unmögliche (B01-probspace, Folie 23)." }
    ],
    wkeit: [
      { q: "P(A) = 0,3. Wie groß ist P(nicht A)?", o: ["0,3", "0,7", "1,3"], a: 1, w: ["Regel: P(Ā) = 1 − P(A) (B01-probspace, Folie 31).", "Einsetzen: P(Ā) = 1 − 0,3.", "Ausrechnen: P(Ā) = 0,7."] },
      { q: "P(A) = 0,5, P(B) = 0,4, P(A ∩ B) = 0,2. Wie groß ist P(A ∪ B)?", o: ["0,9", "0,7", "0,2"], a: 1, w: ["Regel: P(A ∪ B) = P(A) + P(B) − P(A ∩ B) (B01-probspace, Folie 34).", "Einsetzen: P(A ∪ B) = 0,5 + 0,4 − 0,2.", "Erst addieren: 0,5 + 0,4 = 0,9. Dann abziehen: 0,9 − 0,2 = 0,7.", "Warum minus 0,2? Der gemeinsame Teil A ∩ B steckt schon in P(A) und in P(B). Ohne Abziehen wäre er doppelt gezählt."] },
      { q: "Wann darfst du P(A ∪ B) = P(A) + P(B) rechnen?", o: ["immer", "nur wenn A und B disjunkt sind", "nie"], a: 1, w: "Das ist die Additivität. Sie gilt für disjunkte Ereignisse (B01-probspace, Folie 29)." }
    ],
    kombi: [
      { q: "Lotto 6 aus 49: Welcher Fall ist das?", o: ["mit Wiederholung, Reihenfolge wichtig", "ohne Wiederholung, Reihenfolge wichtig", "ohne Wiederholung, Reihenfolge egal"], a: 2, w: "Keine Kugel kommt zweimal, und die Reihenfolge der Ziehung ist egal: Binomialkoeffizient (B02-combin, Folie 64)." },
      { q: "50 Personen geben sich alle die Hand. Wie oft werden Hände geschüttelt?", o: ["2500", "2450", "1225"], a: 2, w: ["Jedes Paar gibt sich einmal die Hand: ohne Wiederholung, Reihenfolge egal. Also n über k (B02-combin, Folie 63 und 66).", "Einsetzen: 50 über 2 = (50 · 49) / (2 · 1).", "Ausrechnen: 2450 / 2 = 1225."] },
      { q: "Wie viel ist 0! ?", o: ["0", "1"], a: 1, w: "0! = 1 ist so festgelegt, damit n!/(n − n)! = n! stimmt (B02-combin, Folie 57 und 59)." }
    ],
    final: [
      { q: "Woraus besteht ein Wahrscheinlichkeitsraum?", o: ["Mittelwert, Varianz, n", "Ergebnismenge, σ-Algebra, Wahrscheinlichkeitsmaß", "A, B und C"], a: 1, w: "⟨Ω, 𝒜, P⟩ (B01-probspace, Folie 17 und 30)." },
      { q: "A ist ein Ereignis, nicht ∅ und nicht Ω. Wie viele Ereignisse hat die kleinste σ-Algebra, die A enthält?", o: ["2", "4", "8"], a: 1, w: "{∅, A, nicht A, Ω} (B01-probspace, Folie 26)." },
      { q: "Zweimal eine Münze werfen. Wie viele Ergebnisse hat Ω?", o: ["2", "3", "4"], a: 2, w: ["Ω = {K, Z} × {K, Z}, also alle Paare aus erstem und zweitem Wurf (B01-probspace, Folie 42).", "Anzahl: 2 · 2 = 4 (B02-combin, Folie 50).", "Die 4 Paare: (K, K), (K, Z), (Z, K), (Z, Z)."] },
      { q: "Fairer Würfel: Wie groß ist P(gerade Zahl)?", o: ["1/6", "1/3", "1/2"], a: 2, w: ["Formel: P(A) = |A| / |Ω| (B01-probspace, Folie 37).", "Alle Ergebnisse: Ω = {1, 2, 3, 4, 5, 6}, also |Ω| = 6.", "Gerade: A = {2, 4, 6}, also |A| = 3.", "Teilen: P(A) = 3/6 = 1/2."] },
      { q: "Zwei Würfel, Ω = Augensumme {2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12}. Ist das ein Laplace-Experiment?", o: ["ja", "nein"], a: 1, w: "Die Summen sind nicht gleich wahrscheinlich: 7 hat 6/36, 2 nur 1/36 (B01-probspace, Folie 46)." },
      { q: "3 rote und 2 grüne Kugeln: Wie viele Anordnungen gibt es?", o: ["10", "60", "120"], a: 0, w: ["Formel: n! / (n_R! · n_G!) mit n = 5, n_R = 3, n_G = 2 (B02-combin, Folie 68).", "Einsetzen: 5! / (3! · 2!) = 120 / (6 · 2).", "Ausrechnen: 120 / 12 = 10."] },
      { q: "Welcher R-Befehl zieht mit Zurücklegen?", o: ["sample(1:6, 3)", "sample(1:6, 3, replace = TRUE)", "choose(6, 3)"], a: 1, w: "replace = TRUE heißt mit Zurücklegen (B02-combin, Folie 74)." }
    ]
  };
  var solved = store.get("wkeit:quiz", {});
  var total = 0;
  function progress() {
    var n = Object.keys(solved).filter(function (k) { return solved[k]; }).length;
    var c = $("[data-progress-count]"); if (c) c.textContent = n + "/" + total;
    var r = $("[data-progress-ring]"); if (r) r.style.setProperty("--p", total ? n / total : 0);
    return n;
  }
  /* ---------- Animationen: Konfetti, Hüpfen, Wackeln ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function replay(el, cls) {
    if (!el || reduceMotion) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }
  function celebrate(originEl, many) {
    if (reduceMotion) return;
    var r = originEl ? originEl.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var cs = getComputedStyle(document.documentElement);
    var colors = ["--c-mod", "--c-med", "--c-mean", "--c-q", "--accent"].map(function (v) { return cs.getPropertyValue(v).trim() || "#888"; });
    var c = document.createElement("canvas");
    c.className = "confetti"; c.width = innerWidth; c.height = innerHeight;
    document.body.appendChild(c);
    var ctx = c.getContext("2d"), parts = [], N = many ? 160 : 60;
    for (var i = 0; i < N; i++) {
      var a = Math.random() * Math.PI * 2, s = 3 + Math.random() * (many ? 9 : 6);
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, w: 4 + Math.random() * 5, h: 6 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, col: colors[i % colors.length], life: 1 });
    }
    var t0 = performance.now(), last = t0;
    (function frame(t) {
      var dt = Math.min(32, t - last) / 16; last = t;
      ctx.clearRect(0, 0, c.width, c.height);
      parts.forEach(function (p) {
        p.vy += 0.25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= 0.012 * dt;
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (t - t0 < 1600) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }

  function renderQuiz(host) {
    var set = host.getAttribute("data-quiz"), qs = QUIZ[set];
    host.className = "widget";
    host.innerHTML = '<div class="w-head"><h3>' + (set === "final" ? "Quer durch alle Kapitel" : "Kurz geprüft") + ' <span class="w-badge">Quiz</span></h3></div><div class="quiz">' +
      qs.map(function (q, i) {
        var id = set + "-" + i;
        return '<div class="q" data-id="' + id + '"><p class="q-text">' + q.q + '</p><div class="q-opts">' +
          q.o.map(function (o, j) { return '<button type="button" class="chip" data-j="' + j + '">' + o + "</button>"; }).join("") +
          '</div><p class="q-why" hidden></p></div>';
      }).join("") + '</div><div class="chapter-foot">' +
      '<button type="button" class="btn btn-sm btn-ghost" data-reset>↺ Fragen zurücksetzen</button>' +
      (set === "final" ? '<button type="button" class="btn btn-sm btn-ghost" data-reset-all>↺ Ganze Seite zurücksetzen</button>' : "") +
      '<span class="small muted" data-score></span></div>';
    function score() {
      var n = qs.filter(function (q, i) { return solved[set + "-" + i]; }).length;
      $("[data-score]", host).textContent = n + " von " + qs.length + " richtig";
      return n;
    }
    $$(".q", host).forEach(function (qel, i) {
      var q = qs[i], id = qel.getAttribute("data-id");
      function showRight() {
        $$("button", qel).forEach(function (b) { if (+b.getAttribute("data-j") === q.a) b.classList.add("is-ok"); });
        var why = $(".q-why", qel); why.classList.add("is-ok");
        if (Array.isArray(q.w)) {
          why.innerHTML = "<b>Richtig! So rechnest du:</b><ol class=\"why-steps\">" + q.w.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol>";
        } else { why.innerHTML = "<b>Richtig!</b> " + q.w; }
        why.hidden = false;
      }
      if (solved[id]) showRight();
      $$("button", qel).forEach(function (b) {
        b.addEventListener("click", function () {
          var why = $(".q-why", qel);
          if (+b.getAttribute("data-j") === q.a) {
            showRight();
            replay(b, "pop"); replay(why, "fade-in");
            if (!solved[id]) {
              solved[id] = true; store.set("wkeit:quiz", solved);
              var all = progress() === total, block = score() === qs.length;
              celebrate(b, all || block);
              if (all) toast("Alle Fragen richtig! Yippie!!");
              else if (block) toast("Alle Fragen hier richtig! Yippie!");
            }
          } else {
            b.classList.add("is-miss"); replay(b, "shake");
            why.classList.remove("is-ok"); why.textContent = "Noch nicht. Probier eine andere Antwort."; why.hidden = false;
          }
        });
      });
    });
    $("[data-reset]", host).addEventListener("click", function () {
      qs.forEach(function (q, i) { delete solved[set + "-" + i]; });
      store.set("wkeit:quiz", solved); renderQuiz(host); progress();
    });
    var ra = $("[data-reset-all]", host);
    if (ra) ra.addEventListener("click", function () {
      solved = {}; store.set("wkeit:quiz", solved);
      $$("[data-quiz]").forEach(function (h) { if (QUIZ[h.getAttribute("data-quiz")]) renderQuiz(h); });
      progress(); toast("Alle Fragen zurückgesetzt.");
    });
    score();
  }
  function initQuiz() {
    $$("[data-quiz]").forEach(function (host) {
      var qs = QUIZ[host.getAttribute("data-quiz")]; if (!qs) return;
      total += qs.length;
      renderQuiz(host);
    });
    progress();
  }

  function start() {
    renderAll(document);
    initTheme(); initToc(); initLab(); initBuilder(); initPick(); initKalk(); initQuiz();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
