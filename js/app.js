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
      { id: "A", html: "A", t: "A", w: "A", r: function (x) { return x; } },
      { id: "B", html: "B", t: "B", w: "B", r: function (x, y) { return y; } },
      { id: "or", html: "A ∪ B", t: "A \\cup B", w: "A oder B", r: function (x, y) { return x || y; } },
      { id: "and", html: "A ∩ B", t: "A \\cap B", w: "A und B", r: function (x, y) { return x && y; } },
      { id: "amb", html: "A \\ B", t: "A \\setminus B", w: "A ohne B", r: function (x, y) { return x && !y; } },
      { id: "bma", html: "B \\ A", t: "B \\setminus A", w: "B ohne A", r: function (x, y) { return y && !x; } },
      { id: "sym", html: "A △ B", t: "A \\triangle B", w: "entweder A oder B", r: function (x, y) { return x !== y; } },
      { id: "na", html: "nicht A", t: "\\overline{A}", w: "nicht A", r: function (x) { return !x; } },
      { id: "nb", html: "nicht B", t: "\\overline{B}", w: "nicht B", r: function (x, y) { return !y; } }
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
      var w = "<b>" + op.w + "</b> · P = " + R.length + "/6";
      if (st.op === "and" && !R.length) w += " · disjunkt";
      $("#lab-words").innerHTML = w;
    }
    seg($("#lab-a"), EV, st.a, function (v) { st.a = v; draw(); });
    seg($("#lab-b"), EV, st.b, function (v) { st.b = v; draw(); });
    seg($("#lab-op"), OPS, st.op, function (v) { st.op = v; draw(); });
    draw();
  }

  /* ---------- σ-Algebra Schritt für Schritt ---------- */
  function initBuilder() {
    var box = $("#builder"); if (!box) return;
    var LBL = { "1,2,3,4": "A", "1,2": "B", "1,2,3,4,5,6": "Ω", "5,6": "nicht A", "3,4,5,6": "nicht B", "": "", "1,2,5,6": "B ∪ nicht A", "3,4": "A \\ B" };
    var ST = [
      { t: "Gegeben: A = {1, 2, 3, 4} und B = {1, 2}", add: [[1, 2, 3, 4], [1, 2]] },
      { t: "Regel 1: Ω kommt dazu", add: [[1, 2, 3, 4, 5, 6]] },
      { t: "Regel 2: alle Komplemente kommen dazu", add: [[5, 6], [3, 4, 5, 6], []] },
      { t: "Regel 3: {1, 2} ∪ {5, 6} = {1, 2, 5, 6} ist neu", add: [[1, 2, 5, 6]] },
      { t: "Regel 2: Komplement von {1, 2, 5, 6} = {3, 4} ist neu", add: [[3, 4]] },
      { t: "Nichts Neues mehr: fertig, 8 Ereignisse", add: [] }
    ];
    var i = 0;
    function draw() {
      $("#b-steps").innerHTML = ST.slice(0, i + 1).map(function (s, j) {
        return '<li class="' + (j < i ? "is-done" : "is-active") + '"><div>' + s.t + "</div></li>";
      }).join("");
      var all = [];
      ST.slice(0, i + 1).forEach(function (s, j) { s.add.forEach(function (x) { all.push({ s: x, isNew: j === i }); }); });
      all.sort(function (p, q) { return p.s.length - q.s.length || key(p.s).localeCompare(key(q.s)); });
      $("#b-sets").innerHTML = all.map(function (o) {
        var l = LBL[key(o.s)];
        return '<span class="set-chip' + (o.isNew ? " is-new" : "") + '">' + plainSet(o.s) + (l ? "<small>" + l + "</small>" : "") + "</span>";
      }).join("");
      $("#b-count").textContent = String(all.length);
      $("#b-blocks").hidden = i !== ST.length - 1;
      $("#b-back").disabled = i === 0;
      $("#b-next").disabled = i === ST.length - 1;
      if (i === ST.length - 1) toast("Yippie!");
    }
    $("#b-next").addEventListener("click", function () { if (i < ST.length - 1) { i++; draw(); } });
    $("#b-back").addEventListener("click", function () { if (i > 0) { i--; draw(); } });
    $("#b-reset").addEventListener("click", function () { i = 0; draw(); });
    draw();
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
        fb.textContent = "Richtig!";
        toast("Yippie!");
      } else {
        fb.className = "feedback miss";
        var parts = [];
        if (miss.length) parts.push(miss.length + " fehlt");
        if (extra.length) parts.push(extra.length + " zu viel");
        fb.textContent = parts.join(", ");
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
      abc: { wdh: "1", rf: "1", n: 3, k: 2 },
      toto: { wdh: "1", rf: "1", n: 3, k: 11 },
      pferd: { wdh: "0", rf: "1", n: 12, k: 5 },
      lotto: { wdh: "0", rf: "0", n: 49, k: 6 },
      hand: { wdh: "0", rf: "0", n: 50, k: 2 },
      kugeln: { wdh: "0", rf: "0", n: 5, k: 3 },
      wuerfel: { wdh: "1", rf: "0", n: 6, k: 3 }
    };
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
      var res = $("#k-res"), calc = $("#k-calc"), en = $("#k-enum");
      en.innerHTML = "";
      if (!(n >= 1 && n <= 200 && k >= 0 && k <= 200)) { res.textContent = "Bitte n zwischen 1 und 200 und k zwischen 0 und 200."; calc.textContent = ""; return; }
      if (st.wdh === "0" && k > n) { res.textContent = "Ohne Wiederholung geht k ≤ n."; calc.textContent = ""; return; }
      if (n <= 8 && k >= 1 && k <= 4) {
        var items = listAll(n, k, st.wdh === "1", st.rf === "1");
        if (items.length <= 60) {
          en.innerHTML = '<p class="small muted">Alle Auswahlen aus {' + "abcdefgh".slice(0, n).split("").join(", ") + "}:</p>" +
            '<div class="enum">' + items.map(function (x) { return '<span class="set-chip">' + x + "</span>"; }).join("") + "</div>";
        }
      }
      var r, t;
      if (st.wdh === "1" && st.rf === "1") { r = BigInt(n) ** BigInt(k); t = n + "^{" + k + "}"; }
      else if (st.wdh === "0" && st.rf === "1") { r = fact(n) / fact(n - k); t = "\\frac{" + n + "!}{(" + n + "-" + k + ")!} = \\frac{" + n + "!}{" + (n - k) + "!}"; }
      else if (st.wdh === "0" && st.rf === "0") { r = fact(n) / (fact(k) * fact(n - k)); t = "\\binom{" + n + "}{" + k + "} = \\frac{" + n + "!}{" + k + "!\\," + (n - k) + "!}"; }
      else { r = fact(n - 1 + k) / (fact(k) * fact(n - 1)); t = "\\binom{" + n + "-1+" + k + "}{" + k + "} = \\binom{" + (n - 1 + k) + "}{" + k + "}"; }
      tex(calc, t + " =", true);
      res.textContent = r.toLocaleString("de-DE") + (r === 1n ? " Möglichkeit" : " Möglichkeiten");
    }
    $$("#k-wdh button").forEach(function (b) { b.addEventListener("click", function () { st.wdh = b.getAttribute("data-v"); setSeg("k-wdh", st.wdh); note = ""; draw(); }); });
    $$("#k-rf button").forEach(function (b) { b.addEventListener("click", function () { st.rf = b.getAttribute("data-v"); setSeg("k-rf", st.rf); note = ""; draw(); }); });
    ["#k-n", "#k-k"].forEach(function (s) { $(s).addEventListener("input", function () { note = ""; draw(); }); });
    $$("[data-ex]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var e = EX[b.getAttribute("data-ex")];
        st.wdh = e.wdh; st.rf = e.rf; setSeg("k-wdh", e.wdh); setSeg("k-rf", e.rf);
        $("#k-n").value = e.n; $("#k-k").value = e.k; draw();
      });
    });
    setSeg("k-wdh", st.wdh); setSeg("k-rf", st.rf); draw();
  }

  /* ---------- Quiz ---------- */
  var QUIZ = {
    mengen: [
      { q: "A = {1, 2, 3} und B = {3, 4}. Was ist A ∩ B?", o: ["{3}", "{1, 2, 3, 4}", "{1, 2}", "∅"], a: 0 },
      { q: "Ω = {1, …, 6} und A = {2, 4, 6}. Was ist das Komplement von A?", o: ["{2, 4, 6}", "{1, 3, 5}", "∅", "Ω"], a: 1 },
      { q: "Sind {1, 2} und {3, 4} disjunkt?", o: ["ja", "nein"], a: 0 },
      { q: "Würfel: Sind {1, 2} und {3, 4} komplementär?", o: ["ja", "nein"], a: 1 },
      { q: "Würfel: Sind {1, 3, 5} und {2, 4, 6} komplementär?", o: ["ja", "nein"], a: 0 },
      { q: "A = {a, b}, B = {b, c}, C = {a, c}. Sind sie paarweise disjunkt?", o: ["ja", "nein"], a: 1 }
    ],
    experiment: [
      { q: "Was ist ein Ereignis?", o: ["ein einzelnes Ergebnis", "eine Teilmenge von Ω", "eine Wahrscheinlichkeit"], a: 1 },
      { q: "Du würfelst eine 5. Ist das Ereignis {1, 3, 5} eingetreten?", o: ["ja", "nein"], a: 0 },
      { q: "Welches Ereignis tritt immer ein?", o: ["∅", "Ω", "{6}"], a: 1 }
    ],
    wkeit: [
      { q: "P(A) = 0,3. Wie groß ist P(nicht A)?", o: ["0,3", "0,7", "1,3"], a: 1 },
      { q: "P(A) = 0,5, P(B) = 0,4, P(A ∩ B) = 0,2. Wie groß ist P(A ∪ B)?", o: ["0,9", "0,7", "0,2"], a: 1 },
      { q: "Wann darfst du P(A ∪ B) = P(A) + P(B) rechnen?", o: ["immer", "nur wenn A und B disjunkt sind", "nie"], a: 1 }
    ],
    kombi: [
      { q: "Lotto 6 aus 49: Welcher Fall ist das?", o: ["mit Wiederholung, Reihenfolge wichtig", "ohne Wiederholung, Reihenfolge wichtig", "ohne Wiederholung, Reihenfolge egal"], a: 2 },
      { q: "50 Personen geben sich alle die Hand. Wie oft werden Hände geschüttelt?", o: ["2500", "2450", "1225"], a: 2 },
      { q: "Wie viel ist 0! ?", o: ["0", "1"], a: 1 }
    ],
    final: [
      { q: "Woraus besteht ein Wahrscheinlichkeitsraum?", o: ["Mittelwert, Varianz, n", "Ergebnismenge, σ-Algebra, Wahrscheinlichkeitsmaß", "A, B und C"], a: 1 },
      { q: "A ist ein Ereignis, nicht ∅ und nicht Ω. Wie viele Ereignisse hat die kleinste σ-Algebra, die A enthält?", o: ["2", "4", "8"], a: 1 },
      { q: "Zweimal eine Münze werfen. Wie viele Ergebnisse hat Ω?", o: ["2", "3", "4"], a: 2 },
      { q: "Fairer Würfel: Wie groß ist P(gerade Zahl)?", o: ["1/6", "1/3", "1/2"], a: 2 },
      { q: "Zwei Würfel, Ω = Augensumme {2, …, 12}. Ist das ein Laplace-Experiment?", o: ["ja", "nein"], a: 1 },
      { q: "3 rote und 2 grüne Kugeln: Wie viele Anordnungen gibt es?", o: ["10", "60", "120"], a: 0 },
      { q: "Welcher R-Befehl zieht mit Zurücklegen?", o: ["sample(1:6, 3)", "sample(1:6, 3, replace = TRUE)", "choose(6, 3)"], a: 1 }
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
  function initQuiz() {
    $$("[data-quiz]").forEach(function (host) {
      var set = host.getAttribute("data-quiz"), qs = QUIZ[set]; if (!qs) return;
      total += qs.length;
      host.className = "widget";
      host.innerHTML = '<div class="w-head"><h3>Kurzer Check</h3><p class="w-sub">Klick auf die richtige Antwort.</p></div><div class="quiz">' +
        qs.map(function (q, i) {
          var id = set + "-" + i;
          return '<div class="q" data-id="' + id + '"><p class="q-text">' + q.q + '</p><div class="q-opts">' +
            q.o.map(function (o, j) { return '<button type="button" class="chip" data-j="' + j + '">' + o + "</button>"; }).join("") +
            '</div><p class="q-why" hidden></p></div>';
        }).join("") + "</div>";
      $$(".q", host).forEach(function (qel, i) {
        var q = qs[i], id = qel.getAttribute("data-id");
        function showRight() {
          $$("button", qel).forEach(function (b) { if (+b.getAttribute("data-j") === q.a) b.classList.add("is-ok"); });
          var why = $(".q-why", qel); why.textContent = "Richtig!"; why.hidden = false;
        }
        if (solved[id]) showRight();
        $$("button", qel).forEach(function (b) {
          b.addEventListener("click", function () {
            if (+b.getAttribute("data-j") === q.a) {
              showRight();
              if (!solved[id]) {
                solved[id] = true; store.set("wkeit:quiz", solved);
                if (progress() === total) toast("Alle Fragen richtig! Yippie!!");
              }
            } else {
              b.classList.add("is-miss");
              var why = $(".q-why", qel); why.textContent = "Nochmal."; why.hidden = false;
            }
          });
        });
      });
    });
    progress();
  }

  function start() {
    renderAll(document);
    initTheme(); initToc(); initLab(); initBuilder(); initPick(); initKalk(); initQuiz();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
