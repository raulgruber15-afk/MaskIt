// Pruefhinweis auf KI-Seiten.
//
// Was jemand in das Eingabefeld einer KI-Seite schreibt oder einfuegt, oder
// als Datei anhaengt, laesst dieses Skript von der installierten MaskIt-App
// pruefen (ueber `hintergrund.js`, nur 127.0.0.1) und zeigt das Ergebnis in
// einem kleinen Hinweis ueber dem Feld:
//
//   rot    Personendaten erkannt. Knopf «Pseudonymisieren» ersetzt den Text
//          im Feld durch die maskierte Fassung.
//   gruen  keine Personendaten erkannt (und wie viele Platzhalter drin sind)
//   grau   MaskIt laeuft nicht, nichts geprueft
//
// Ins Feld geschrieben wird NUR auf Klick auf «Pseudonymisieren», und nur in
// `ersetzen()`. Danach wird nachgelesen: steht nicht genau der maskierte Text
// im Feld, bleibt der Hinweis rot und sagt es. Gesendet wird nie: das tut der
// Mensch. `tests/test_app.py` haelt das fest.
//
// Zurueck geht es per Rechtsklick auf die markierte Antwort der KI
// («MaskIt: Antwort zurückübersetzen»). Das Woerterbuch dazu liegt im
// Hintergrund, nur im Arbeitsspeicher und nur fuer diesen Tab.
"use strict";

