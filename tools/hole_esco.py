#!/usr/bin/env python3
"""ESCO-Berufe einer Sprache holen (fuer JOBTITLE, seit 02.12.2026 Spanisch).

    python3 tools/hole_esco.py --sprache es

Schreibt `packs/ch/nomenclatures/raw/berufe_esco_<sprache>.json` im Format,
das `build.py` liest:

    {"occupations": [{"uri": ..., "preferred_es": ..., "alternative_es": [...]}]}

Laeuft auf der Arbeitsmaschine (die Entwicklungsumgebung erreicht
ec.europa.eu nicht). Die API liefert Seiten zu je 100; mit `full=true`
stehen bevorzugte und alternative Bezeichnungen direkt im Ergebnis.

Quelle: ESCO, Europaeische Kommission (Beschluss 2011/833/EU). Der
Quellensatz steht in `build.py` und in den Metadaten von `berufe.json`.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "packs" / "ch" / "nomenclatures" / "raw"
API = "https://ec.europa.eu/esco/api/search"


def _hole(url: str, versuche: int = 4) -> dict:
    for i in range(versuche):
        try:
            with urllib.request.urlopen(url, timeout=60) as antwort:
                return json.loads(antwort.read().decode("utf-8"))
        except Exception as fehler:  # noqa: BLE001 — Netzfehler wiederholen
            if i == versuche - 1:
                raise
            print(f"  Fehler ({fehler}), neuer Versuch …", file=sys.stderr)
            time.sleep(2 ** i)
    raise AssertionError("unerreichbar")


def _labels(feld, sprache: str) -> list[str]:
    """ESCO liefert Bezeichnungen als {sprache: wert} oder {sprache: [werte]}."""
    if not feld:
        return []
    wert = feld.get(sprache) if isinstance(feld, dict) else feld
    if wert is None:
        return []
    return [wert] if isinstance(wert, str) else [w for w in wert if w]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sprache", default="es")
    ap.add_argument("--seite", type=int, default=100)
    a = ap.parse_args()

    berufe: dict[str, dict] = {}
    offset = 0
    while True:
        query = urllib.parse.urlencode({
            "type": "occupation", "language": a.sprache, "limit": a.seite,
            "offset": offset, "full": "true", "selectedVersion": "v1.2.0"})
        daten = _hole(f"{API}?{query}")
        treffer = (daten.get("_embedded") or {}).get("results") or []
        if not treffer:
            break
        for t in treffer:
            uri = t.get("uri")
            bevorzugt = _labels(t.get("preferredLabel"), a.sprache) or \
                [t.get("title")]
            berufe[uri] = {
                "uri": uri,
                f"preferred_{a.sprache}": bevorzugt[0],
                f"alternative_{a.sprache}": _labels(
                    t.get("alternativeLabel"), a.sprache),
            }
        # Die ESCO-API zaehlt `offset` in SEITEN (offset=1 -> zweite Seite zu
        # `limit` Treffern), nicht in Datensaetzen (geprueft 02.12.2026).
        offset += 1
        print(f"  {len(berufe)} Berufe …")
        if offset * a.seite >= int(daten.get("total") or 0):
            break

    if len(berufe) < 1000:
        print(f"ABBRUCH: nur {len(berufe)} Berufe — ESCO hat rund 3000. "
              "Vermutlich hat die API ihr Format geaendert.", file=sys.stderr)
        return 1
    RAW.mkdir(parents=True, exist_ok=True)
    ziel = RAW / f"berufe_esco_{a.sprache}.json"
    ziel.write_text(json.dumps({"occupations": sorted(
        berufe.values(), key=lambda b: b["uri"])}, ensure_ascii=False,
        indent=1), encoding="utf-8")
    print(f"-> {ziel} ({len(berufe)} Berufe)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
