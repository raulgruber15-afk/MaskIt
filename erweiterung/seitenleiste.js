// MaskIt in der Seitenleiste.
//
// Die Seitenleiste ist nur ein Rahmen um die Oberflaeche der installierten
// MaskIt-App. Erkannt, maskiert und zurueckgesetzt wird dort, auf diesem
// Geraet. Diese Datei fragt nur, ob unter 127.0.0.1 wirklich MaskIt
// antwortet, und zeigt es dann an. Sie liest keine Webseiten, fuellt keine
// Chatfelder und schickt nichts weg.
"use strict";

const VORGABE_PORT = 4343;          // core/einstellungen.VORGABE_PORT
const NACHFRAGEN_MS = 3000;

const rahmen = document.getElementById("app");
const hinweis = document.getElementById("hinweis");
const portFeld = document.getElementById("port");
let warten = null;

async function port() {
  const { port } = await chrome.storage.local.get("port");
  return Number.isInteger(port) ? port : VORGABE_PORT;
}

// Wer auf dem Port antwortet, ist noch lange nicht MaskIt: `dienst` lesen.
async function istMaskit(basis) {
  try {
    const antwort = await fetch(basis + "/api/zustand", {
      cache: "no-store", signal: AbortSignal.timeout(2000),
    });
    if (!antwort.ok) return false;
    const zustand = await antwort.json();
    return zustand && zustand.dienst === "maskit";
  } catch (e) {
    return false;
  }
}

async function verbinden() {
  clearTimeout(warten);
  const p = await port();
  const basis = `http://127.0.0.1:${p}`;
  document.getElementById("adresse").textContent = `127.0.0.1:${p}`;
  portFeld.value = p;
  if (await istMaskit(basis)) {
    if (rahmen.src !== basis + "/") rahmen.src = basis + "/";
    rahmen.hidden = false;
    hinweis.hidden = true;
    return;
  }
  rahmen.hidden = true;
  rahmen.removeAttribute("src");
  hinweis.hidden = false;
  warten = setTimeout(verbinden, NACHFRAGEN_MS);
}

// Wird MaskIt beendet, waehrend die Seitenleiste offen ist, zeigt der Rahmen
// eine Fehlerseite. Ab und zu nachsehen und dann den Hinweis zeigen.
setInterval(async () => {
  if (rahmen.hidden) return;
  if (!(await istMaskit(`http://127.0.0.1:${await port()}`))) verbinden();
}, 10000);

document.getElementById("nochmal").addEventListener("click", verbinden);
document.getElementById("portform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const p = Number(portFeld.value);
  if (!Number.isInteger(p) || p < 1024 || p > 65535) return;
  await chrome.storage.local.set({ port: p });
  verbinden();
});

verbinden();
