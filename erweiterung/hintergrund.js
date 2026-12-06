// Hintergrund der Erweiterung.
//
// 1. Ein Klick auf das Symbol oeffnet die Seitenleiste.
// 2. Der Pruefhinweis auf KI-Seiten (`pruefhinweis.js`) fragt hier nach, ob
//    ein Text oder eine Datei Personendaten enthaelt. Gefragt wird NUR die
//    installierte MaskIt-App unter 127.0.0.1. Die Antwort enthaelt keinen
//    Text, nur Zahlen und Arten.
"use strict";

const VORGABE_PORT = 4343;          // core/einstellungen.VORGABE_PORT

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

async function basis() {
  const { port } = await chrome.storage.local.get("port");
  return `http://127.0.0.1:${Number.isInteger(port) ? port : VORGABE_PORT}`;
}

async function pruefen(nachricht) {
  let koerper, kopf = {};
  if (nachricht.art === "text") {
    koerper = JSON.stringify({ text: String(nachricht.text || "") });
    kopf = { "Content-Type": "application/json" };
  } else if (nachricht.art === "datei") {
    const roh = Uint8Array.from(atob(nachricht.inhalt), (c) => c.charCodeAt(0));
    koerper = new FormData();
    koerper.append("datei", new Blob([roh], { type: nachricht.typ || "" }),
                   nachricht.name || "datei");
  } else {
    return { zustand: "fehler" };
  }
  try {
    const antwort = await fetch((await basis()) + "/api/pruefen", {
      method: "POST", headers: kopf, body: koerper, cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });
    const daten = await antwort.json().catch(() => ({}));
    if (!antwort.ok) {
      return { zustand: "fehler", meldung: daten.fehler || `HTTP ${antwort.status}` };
    }
    return { zustand: "ok", ...daten };
  } catch (e) {
    return { zustand: "aus" };
  }
}

chrome.runtime.onMessage.addListener((nachricht, absender, antworten) => {
  // Nur der eigene Pruefhinweis, keine fremde Erweiterung oder Seite.
  if (absender.id !== chrome.runtime.id) return false;
  if (nachricht && nachricht.art === "seitenleiste") {
    // Muss im Rahmen des Klicks bleiben: kein `await` davor.
    chrome.sidePanel.open({ tabId: absender.tab.id }).catch(() => {});
    return false;
  }
  pruefen(nachricht || {}).then(antworten);
  return true;
});
