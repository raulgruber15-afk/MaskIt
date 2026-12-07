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
  chrome.storage.session.remove([schluessel(tab), geprueftSchluessel(tab)]);
});

// -- Was MaskIt selbst ins Feld gesetzt hat ---------------------------------
//
// Nach dem Pseudonymisieren sah das Modell im maskierten Text neue Funde
// («Lieber Herr [FULLNAME_2]», «Unterricht»): der Zusammenhang hat sich
// geaendert, nicht der Inhalt. Der Hinweis wurde kurz gruen, dann rot
// (Befund Raul 7.12.2026). Was MaskIt selbst erzeugt hat, gilt darum als
// geprueft: ein Fund zaehlt nur, wenn er dort nicht vorkommt. Ein spaeter
// dazugeschriebener Name steht nicht darin und zaehlt weiter.
// Gespeichert in der langen Form, nur im Arbeitsspeicher, je Tab.
function geprueftSchluessel(tab) { return `gp:${tab}`; }
function eben(text) { return String(text).replace(/\s+/g, " ").trim(); }

async function geprueft(tab) {
  if (tab == null) return [];
  const k = geprueftSchluessel(tab);
  return (await chrome.storage.session.get(k))[k] || [];
}

async function alsGeprueftMerken(tab, text) {
  const liste = (await geprueft(tab)).filter((t) => t !== eben(text));
  liste.push(eben(text));
  await chrome.storage.session.set({ [geprueftSchluessel(tab)]: liste.slice(-20) });
}

function nichtSchonGeprueft(spans, text, liste) {
  if (!liste.length) return spans;
  return spans.filter((s) => {
    const wert = eben(text.slice(s.start, s.end));
    return !wert || !liste.some((t) => t.includes(wert));
  });
}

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
async function maskieren(tab, n0) {
  const n = n0.art === "maskieren" ? { ...n0, text: lang(String(n0.text || "")) } : n0;
  const [koerper, kopf] = n.art === "maskieren_datei"
    ? alsDatei(n, { woerterbuch: "true", ohne: "" })
    : alsJson({ text: String(n.text || ""), woerterbuch: true, ohne: [] });
  const a = await frage("/api/anonymisieren", koerper, kopf);
  if (a.zustand !== "ok") return a;
  if (typeof a.maskiert !== "string" || !a.woerterbuch) {
    return { zustand: "fehler", meldung: "Antwort von MaskIt unvollständig." };
  }
  const sauber = platzhalterZurueck(a.maskiert, a.woerterbuch);
  const { text, gesamt } = zusammenfuehren(await woerterbuch(tab), sauber.text, sauber.wb);
  await chrome.storage.session.set({ [schluessel(tab)]: gesamt });
  await alsGeprueftMerken(tab, text);
  const original = typeof a.original === "string" ? a.original : String(n.text || "");
  const ersetzt = ohnePlatzhalter((a.spans || []).filter((s) => !s.klartext), original).length;
  return { zustand: "ok", maskiert: kurz(text), ersetzt };
}

async function zurueckwandeln(tab, n) {
  const wb = await woerterbuch(tab);
  if (!Object.keys(wb).length) return { zustand: "leer" };
  // Ein Wert kann selbst einen Platzhalter tragen (`[GIVENNAME_1] Meier`):
  // dann noch einmal, hoechstens dreimal.
  let text = lang(String(n.text || ""));
  let a = null;
  let ersetzt = 0;
  for (let runde = 0; runde < 3; runde++) {
    a = await frage("/api/zurueckwandeln", ...alsJson({ text, woerterbuch: wb }));
    if (a.zustand !== "ok") return a;
    ersetzt += a.ersetzt || 0;
    if (a.text === text || ![...a.text.matchAll(PLATZHALTER)].some((m) => m[0] in wb)) break;
    text = a.text;
  }
  return { ...a, ersetzt, nicht_gefunden: (a.nicht_gefunden || []).map(kurz) };
}