(() => {
  if (window.__maskitPruefhinweis) return;
  window.__maskitPruefhinweis = true;

  const WARTEN_MS = 700;
  const MAX_DATEI = 25 * 1024 * 1024;   // wie MAX_UPLOAD in app/serve.py

  // -- Der Hinweis (Shadow DOM, damit die Seite ihn nicht umgestaltet) -----

  const wirt = document.createElement("maskit-pruefhinweis");
  const schatten = wirt.attachShadow({ mode: "closed" });
  const stil = document.createElement("style");
  stil.textContent = `
    :host { all: initial; }
    .kasten {
      position: fixed; z-index: 2147483647; max-width: 28rem; box-sizing: border-box;
      display: flex; gap: .5rem; align-items: flex-start;
      padding: .5rem .65rem; border-radius: 8px;
      font: 13px/1.4 system-ui, "Segoe UI", sans-serif; color: #1d2733;
      background: #fff; border: 1px solid #cfd6de;
      box-shadow: 0 4px 16px rgba(0,0,0,.15);
    }
    .kasten[hidden], [hidden] { display: none !important; }
    .kasten { cursor: grab; user-select: none; -webkit-user-select: none; }
    .kasten.zieht { cursor: grabbing; opacity: .92; }
    .kasten button, .kasten pre { cursor: pointer; }
    .kasten pre { user-select: text; -webkit-user-select: text; cursor: text; }
    .griff { color: #8a96a3; font-size: 14px; line-height: 16px; letter-spacing: -2px; }
    .rot   { border-left: 5px solid #d64545; background: #fff5f5; }
    .gruen { border-left: 5px solid #2e9d5b; background: #f3fbf6; }
    .grau  { border-left: 5px solid #8a96a3; }
    .text { flex: 1; min-width: 0; }
    .titel { font-weight: 600; }
    .klein { color: #5b6876; font-size: 12px; margin-top: .15rem; }
    .knoepfe { display: flex; flex-wrap: wrap; gap: .4rem .75rem; align-items: center; margin-top: .4rem; }
    .knoepfe button { white-space: nowrap; }
    button {
      font: inherit; border: 0; background: none; cursor: pointer;
      color: #2f80ed; padding: 0; text-decoration: underline;
    }
    button.haupt {
      background: #2f80ed; color: #fff; text-decoration: none;
      padding: .3rem .8rem; border-radius: 6px; font-weight: 600;
    }
    button.haupt:disabled { opacity: .6; cursor: default; }
    .zu { color: #5b6876; text-decoration: none; font-size: 16px; line-height: 1; }
    pre {
      white-space: pre-wrap; word-break: break-word; max-height: 14rem;
      overflow: auto; margin: .4rem 0 0; padding: .4rem; border-radius: 6px;
      background: rgba(0,0,0,.04); font: 12px/1.4 system-ui, sans-serif;
    }
    @media (prefers-color-scheme: dark) {
      .kasten { color: #e6e9ed; background: #1f262e; border-color: #39434e; }
      .rot { background: #3a1f22; } .gruen { background: #18301f; }
      .klein, .zu { color: #9aa7b4; }
      pre { background: rgba(255,255,255,.06); }
    }`;
  const kasten = document.createElement("div");
  kasten.className = "kasten";
  kasten.hidden = true;
  kasten.setAttribute("role", "status");
  const marke = document.createElement("img");
  marke.src = chrome.runtime.getURL("symbole/symbol-16.png");
  marke.width = 16; marke.height = 16; marke.alt = "MaskIt";
  marke.draggable = false;
  const griff = document.createElement("span");
  griff.className = "griff"; griff.textContent = "⋮⋮";
  griff.title = "Ziehen zum Verschieben. Doppelklick: zurück neben das Eingabefeld.";
  const text = document.createElement("div");
  text.className = "text";
  const titel = document.createElement("div");
  titel.className = "titel";
  const zeile = document.createElement("div");
  zeile.className = "klein";
  const vorschau = document.createElement("pre");
  const knoepfe = document.createElement("div");
  knoepfe.className = "knoepfe";
  const pseudo = document.createElement("button");
  pseudo.type = "button"; pseudo.className = "haupt";
  pseudo.textContent = "Pseudonymisieren";
  const kopieren = document.createElement("button");
  kopieren.type = "button"; kopieren.className = "haupt";
  kopieren.textContent = "Kopieren";
  const seitenleiste = document.createElement("button");
  seitenleiste.type = "button";
  seitenleiste.textContent = "In MaskIt öffnen";
  const zu = document.createElement("button");
  zu.type = "button"; zu.className = "zu"; zu.textContent = "×";
  zu.title = "Hinweis schliessen";
  knoepfe.append(pseudo, kopieren, seitenleiste);
  text.append(titel, zeile, vorschau, knoepfe);
  kasten.append(griff, marke, text, zu);
  schatten.append(stil, kasten);

  let feld = null;          // das Feld, ueber dem der Hinweis steht
  let lauf = 0;             // nur die Antwort auf die letzte Frage zaehlt
  let warten = null;
  let aufgabe = null;       // was «Pseudonymisieren» tut: Text oder Datei
  let zumKopieren = "";
  let auswahl = "";         // markierter Text beim letzten Rechtsklick

  function zeigen(farbe, kopf, unten, knoepfeAn = {}) {
    kasten.className = "kasten " + farbe;
    titel.textContent = kopf;
    zeile.textContent = unten || "";
    zeile.hidden = !unten;
    vorschau.textContent = knoepfeAn.vorschau || "";
    vorschau.hidden = !knoepfeAn.vorschau;
    pseudo.hidden = !knoepfeAn.pseudo;
    pseudo.disabled = false;
    pseudo.textContent = knoepfeAn.pseudoText || "Pseudonymisieren";
    kopieren.hidden = !knoepfeAn.kopieren;
    kopieren.textContent = "Kopieren";
    seitenleiste.hidden = !knoepfeAn.seitenleiste;
    knoepfe.hidden = pseudo.hidden && kopieren.hidden && seitenleiste.hidden;
    if (!wirt.isConnected) document.documentElement.append(wirt);
    kasten.hidden = false;
    platzieren();
  }

  function verstecken() { kasten.hidden = true; }

  // Der sichtbare Teil des Eingabebereichs. Editoren scrollen ihren Inhalt
  // in einem Rahmen; dessen Oberkante ist dann tiefer als die des Editors,
  // und der Hinweis lag ueber dem Text (Befund Raul 7.12.2026). Massgebend
  // ist darum der umgebende Rahmen (Formular) und jeder scrollende Vorfahre.
  function sichtbar(el) {
    const rahmen = el.closest("form");
    if (rahmen) {
      const r = rahmen.getBoundingClientRect();
      if (r.height > 0 && r.height < window.innerHeight * 0.8) return r;
    }
    const r = el.getBoundingClientRect();
    let oben = r.top;
    for (let v = el.parentElement; v && v !== document.body; v = v.parentElement) {
      const y = getComputedStyle(v).overflowY;
      if (y === "auto" || y === "scroll" || y === "hidden") {
        oben = Math.max(oben, v.getBoundingClientRect().top);
        break;
      }
    }
    return { top: oben, bottom: r.bottom, left: r.left, right: r.right };
  }

  // Wohin der Hinweis gehoert: SEITLICH neben den Eingabebereich, damit er
  // weder das Feld noch den Text darueber verdeckt (Wunsch Raul 7.12.2026).
  // Rechts, sonst links, sonst oben rechts in der Ecke. Hat man ihn
  // verschoben, bleibt er dort (je Website, auch nach dem Neuladen).
  let eigeneLage = null;    // {x, y} nach dem Verschieben
  const LAGE = "lage:" + location.host;
  chrome.storage.local.get(LAGE).then((d) => {
    if (d && d[LAGE]) { eigeneLage = d[LAGE]; platzieren(); }
  }).catch(() => {});

  function platzieren() {
    if (kasten.hidden) return;
    const h = kasten.offsetHeight || 48;
    let b = kasten.offsetWidth || 300;
    let oben, links;
    if (eigeneLage) {
      oben = eigeneLage.y; links = eigeneLage.x;
    } else {
      const r = feld && feld.isConnected ? sichtbar(feld) : null;
      const RAND = 12, MIN = 240;
      const rechts = r ? window.innerWidth - r.right - 2 * RAND : 0;
      const linksFrei = r ? r.left - 2 * RAND : 0;
      if (r && rechts >= MIN) {
        kasten.style.maxWidth = Math.min(rechts, 448) + "px";
        b = kasten.offsetWidth;
        links = r.right + RAND;
        oben = r.bottom - kasten.offsetHeight;
      } else if (r && linksFrei >= MIN) {
        kasten.style.maxWidth = Math.min(linksFrei, 448) + "px";
        b = kasten.offsetWidth;
        links = r.left - RAND - b;
        oben = r.bottom - kasten.offsetHeight;
      } else {
        kasten.style.maxWidth = "";
        b = kasten.offsetWidth || b;
        links = window.innerWidth - b - 16;
        oben = 64;
      }
    }
    const hoehe = kasten.offsetHeight || h;
    oben = Math.max(8, Math.min(oben, window.innerHeight - hoehe - 8));
    links = Math.max(8, Math.min(links, window.innerWidth - b - 8));
    kasten.style.top = oben + "px";
    kasten.style.left = links + "px";
  }

  // Verschieben: am Hinweis ziehen (nicht an Knoepfen oder der Vorschau).
  let ziehen = null;
  kasten.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button, pre")) return;
    const q = kasten.getBoundingClientRect();
    ziehen = { dx: e.clientX - q.left, dy: e.clientY - q.top, id: e.pointerId };
    kasten.setPointerCapture(e.pointerId);
    kasten.classList.add("zieht");
  });
  kasten.addEventListener("pointermove", (e) => {
    if (!ziehen || e.pointerId !== ziehen.id) return;
    eigeneLage = { x: Math.round(e.clientX - ziehen.dx), y: Math.round(e.clientY - ziehen.dy) };
    platzieren();
  });
  function loslassen(e) {
    if (!ziehen || e.pointerId !== ziehen.id) return;
    ziehen = null;
    kasten.classList.remove("zieht");
    if (eigeneLage) chrome.storage.local.set({ [LAGE]: eigeneLage }).catch(() => {});
  }
  kasten.addEventListener("pointerup", loslassen);
  kasten.addEventListener("pointercancel", loslassen);
  kasten.addEventListener("dblclick", (e) => {
    if (e.target.closest("button, pre")) return;
    eigeneLage = null;
    chrome.storage.local.remove(LAGE).catch(() => {});
    platzieren();
  });

  window.addEventListener("resize", platzieren, { passive: true });
  window.addEventListener("scroll", platzieren, { passive: true, capture: true });

  zu.addEventListener("click", verstecken);
  seitenleiste.addEventListener("click", () => {
    chrome.runtime.sendMessage({ art: "seitenleiste" });
  });
  kopieren.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(zumKopieren);
      kopieren.textContent = "Kopiert";
    } catch (e) {
      kopieren.textContent = "Nicht kopiert: bitte markieren";
    }
  });

  function gross(s) { return s[0].toUpperCase() + s.slice(1); }

  function liste(arten) {
    return arten.map((a) => (a.anzahl > 1 ? `${a.bezeichnung} (${a.anzahl})`
                                           : a.bezeichnung)).join(", ");
  }

  // Nach dem Neuladen oder Aktualisieren der Erweiterung laeuft in offenen
  // Tabs noch das alte Skript; `sendMessage` wirft dann sofort. Ohne Abfangen
  // blieb der Hinweis stumm (Befund Raul 6.12.2026).
  function senden(nachricht) {
    return new Promise((fertig) => {
      try {
        chrome.runtime.sendMessage(nachricht, (a) =>
          fertig(chrome.runtime.lastError ? { zustand: "aus" } : a));
      } catch (e) {
        fertig({ zustand: "veraltet" });
      }
    });
  }

  function ergebnis(a, wovon, datei) {
    if (a && a.zustand === "veraltet") {
      zeigen("grau", "MaskIt wurde aktualisiert: bitte diese Seite neu laden (F5).",
             "Bis dahin prüft die Erweiterung in diesem Tab nichts.");
      return;
    }
    if (!a || a.zustand === "aus") {
      zeigen("grau", "MaskIt läuft nicht: " + wovon + " wird nicht geprüft.",
             "MaskIt starten, dann prüft die Erweiterung wieder.");
      return;
    }
    if (a.zustand !== "ok") {
      zeigen("grau", "MaskIt konnte " + wovon + " nicht prüfen.", a.meldung || "");
      return;
    }
    const grenze = a.ohne_modell
      ? "MaskIt läuft ohne Modell: nur Prüfsummen und Muster, Namen und Adressen werden nicht erkannt."
      : "Geprüft lokal durch MaskIt. Keine Erkennung ist vollständig: bitte trotzdem ansehen.";
    if (a.fundstellen > 0) {
      const n = a.fundstellen === 1 ? "1 Personendatum" : `${a.fundstellen} Personendaten`;
      aufgabe = datei ? { datei } : { text: true };
      zeigen("rot", `⚠ ${gross(wovon)}: ${n} erkannt, nicht pseudonymisiert`,
             liste(a.arten) + (datei
               ? ". «Als maskierten Text einfügen» setzt den Inhalt maskiert ins Feld; die Datei selbst bitte aus dem Chat entfernen."
               : "."),
             { pseudo: true, seitenleiste: true,
               pseudoText: datei ? "Als maskierten Text einfügen" : "Pseudonymisieren" });
    } else {
      aufgabe = null;
      const ph = a.platzhalter > 0
        ? ` ${a.platzhalter} Platzhalter: pseudonymisiert.` : "";
      const zurueck = a.platzhalter > 0
        ? " Die Antwort der KI: markieren, Rechtsklick, «MaskIt: Antwort zurückübersetzen»." : "";
      zeigen("gruen", `✓ ${gross(wovon)}: keine Personendaten erkannt.${ph}`, grenze + zurueck);
    }
  }

  // -- Eingabefelder ------------------------------------------------------

  // Das Feld zu einem Element: ein <textarea> oder das AEUSSERSTE Element
  // mit `contenteditable` (ChatGPT, Claude, Gemini nutzen solche Editoren).
  function feldVon(ziel) {
    if (!(ziel instanceof Element)) return null;
    if (ziel instanceof HTMLTextAreaElement) return ziel;
    if (ziel instanceof HTMLInputElement) return null;   // Suche, Passwort ...
    let el = ziel.closest("[contenteditable]");
    if (!el || el.getAttribute("contenteditable") === "false") return null;
    while (el.parentElement && el.parentElement.closest("[contenteditable]") &&
           el.parentElement.closest("[contenteditable]").getAttribute("contenteditable") !== "false") {
      el = el.parentElement.closest("[contenteditable]");
    }
    return el;
  }

  function inhalt(el) {
    return el instanceof HTMLTextAreaElement ? el.value : (el.innerText || "");
  }

  function pruefeFeld(el) {
    clearTimeout(warten);
    warten = setTimeout(async () => {
      const t = inhalt(el);
      const nr = ++lauf;
      if (t.trim().length < 3) { verstecken(); return; }
      const a = await senden({ art: "text", text: t });
      if (nr === lauf) ergebnis(a, "der Text");
    }, WARTEN_MS);
  }

  // Geprueft wird nur, was hineinkopiert oder hineingezogen wird, nicht was
  // man selbst tippt (Wunsch Raul 7.12.2026). Ausnahmen beim Tippen: steht
  // ein roter Hinweis, prueft MaskIt weiter, damit er nach dem Korrigieren
  // gruen wird; wird das Feld leer (gesendet), verschwindet der Hinweis.
  function geaendert(e, eingefuegt) {
    const el = feldVon(e.target);
    if (!el) return;
    if (!eingefuegt) {
      if (el !== feld || kasten.hidden) return;
      if (!inhalt(el).trim()) { clearTimeout(warten); lauf++; verstecken(); return; }
      if (!kasten.classList.contains("rot")) return;
    }
    feld = el;
    pruefeFeld(el);
  }
  document.addEventListener("input", (e) => {
    const art = e.inputType || "";
    geaendert(e, art === "insertFromPaste" || art === "insertFromDrop"
    );
  }, true);
  document.addEventListener("paste", (e) => {
    const dateien = e.clipboardData && e.clipboardData.files;
    if (dateien && dateien.length) dateienPruefen(dateien, e.target);
    else geaendert(e, true);
  }, true);
  document.addEventListener("drop", (e) => {
    const dateien = e.dataTransfer && e.dataTransfer.files;
    if (!(dateien && dateien.length)) geaendert(e, true);
  }, true);

  // -- Pseudonymisieren ----------------------------------------------------

  // Leerraum zaehlt nicht: Editoren machen aus Zeilen Absaetze und zurueck.
  function gleich(a, b) {
    const n = (s) => s.replace(/\s+/g, " ").trim();
    return n(a) === n(b);
  }

  // Kurz warten, bis der Editor der Seite fertig ist: manche setzen den
  // Inhalt erst danach (oder wieder zurueck).
  const atmen = () => new Promise((f) => setTimeout(f, 150));

  // Die EINZIGE Stelle, die ins Feld schreibt. Erst ueber den Weg, den die
  // Seite selbst versteht (Einfuegen), dann ueber `insertText`. Gibt zurueck,
  // ob danach genau `neu` im Feld steht.
  async function ersetzen(el, neu) {
    el.focus();
    const alles = () => {
      if (el instanceof HTMLTextAreaElement) { el.select(); return; }
      const r = document.createRange();
      r.selectNodeContents(el);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    };
    alles();
    // Editoren wie Lexical uebernehmen die Auswahl erst mit `selectionchange`.
    await atmen();
    if (!(el instanceof HTMLTextAreaElement)) {
      // `innerText` trennt Absaetze mit einer Leerzeile; beim Einfuegen wird
      // aus jeder Zeile ein Absatz. Sonst kaeme je eine leere Zeile dazu.
      const dt = new DataTransfer();
      dt.setData("text/plain", neu.replace(/\n\n/g, "\n"));
      el.dispatchEvent(new ClipboardEvent("paste", {
        clipboardData: dt, bubbles: true, cancelable: true }));
      await atmen();
      if (gleich(inhalt(el), neu)) return true;
      el.focus();
      alles();
      await atmen();
    }
    document.execCommand("insertText", false, neu);
    await atmen();
    return gleich(inhalt(el), neu);
  }

  pseudo.addEventListener("click", async () => {
    if (kasten.classList.contains("antwort")) {
      // Markiert? Dann genau das. Sonst die ganze letzte Antwort.
      const markiert = String(window.getSelection() || "");
      const t = markiert.trim() && zaehlen(markiert) ? markiert
        : (antwort && antwort.isConnected ? antwort.innerText : "");
      zurueckuebersetzen(t);
      return;
    }
    const el = feld && feld.isConnected ? feld : null;
    if (!aufgabe || !el) {
      zeigen("rot", "Kein Eingabefeld gefunden.",
             "Bitte ins Eingabefeld klicken und den Text noch einmal einfügen.");
      return;
    }
    pseudo.disabled = true;
    pseudo.textContent = "Pseudonymisiere …";
    const vorher = inhalt(el);
    const a = aufgabe.datei
      ? await senden({ art: "maskieren_datei", ...aufgabe.datei })
      : await senden({ art: "maskieren", text: vorher });
    if (!a || a.zustand !== "ok" || typeof a.maskiert !== "string") {
      zeigen("rot", "⚠ Nicht pseudonymisiert: MaskIt hat nicht geantwortet.",
             a && a.zustand === "veraltet"
               ? "MaskIt wurde aktualisiert: bitte diese Seite neu laden (F5). Der Text im Feld ist unverändert. Nicht senden."
               : a && a.meldung ? a.meldung : "Der Text im Feld ist unverändert. Nicht senden.",
             { pseudo: true, seitenleiste: true });
      return;
    }
    // Hat sich das Feld waehrenddessen geaendert, nichts ueberschreiben.
    if (!aufgabe.datei && inhalt(el) !== vorher) {
      zeigen("rot", "⚠ Nicht pseudonymisiert: der Text hat sich inzwischen geändert.",
             "Bitte noch einmal «Pseudonymisieren» drücken.", { pseudo: true });
      return;
    }
    const neu = aufgabe.datei
      ? (vorher.trim() ? vorher.replace(/\s+$/, "") + "\n\n" : "") + a.maskiert
      : a.maskiert;
    lauf++;                       // eine laufende Pruefung des alten Texts zaehlt nicht mehr
    clearTimeout(warten);
    const geklappt = await ersetzen(el, neu);
    lauf++;                       // die Eingabe-Ereignisse beim Ersetzen pruefen nichts Neues
    clearTimeout(warten);
    if (geklappt) {
      aufgabe = null;
      bekannteLaden();
      zeigen("gruen", `✓ Pseudonymisiert: ${a.ersetzt === 1 ? "1 Personendatum" : a.ersetzt + " Personendaten"} durch Platzhalter ersetzt.`,
             "Jetzt ansehen und senden. Die Antwort der KI: markieren, Rechtsklick, «MaskIt: Antwort zurückübersetzen».");
      pruefeFeld(el);             // und gleich noch einmal unabhaengig pruefen
    } else {
      zumKopieren = neu;
      zeigen("rot", "⚠ Ersetzen hat auf dieser Seite nicht geklappt. Text NICHT pseudonymisiert.",
             "Bitte das Feld leeren, «Kopieren» drücken und den maskierten Text selbst einfügen.",
             { kopieren: true, vorschau: neu });
    }
  });

  // -- Dateien ------------------------------------------------------------

  function base64(datei) {
    return new Promise((fertig, fehl) => {
      const r = new FileReader();
      r.onload = () => fertig(String(r.result).split(",", 2)[1] || "");
      r.onerror = () => fehl(r.error);
      r.readAsDataURL(datei);
    });
  }

  async function dateienPruefen(dateien, ziel) {
    const nah = feldVon(ziel) || feldVon(document.activeElement);
    if (nah) feld = nah;
    for (const d of Array.from(dateien)) {
      const wovon = `die Datei «${d.name}»`;
      const nr = ++lauf;
      if (d.size > MAX_DATEI) {
        zeigen("grau", `${gross(wovon)} ist zu gross zum Prüfen.`,
               "MaskIt prüft Dateien bis 25 MB.");
        continue;
      }
      zeigen("grau", `MaskIt prüft ${wovon} …`, "");
      const inhaltB64 = await base64(d).catch(() => null);
      if (inhaltB64 === null) continue;
      const datei = { name: d.name, typ: d.type, inhalt: inhaltB64 };
      const antwort = await senden({ art: "datei", ...datei });
      if (nr === lauf) ergebnis(antwort, wovon, datei);
    }
  }
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.type === "file" && t.files && t.files.length) {
      dateienPruefen(t.files, document.activeElement);
    }
  }, true);
  document.addEventListener("drop", (e) => {
    const dateien = e.dataTransfer && e.dataTransfer.files;
    if (dateien && dateien.length) dateienPruefen(dateien, e.target);
  }, true);

  // -- Zurueckuebersetzen --------------------------------------------------
  //
  // Sobald auf der Seite (ausserhalb des Eingabefelds) Platzhalter stehen,
  // die in diesem Tab vergeben wurden, bietet der Hinweis «Zurückübersetzen»
  // an: fuer die markierte Stelle, sonst fuer die letzte Antwort der KI.
  // Die Seite selbst bleibt unveraendert; der Text mit den Originalwerten
  // steht nur im Hinweis, mit «Kopieren». Dazu bleibt der Rechtsklick
  // («MaskIt: Antwort zurückübersetzen»).

  let bekannte = new Set();   // vergebene Platzhalter dieses Tabs, ohne Werte
  let antwort = null;         // Element der letzten Antwort mit Platzhaltern
  let gezeigt = "";           // wofuer der Knopf zuletzt angeboten wurde
  let suchen = null;

  async function bekannteLaden() {
    const a = await senden({ art: "platzhalter" });
    bekannte = new Set((a && a.platzhalter) || []);
  }

  // Die Huelle einer Nachricht: bekannte Markierungen der grossen KI-Seiten,
  // sonst drei Ebenen ueber dem Textknoten.
  // Eindeutige Kennzeichen einer Nachricht zuerst; die Klassen-Muster nur,
  // wenn keines passt. Steht der Platzhalter in einer Tabelle, wird von
  // ausserhalb der Tabelle gesucht: sonst traf ein Klassenname an einer
  // Zeile oder Zelle, und zurueckuebersetzt wurde nur diese Zeile
  // (Befund Raul 8.12.2026, Tabelle in der Antwort von ChatGPT).
  const NACHRICHT = [
    '[data-message-author-role]', "article", "model-response", "message-content",
    "[data-is-streaming]", ".font-claude-response", ".font-claude-message",
  ].join(",");
  const NACHRICHT_KLASSE = [
    '[class*="markdown"]', '[class*="message"]', '[class*="response"]',
  ].join(",");
  const TABELLE = "table, thead, tbody, tfoot, tr, td, th, ul, ol, li, pre";

  function huelle(knoten) {
    const el = knoten.parentElement;
    if (!el) return null;
    let start = el;
    for (let t = start.closest(TABELLE); t; t = t.parentElement && t.parentElement.closest(TABELLE)) {
      start = t.parentElement || t;
    }
    const stark = start.closest(NACHRICHT);
    if (stark && stark !== document.body) return stark;
    const schwach = start.closest(NACHRICHT_KLASSE);
    if (schwach && schwach !== document.body && !schwach.matches(TABELLE)) return schwach;
    let e = start;
    for (let i = 0; i < 3 && e && e.parentElement && e.parentElement !== document.body; i++) {
      e = e.parentElement;
    }
    return e;
  }

  function imEingabefeld(knoten) {
    const el = knoten.parentElement;
    return !el || !!el.closest("textarea, [contenteditable]:not([contenteditable=false])")
      || el.closest("maskit-pruefhinweis");
  }

  function zaehlen(text) {
    let n = 0;
    for (const m of text.matchAll(/\[[A-Za-z][A-Za-z0-9_]*?\d+[a-z]*\]/g)) {
      if (bekannte.has(m[0])) n++;
    }
    return n;
  }

  function antwortSuchen() {
    if (!bekannte.size || !document.body) return;
    const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let letzter = null;
    for (let k = gang.nextNode(); k; k = gang.nextNode()) {
      if (k.nodeValue.includes("[") && zaehlen(k.nodeValue) && !imEingabefeld(k)) letzter = k;
    }
    if (!letzter) return;
    antwort = huelle(letzter);
    const n = zaehlen(antwort.innerText || "");
    const schluessel = n + ":" + (antwort.innerText || "").length;
    // Nicht dazwischenreden: ein roter Hinweis oder ein Ergebnis bleibt stehen.
    if (schluessel === gezeigt || (!kasten.hidden && !kasten.classList.contains("antwort")
        && (kasten.classList.contains("rot") || !vorschau.hidden))) return;
    gezeigt = schluessel;
    zeigen("gruen antwort", `Die Antwort der KI enthält ${n} Platzhalter.`,
           "Zurückübersetzen zeigt sie mit den Originalwerten, nur hier auf diesem Gerät.",
           { pseudo: true, pseudoText: "Zurückübersetzen", zurueck: true });
  }

  new MutationObserver(() => {
    if (!bekannte.size) return;
    clearTimeout(suchen);
    suchen = setTimeout(antwortSuchen, 1000);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  bekannteLaden().then(antwortSuchen);

  async function zurueckuebersetzen(t) {
    if (!t.trim()) {
      zeigen("grau", "Nichts zum Zurückübersetzen gefunden.",
             "Die Antwort der KI markieren, dann Rechtsklick, «MaskIt: Antwort zurückübersetzen».");
      return;
    }
    const a = await senden({ art: "zurueckwandeln", text: t });
    if (a && a.zustand === "veraltet") {
      zeigen("grau", "MaskIt wurde aktualisiert: bitte diese Seite neu laden (F5).", "");
    } else if (!a || a.zustand === "aus") {
      zeigen("grau", "MaskIt läuft nicht: nichts zurückübersetzt.", "");
    } else if (a.zustand === "leer") {
      zeigen("grau", "In diesem Tab wurde noch nichts pseudonymisiert.",
             "Ohne Wörterbuch geht es nicht zurück. Im MaskIt-Fenster zurückübersetzen.",
             { seitenleiste: true });
    } else if (a.zustand !== "ok") {
      zeigen("grau", "Zurückübersetzen hat nicht geklappt.", a.meldung || "");
    } else {
      zumKopieren = a.text;
      const fehlt = (a.nicht_gefunden || []).length
        ? ` Unbekannt: ${a.nicht_gefunden.join(", ")}.` : "";
      zeigen("gruen", `✓ Zurückübersetzt: ${a.ersetzt} Platzhalter.`,
             "Nur hier sichtbar, auf diesem Gerät. «Kopieren» übernimmt den Text." + fehlt,
             { kopieren: true, vorschau: a.text });
    }
  }

  // Der Rechtsklick merkt sich die Auswahl MIT Zeilenumbruechen; das
  // Kontextmenue selbst liefert sie ohne.
  document.addEventListener("contextmenu", () => {
    auswahl = String(window.getSelection() || "");
  }, true);

  chrome.runtime.onMessage.addListener((n) => {
    if (!n || n.art !== "zurueck") return;
    zurueckuebersetzen(auswahl || n.auswahl || "");
  });
})();
