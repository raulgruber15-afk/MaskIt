// Hintergrund der Erweiterung.
//
// 1. Ein Klick auf das Symbol oeffnet die Seitenleiste.
// 2. Der Pruefhinweis auf KI-Seiten (`pruefhinweis.js`) fragt hier nach.
//    Gefragt wird NUR die installierte MaskIt-App unter 127.0.0.1:
//      pruefen         enthaelt ein Text oder eine Datei Personendaten?
//      maskieren       den Text pseudonymisieren (Knopf «Pseudonymisieren»)
//      zurueckwandeln  Platzhalter in der markierten Antwort zuruecksetzen
// 3. Das Woerterbuch je Tab liegt in `chrome.storage.session`: nur im
//    Arbeitsspeicher, nie auf der Platte, fuer Inhaltsskripte nicht lesbar,
//    weg, wenn der Tab oder der Browser zugeht.
"use strict";

const VORGABE_PORT = 4343;          // core/einstellungen.VORGABE_PORT
const PLATZHALTER = /\[([A-Za-z][A-Za-z0-9_]*)_(\d+[a-z]*)\]/g;   // core/masking.PLACEHOLDER_RE
const MENUE = "maskit-zurueck";

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENUE,
    title: "MaskIt: Antwort zurückübersetzen",
    contexts: ["selection"],
    documentUrlPatterns: chrome.runtime.getManifest().content_scripts[0].matches,
  });
});

async function basis() {
  const { port } = await chrome.storage.local.get("port");
  return `http://127.0.0.1:${Number.isInteger(port) ? port : VORGABE_PORT}`;
}

async function frage(pfad, koerper, kopf = {}) {
  try {
    const antwort = await fetch((await basis()) + pfad, {
      method: "POST", headers: kopf, body: koerper, cache: "no-store",
      signal: AbortSignal.timeout(120000),
    });
    const daten = await antwort.json().catch(() => ({}));
    if (!antwort.ok) {
      return { zustand: "fehler", status: antwort.status,
               meldung: daten.fehler || `HTTP ${antwort.status}` };
    }
    return { zustand: "ok", ...daten };
  } catch (e) {
    return { zustand: "aus" };
  }
}

function alsJson(text) {
  return [JSON.stringify(text), { "Content-Type": "application/json" }];
}

function alsDatei(n, felder = {}) {
  const roh = Uint8Array.from(atob(n.inhalt || ""), (c) => c.charCodeAt(0));
  const form = new FormData();
  for (const [k, v] of Object.entries(felder)) form.append(k, v);
  form.append("datei", new Blob([roh], { type: n.typ || "" }), n.name || "datei");
  return [form, {}];
}

// -- Woerterbuch je Tab ---------------------------------------------------

const schluessel = (tab) => `wb:${tab}`;

async function woerterbuch(tab) {
  const k = schluessel(tab);
  return (await chrome.storage.session.get(k))[k] || {};
}

chrome.tabs.onRemoved.addListener((tab) => {
  chrome.storage.session.remove(schluessel(tab));
});

// Die App zaehlt jeden Lauf ab 1. Im selben Chat waere dann [FULLNAME_1]
// zweimal vergeben, an verschiedene Personen. Deshalb: derselbe Wert behaelt
// seinen Platzhalter, ein neuer Wert bekommt die naechste freie Nummer.
function zusammenfuehren(alt, maskiert, neu) {
  const vonWert = new Map(Object.entries(alt).map(([p, w]) => [w, p]));
  const belegt = new Set(Object.keys(alt));
  for (const m of maskiert.matchAll(PLATZHALTER)) {
    if (!(m[0] in neu)) belegt.add(m[0]);          // stand schon vorher im Text
  }
  const umbenannt = {};
  const gesamt = { ...alt };
  for (const [p, w] of Object.entries(neu)) {
    let ziel = vonWert.get(w);
    if (!ziel) {
      ziel = p;
      if (belegt.has(ziel)) {
        const tag = p.replace(PLATZHALTER, "$1");
        let k = 1;
        while (belegt.has(`[${tag}_${k}]`)) k++;
        ziel = `[${tag}_${k}]`;
      }
      belegt.add(ziel);
      vonWert.set(w, ziel);
      gesamt[ziel] = w;
    }
    umbenannt[p] = ziel;
  }
  const text = maskiert.replace(PLATZHALTER, (m) => umbenannt[m] || m);
  return { text, gesamt };
}

