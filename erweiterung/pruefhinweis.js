// Pruefhinweis auf KI-Seiten.
//
// Was jemand in das Eingabefeld einer KI-Seite schreibt oder einfuegt, oder
// als Datei anhaengt, laesst dieses Skript von der installierten MaskIt-App
// pruefen (ueber `hintergrund.js`, nur 127.0.0.1) und zeigt das Ergebnis in
// einem kleinen Hinweis ueber dem Feld:
//
//   rot    Personendaten erkannt: erst in MaskIt maskieren
//   gruen  keine Personendaten erkannt (und wie viele Platzhalter drin sind)
//   grau   MaskIt laeuft nicht, nichts geprueft
//
// Das Skript AENDERT nichts auf der Seite: es schreibt nicht ins Feld, haelt
// kein Senden auf und schickt nichts ausser an die lokale App.
// `tests/test_app.py` haelt das fest.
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
      position: fixed; z-index: 2147483647; max-width: 26rem;
      display: flex; gap: .5rem; align-items: flex-start;
      padding: .5rem .65rem; border-radius: 8px;
      font: 13px/1.4 system-ui, "Segoe UI", sans-serif; color: #1d2733;
      background: #fff; border: 1px solid #cfd6de;
      box-shadow: 0 4px 16px rgba(0,0,0,.15);
    }
    .kasten[hidden] { display: none; }
    .rot   { border-left: 5px solid #d64545; background: #fff5f5; }
    .gruen { border-left: 5px solid #2e9d5b; background: #f3fbf6; }
    .grau  { border-left: 5px solid #8a96a3; }
    .text { flex: 1; }
    .titel { font-weight: 600; }
    .klein { color: #5b6876; font-size: 12px; margin-top: .15rem; }
    button {
      font: inherit; border: 0; background: none; cursor: pointer;
      color: #2f80ed; padding: 0; text-decoration: underline;
    }
    .zu { color: #5b6876; text-decoration: none; font-size: 16px; line-height: 1; }
    @media (prefers-color-scheme: dark) {
      .kasten { color: #e6e9ed; background: #1f262e; border-color: #39434e; }
      .rot { background: #3a1f22; } .gruen { background: #18301f; }
      .klein, .zu { color: #9aa7b4; }
    }`;
  const kasten = document.createElement("div");
  kasten.className = "kasten";
  kasten.hidden = true;
  kasten.setAttribute("role", "status");
  const marke = document.createElement("img");
  marke.src = chrome.runtime.getURL("symbole/symbol-16.png");
  marke.width = 16; marke.height = 16; marke.alt = "MaskIt";
  const text = document.createElement("div");
  text.className = "text";
  const titel = document.createElement("div");
  titel.className = "titel";
  const zeile = document.createElement("div");
  zeile.className = "klein";
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.textContent = "In MaskIt maskieren";
  const zu = document.createElement("button");
  zu.type = "button"; zu.className = "zu"; zu.textContent = "×";
  zu.title = "Hinweis schliessen";
  text.append(titel, zeile, knopf);
  kasten.append(marke, text, zu);
  schatten.append(stil, kasten);

  let feld = null;          // das Feld, ueber dem der Hinweis steht
  let lauf = 0;             // nur die Antwort auf die letzte Frage zaehlt
  let warten = null;

  function zeigen(farbe, kopf, unten, mitKnopf) {
    kasten.className = "kasten " + farbe;
    titel.textContent = kopf;
    zeile.textContent = unten || "";
    zeile.hidden = !unten;
    knopf.hidden = !mitKnopf;
    if (!wirt.isConnected) document.documentElement.append(wirt);
    kasten.hidden = false;
    platzieren();
  }

  function verstecken() { kasten.hidden = true; }

  function platzieren() {
    if (kasten.hidden) return;
    const r = feld && feld.isConnected ? feld.getBoundingClientRect() : null;
    const h = kasten.offsetHeight || 48;
    const b = kasten.offsetWidth || 300;
    let oben = r ? r.top - h - 8 : window.innerHeight - h - 16;
    let links = r ? r.left : window.innerWidth - b - 16;
    if (oben < 8) oben = r ? Math.min(r.bottom + 8, window.innerHeight - h - 8) : 8;
    links = Math.max(8, Math.min(links, window.innerWidth - b - 8));
    kasten.style.top = oben + "px";
    kasten.style.left = links + "px";
  }
  window.addEventListener("resize", platzieren, { passive: true });
  window.addEventListener("scroll", platzieren, { passive: true, capture: true });

  zu.addEventListener("click", verstecken);
  knopf.addEventListener("click", () => {
    chrome.runtime.sendMessage({ art: "seitenleiste" });
  });

  function liste(arten) {
    return arten.map((a) => (a.anzahl > 1 ? `${a.bezeichnung} (${a.anzahl})`
                                           : a.bezeichnung)).join(", ");
  }

  function ergebnis(a, wovon) {
    if (!a || a.zustand === "aus") {
      zeigen("grau", "MaskIt läuft nicht: " + wovon + " wird nicht geprüft.",
             "MaskIt starten, dann prüft die Erweiterung wieder.", false);
      return;
    }
    if (a.zustand !== "ok") {
      zeigen("grau", "MaskIt konnte " + wovon + " nicht prüfen.",
             a.meldung || "", false);
      return;
    }
    const grenze = a.ohne_modell
      ? "MaskIt läuft ohne Modell: nur Prüfsummen und Muster, Namen und Adressen werden nicht erkannt."
      : "Geprüft lokal durch MaskIt. Keine Erkennung ist vollständig: bitte trotzdem ansehen.";
    if (a.fundstellen > 0) {
      const n = a.fundstellen === 1 ? "1 Personendatum" : `${a.fundstellen} Personendaten`;
      zeigen("rot", `⚠ ${wovon[0].toUpperCase() + wovon.slice(1)}: ${n} erkannt, nicht pseudonymisiert`,
             liste(a.arten) + ". Erst in MaskIt maskieren, dann senden.", true);
    } else {
      const ph = a.platzhalter > 0
        ? ` ${a.platzhalter} Platzhalter: pseudonymisiert.` : "";
      zeigen("gruen", `✓ ${wovon[0].toUpperCase() + wovon.slice(1)}: keine Personendaten erkannt.${ph}`,
             grenze, false);
    }
  }

  // -- Eingabefelder ------------------------------------------------------

  // Das Feld zu einem Ereignis: ein <textarea> oder das AEUSSERSTE Element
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

  function geaendert(e) {
    const el = feldVon(e.target);
    if (!el) return;
    feld = el;
    clearTimeout(warten);
    warten = setTimeout(() => {
      const t = inhalt(el);
      const nr = ++lauf;
      if (t.trim().length < 3) { verstecken(); return; }
      chrome.runtime.sendMessage({ art: "text", text: t }, (a) => {
        if (chrome.runtime.lastError) a = { zustand: "aus" };
        if (nr === lauf) ergebnis(a, "der Text");
      });
    }, WARTEN_MS);
  }
  document.addEventListener("input", geaendert, true);
  document.addEventListener("paste", (e) => {
    const dateien = e.clipboardData && e.clipboardData.files;
    if (dateien && dateien.length) dateienPruefen(dateien, e.target);
    else geaendert(e);
  }, true);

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
    const nah = feldVon(ziel);
    if (nah) feld = nah;
    for (const d of Array.from(dateien)) {
      const wovon = `die Datei «${d.name}»`;
      const nr = ++lauf;
      if (d.size > MAX_DATEI) {
        zeigen("grau", `${wovon[0].toUpperCase() + wovon.slice(1)} ist zu gross zum Prüfen.`,
               "MaskIt prüft Dateien bis 25 MB.", false);
        continue;
      }
      zeigen("grau", `MaskIt prüft ${wovon} …`, "", false);
      const inhaltB64 = await base64(d).catch(() => null);
      if (inhaltB64 === null) continue;
      const antwort = await new Promise((fertig) => chrome.runtime.sendMessage(
        { art: "datei", name: d.name, typ: d.type, inhalt: inhaltB64 },
        (x) => fertig(chrome.runtime.lastError ? { zustand: "aus" } : x)));
      if (nr === lauf) ergebnis(antwort, wovon);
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
})();
