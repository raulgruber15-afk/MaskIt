"""Spanisch im Trainingsset (seit 02.12.2026).

Prueft, was ohne GPU pruefbar ist:

1. Jede spanische Vorlage besteht die Wachen und den Round-Trip.
2. Spanische Kennungen tragen gueltige Pruefziffern (DNI, NIE, IBAN ES):
   ein Modell, das ungueltige Nummern lernt, lernt ein Muster, das in echten
   Dokumenten nicht vorkommt.
3. Die Muster erkennen +34-Nummern, DNI/NIE und «permiso C».
4. Spanische Vorlagen ziehen auch Schweizer Werte: sonst lernte das Modell
   «spanischer Text = spanischer Name» und uebersaehe Meier im Aufsatz.
5. Datum und Decoys sind spanisch, nicht deutsch.
6. Das Pruefset ist gueltig markiert.
"""
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

from core import injector as inj  # noqa: E402
from core.recognizers import recognize  # noqa: E402
from packs import load_pack  # noqa: E402
from packs.ch.generators import spanisch  # noqa: E402
from packs.ch.validators.checksums import (  # noqa: E402
    is_valid_dni_nie, is_valid_iban)

failures: list[str] = []


def check(ok: bool, msg: str) -> None:
    if not ok:
        failures.append(msg)
        print(f"   FEHL {msg}")


print("1. Spanische Vorlagen: Wachen und Round-Trip")
vorlagen = inj.load_templates("es", strict=True)
check(len(vorlagen) >= 60, f"nur {len(vorlagen)} spanische Vorlagen")
r = random.Random(7)
verworfen = sum(inj.inject(t, r) is None for t in vorlagen for _ in range(20))
check(verworfen == 0, f"{verworfen} Beispiele im Round-Trip verworfen")
print(f"   {len(vorlagen)} Vorlagen, {verworfen} verworfen")

print("2. Pruefziffern")
r = random.Random(1)
check(all(is_valid_dni_nie(spanisch.dni(r)) for _ in range(300)), "DNI ungueltig")
check(all(is_valid_dni_nie(spanisch.nie(r)) for _ in range(300)), "NIE ungueltig")
check(all(is_valid_iban(spanisch.iban_es(r), countries=()) for _ in range(300)),
      "IBAN ES ungueltig")
check(is_valid_dni_nie("12345678Z") and not is_valid_dni_nie("12345678A"),
      "DNI-Pruefung falsch")
check(is_valid_dni_nie("X1234567L") and not is_valid_dni_nie("X1234567A"),
      "NIE-Pruefung falsch")

print("3. Muster")
t = ("DNI 12345678Z, NIE X1234567L, falsch 12345678A, tel. +34 612 345 678 "
     "y +34 91 123 45 67, permiso C.")
gefunden = {(s.tag, t[s.start:s.end]) for s in recognize(t)}
for erwartet in [("IDDOC", "12345678Z"), ("IDDOC", "X1234567L"),
                 ("PHONE", "+34 612 345 678"), ("PHONE", "+34 91 123 45 67"),
                 ("PERMIT_TYPE", "permiso C")]:
    check(erwartet in gefunden, f"nicht erkannt: {erwartet}")
check(("IDDOC", "12345678A") not in gefunden, "ungueltiger DNI erkannt")

print("4. Mischung Schweiz / Spanien")
beispiele = inj.generate(400, seed=3, lang="es")
namen = [e.text[s.start:s.end] for e in beispiele for s in e.spans
         if s.tag == "FULLNAME"]
spanische = set(spanisch.APELLIDOS)
anteil = sum(any(n2 in spanische for n2 in n.replace("-", " ").split())
             for n in namen) / len(namen)
check(0.2 < anteil < 0.8, f"Anteil spanischer Nachnamen {anteil:.2f}")
print(f"   {anteil:.0%} spanische Nachnamen")

print("5. Datum und Decoys spanisch")
r = random.Random(4)
import datetime  # noqa: E402
formen = {inj._format_date(datetime.date(2026, 3, 9), r, "es") for _ in range(100)}
check("9 de marzo de 2026" in formen, "kein spanisches Datum")
check(not any("Maerz" in f or "März" in f for f in formen), "deutscher Monat")
for art, pool in inj.DECOYS.items():
    if art in ("trace",):
        continue
    check("es" in pool, f"Decoy ~{art} ohne Spanisch")
check(not inj.pruefe_decoys(), "amount-Decoys sind Saetze")

print("6. Pruefset")
from gold_from_markup import zerlege  # noqa: E402
erlaubt = {t.tag for t in load_pack("ch").get_tags()}
dateien = sorted((ROOT / "packs/ch/eval/es_pruefset").glob("*.markiert.txt"))
check(len(dateien) >= 8, f"nur {len(dateien)} Pruefdokumente")
for f in dateien:
    _, spannen, probleme = zerlege(f.read_text(encoding="utf-8"), erlaubt)
    check(not probleme and spannen, f"{f.name}: {probleme or 'keine Spannen'}")

if failures:
    print(f"\n{len(failures)} Pruefung(en) fehlgeschlagen.")
    sys.exit(1)
print("\nAlle Pruefungen bestanden.")