// `ohne: []`: alles maskieren, auch was die gespeicherten Vorlieben im
// Klartext liessen. Sonst waere der Hinweis nach dem Pseudonymisieren gleich
// wieder rot, denn die Pruefung zaehlt jede Fundstelle.
async function maskieren(tab, n) {
  const [koerper, kopf] = n.art === "maskieren_datei"
    ? alsDatei(n, { woerterbuch: "true", ohne: "" })
    : alsJson({ text: String(n.text || ""), woerterbuch: true, ohne: [] });
  const a = await frage("/api/anonymisieren", koerper, kopf);
  if (a.zustand !== "ok") return a;
  if (typeof a.maskiert !== "string" || !a.woerterbuch) {
    return { zustand: "fehler", meldung: "Antwort von MaskIt unvollständig." };
  }
  const { text, gesamt } = zusammenfuehren(await woerterbuch(tab), a.maskiert, a.woerterbuch);
  await chrome.storage.session.set({ [schluessel(tab)]: gesamt });
  const ersetzt = (a.spans || []).filter((s) => !s.klartext).length;
  return { zustand: "ok", maskiert: text, ersetzt };
}

async function zurueckwandeln(tab, n) {
  const wb = await woerterbuch(tab);
  if (!Object.keys(wb).length) return { zustand: "leer" };
  const [koerper, kopf] = alsJson({ text: String(n.text || ""), woerterbuch: wb });
  return frage("/api/zurueckwandeln", koerper, kopf);
}

// -- Pruefen ---------------------------------------------------------------

// Bezeichnungen der Tags («Kontonummer»), einmal je Lauf des Hintergrunds.
let bezeichnungen = null;
async function bezeichnung(tag) {
  if (!bezeichnungen) {
    try {
      const a = await fetch((await basis()) + "/api/tags?sprache=de", {
        cache: "no-store", signal: AbortSignal.timeout(5000) });
      const d = await a.json();
      bezeichnungen = Object.fromEntries((d.tags || []).map((t) => [t.tag, t.bezeichnung]));
    } catch (e) {
      return tag;
    }
  }
  return bezeichnungen[tag] || tag;
}

// `/api/pruefen` gibt es erst ab MaskIt mit Pruefhinweis. Eine aeltere
// installierte App antwortet 404; dann dieselbe Erkennung ueber
// `/api/anonymisieren` (ohne Woerterbuch, alles maskieren) und die Zahlen hier
// zusammenzaehlen. Der Text der Antwort bleibt im Hintergrund.
async function pruefen(n) {
  const [koerper, kopf] = n.art === "datei"
    ? alsDatei(n) : alsJson({ text: String(n.text || "") });
  const a = await frage("/api/pruefen", koerper, kopf);
  if (a.zustand !== "fehler" || a.status !== 404) return a;
  const [k2, h2] = n.art === "datei"
    ? alsDatei(n, { woerterbuch: "false", ohne: "" })
    : alsJson({ text: String(n.text || ""), woerterbuch: false, ohne: [] });
  const b = await frage("/api/anonymisieren", k2, h2);
  if (b.zustand !== "ok") {
    // Leerer Text: die App antwortet mit einem Fehler, das ist kein Befund.
    return b.zustand === "fehler" && b.status === 400 && n.art === "text"
      && !String(n.text || "").trim()
      ? { zustand: "ok", fundstellen: 0, arten: [], platzhalter: 0 } : b;
  }
  const zaehler = {};
  for (const s of b.spans || []) {
    if (!s.klartext) zaehler[s.tag] = (zaehler[s.tag] || 0) + 1;
  }
  const arten = [];
  for (const [tag, anzahl] of Object.entries(zaehler).sort((x, y) => y[1] - x[1])) {
    arten.push({ tag, bezeichnung: await bezeichnung(tag), anzahl });
  }
  const original = typeof b.original === "string" ? b.original : String(n.text || "");
  return {
    zustand: "ok",
    fundstellen: arten.reduce((summe, x) => summe + x.anzahl, 0),
    arten,
    platzhalter: [...original.matchAll(PLATZHALTER)].length,
    ohne_modell: (b.hinweise || []).some((h) => h.schluessel === "ohne_modell"),
  };
}

chrome.runtime.onMessage.addListener((n, absender, antworten) => {
  // Nur der eigene Pruefhinweis, keine fremde Erweiterung oder Seite.
  if (absender.id !== chrome.runtime.id || !absender.tab || !n) return false;
  const tab = absender.tab.id;
  if (n.art === "seitenleiste") {
    // Muss im Rahmen des Klicks bleiben: kein `await` davor.
    chrome.sidePanel.open({ tabId: tab }).catch(() => {});
    return false;
  }
  let arbeit;
  if (n.art === "text" || n.art === "datei") arbeit = pruefen(n);
  else if (n.art === "maskieren" || n.art === "maskieren_datei") arbeit = maskieren(tab, n);
  else if (n.art === "zurueckwandeln") arbeit = zurueckwandeln(tab, n);
  else return false;
  arbeit.then(antworten);
  return true;
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENUE || !tab) return;
  chrome.tabs.sendMessage(tab.id, { art: "zurueck", auswahl: info.selectionText || "" })
    .catch(() => {});
});