// -- Kurze Platzhalter ----------------------------------------------------
//
// Die App vergibt `[FULLNAME_1]`. Auf der KI-Seite steht stattdessen die
// kurze Form `[NAME1]` (Wunsch Raul 6.12.2026: weniger Platz). Umgesetzt wird
// nur hier, an der Grenze zur Seite: zur App hin geht immer die lange Form,
// das Woerterbuch bleibt lang. So braucht die installierte App keinen Neubau,
// und lange Platzhalter (etwa aus der Seitenleiste) gelten weiter.
const KURZ = {
  AHVN13: "AHV", UID: "UID", IBAN: "IBAN", QR_REFERENCE: "QR", CREDITCARD: "KK",
  GLN: "GLN", EGID: "EGID", EWID: "EWID", MUNICIPALITY_ID: "GEM",
  INSURANCE_CARD: "VK", PHONE: "TEL", PLATE: "KZ", ZIPCODE: "PLZ",
  AMOUNT: "BETRAG", PERMIT_TYPE: "BEW", IDDOC: "AUSW", ZSR_RCC: "ZSR",
  PATIENT_ID: "PAT", CASE_ID: "FALL", PARCEL: "GRST", URL: "URL",
  IPADDRESS: "IP", EMAIL: "MAIL", FULLNAME: "NAME", GIVENNAME: "VN",
  DATE: "DAT", TIME: "ZEIT", STREET: "STR", BUILDINGNUM: "HNR", CITY: "ORT",
  COUNTRY: "LAND", AGE: "ALTER", SEX: "GESCHL", MARITALSTATUS: "ZIV",
  RELIGION: "REL", NATIONALITY: "NAT", SOCIAL_INSURANCE: "SV",
  INSURANCE_POLICY: "POL", RESIDENCE_STATUS: "AUFENTH", VOTING_RIGHTS: "WAHL",
  PLACE_OF_ORIGIN: "HEIMAT", ORG: "ORG", HEALTHCARE_ORG: "GESORG",
  USERNAME: "USER", JOBTITLE: "BERUF", FAMILYROLE: "FAM",
};
const LANG = Object.fromEntries(Object.entries(KURZ).map(([l, k]) => [k, l]));
const KURZFORM = /\[([A-Z]+)(\d+[a-z]*)\]/g;

function kurz(text) {
  return text.replace(PLATZHALTER, (m, tag, nr) => (KURZ[tag] ? `[${KURZ[tag]}${nr}]` : m));
}

function lang(text) {
  return text.replace(KURZFORM, (m, k, nr) => (LANG[k] ? `[${LANG[k]}_${nr}]` : m));
}

// -- Schon vorhandene Platzhalter -----------------------------------------

// Ohne `test()` auf dem globalen Ausdruck: der setzt `lastIndex`, und ein
// spaeteres `matchAll` begaenne erst hinter dem ersten Platzhalter.
function hatPlatzhalter(text) {
  return text.search(PLATZHALTER) >= 0;
}

// Woerter, die neben einem Platzhalter stehen und fuer sich keine
// Personendaten sind: Anrede, Gruss, Titel, Fuellwoerter. Wie `_FUELLWORT`
// in core/inference.py. Das Modell nimmt sie gern in den Fund
// («Lieber Herr [FULLNAME_2]», «[TIME_1] Uhr»; Befund Raul 6.12.2026).
const FUELLWORT = new Set(`frau herr herrn hr fr frl fräulein dr prof dipl ing lic iur med phil
  mme mr mrs ms m monsieur madame mademoiselle sig sig.ra signora signor sr sra don doña
  liebe lieber liebes lieben sehr geehrte geehrter geehrtes geehrten hallo hoi grüezi
  grüss gruess guten tag morgen abend salut bonjour cher chère chers caro cara cari
  gentile gentili egregio egregia dear hi hello freundliche freundlichen grüsse grüssen
  grüße grüßen gruss gruß beste besten herzliche herzlichen viele mfg lg
  und an von mit für bis um uhr h am im der die das den dem des zu et and`.split(/\s+/));

// Bleibt ausser Platzhaltern nur Anrede, Gruss und Satzzeichen?
function nurPlatzhalter(wert) {
  const woerter = wert.replace(PLATZHALTER, " ").toLowerCase().match(/[\p{L}\p{N}.]+/gu) || [];
  return woerter.every((w) => FUELLWORT.has(w) || FUELLWORT.has(w.replace(/\.+$/, ""))
                              || /^\.+$/.test(w));
}

// Steht schon ein Platzhalter im Text, zaehlen Funde nicht, die ausser
// Platzhaltern nur Fuellwoerter enthalten, auch wenn sie den Platzhalter nur
// streifen («Liebe Frau» vor `[FULLNAME_1]`). `[GIVENNAME_1] Meier` zaehlt:
// «Meier» ist neu.
function ohnePlatzhalter(spans, text) {
  if (!hatPlatzhalter(text)) return spans;
  return spans.filter((s) => !nurPlatzhalter(text.slice(s.start, s.end)));
}

// Hat eine aeltere App einen Platzhalter noch einmal maskiert
// (`Frau [FULLNAME_1]` -> `[FULLNAME_3]`), wird das hier zurueckgenommen:
// der neue Platzhalter kommt wieder heraus, der alte steht wieder im Text,
// und die Rueckuebersetzung findet ihren Namen.
function platzhalterZurueck(maskiert, neu) {
  const wb = {};
  const zurueck = {};
  for (const [p, w] of Object.entries(neu)) {
    if (hatPlatzhalter(w) && nurPlatzhalter(w)) zurueck[p] = w; else wb[p] = w;
  }
  const text = maskiert.replace(PLATZHALTER, (m) => (m in zurueck ? zurueck[m] : m));
  return { text, wb, zurueckgenommen: Object.keys(zurueck).length };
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
let ohnePruefen = false;
async function pruefen(n0, tab) {
  const n = n0.art === "text" ? { ...n0, text: lang(String(n0.text || "")) } : n0;
  const [koerper, kopf] = n.art === "datei"
    ? alsDatei(n) : alsJson({ text: String(n.text || "") });
  // Steht schon ein Platzhalter im Text, zaehlt die Erweiterung selbst und
  // laesst alles weg, was einen Platzhalter beruehrt: aeltere Apps sahen in
  // `[FULLNAME_1]` einen Namen, und der Hinweis blieb nach dem
  // Pseudonymisieren rot (Befund 6.12.2026).
  const schonMaskiert = n.art === "text" && hatPlatzhalter(String(n.text || ""));
  if (!schonMaskiert && !ohnePruefen) {
    const a = await frage("/api/pruefen", koerper, kopf);
    if (a.zustand !== "fehler" || a.status !== 404) return a;
    ohnePruefen = true;   // aeltere App: den Umweg nicht bei jeder Pruefung
  }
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
  const original0 = typeof b.original === "string" ? b.original : String(n.text || "");
  const zaehler = {};
  const spans = nichtSchonGeprueft(ohnePlatzhalter(b.spans || [], original0),
                                  original0, await geprueft(tab));
  for (const s of spans) {
    if (!s.klartext) zaehler[s.tag] = (zaehler[s.tag] || 0) + 1;
  }
  const arten = [];
  for (const [tag, anzahl] of Object.entries(zaehler).sort((x, y) => y[1] - x[1])) {
    arten.push({ tag, bezeichnung: await bezeichnung(tag), anzahl });
  }
  const original = original0;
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
  if (n.art === "text" || n.art === "datei") arbeit = pruefen(n, tab);
  else if (n.art === "maskieren" || n.art === "maskieren_datei") arbeit = maskieren(tab, n);
  else if (n.art === "zurueckwandeln") arbeit = zurueckwandeln(tab, n);
  // Nur die Platzhalter, nie die Werte: das Inhaltsskript sucht damit die
  // Antwort der KI auf der Seite.
  else if (n.art === "platzhalter") {
    arbeit = woerterbuch(tab).then((wb) => ({ zustand: "ok",
      platzhalter: Object.keys(wb).flatMap((p) => [p, kurz(p)]) }));
  }
  else return false;
  arbeit.then(antworten);
  return true;
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENUE || !tab) return;
  chrome.tabs.sendMessage(tab.id, { art: "zurueck", auswahl: info.selectionText || "" })
    .catch(() => {});
});
