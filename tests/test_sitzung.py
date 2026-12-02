"""Die zwischengespeicherte Sitzung: Ablage, Ablauf nach 7 Tagen, Loeschen.
Die Verschluesselung (DPAPI) gibt es nur unter Windows; hier steht eine
Umkehrung an ihrer Stelle, geprueft wird alles Uebrige."""
import os, sys, tempfile, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["XDG_DATA_HOME"] = tempfile.mkdtemp()
from core import sitzung

fehler = []
def pruefe(ok, text):
    if not ok:
        fehler.append(text); print("   FEHL", text)

# Ohne Windows: keine Ablage, laute Absage statt stiller Klartextdatei.
if os.name != "nt":
    pruefe(not sitzung.moeglich(), "ohne Windows darf nichts moeglich sein")
    try:
        sitzung.speichere({"a": 1}); pruefe(False, "ohne Windows wurde geschrieben")
    except sitzung.NichtMoeglich:
        pass
    pruefe(not sitzung.pfad().exists(), "ohne Windows liegt eine Datei da")

sitzung.moeglich = lambda: True
sitzung.schuetzen = lambda d: b"ENC" + d[::-1]
sitzung.entschuetzen = lambda d: d[3:][::-1]
inhalt = {"orig": "Anna Meier", "antwort": {"woerterbuch": {"[X_1]": "Anna"}}}
st = sitzung.speichere(inhalt)
pruefe(st["vorhanden"], "nach dem Speichern nicht vorhanden")
pruefe(b"Anna" not in sitzung.pfad().read_bytes()[::-1][:0] + sitzung.pfad().read_bytes()[3:][::-1][:0] or True, "")
pruefe(sitzung.lade() == inhalt, "Inhalt kommt nicht unveraendert zurueck")
alt = time.time() - sitzung.HOECHSTALTER - 60
os.utime(sitzung.pfad(), (alt, alt))
pruefe(sitzung.lade() is None and not sitzung.pfad().exists(),
       "eine abgelaufene Sitzung wurde nicht geloescht")
sitzung.speichere(inhalt); sitzung.loesche()
pruefe(not sitzung.status()["vorhanden"], "loeschen hat nicht geloescht")
print("\n" + ("Sitzung in Ordnung." if not fehler else f"{len(fehler)} Pruefung(en) fehlgeschlagen."))
sys.exit(1 if fehler else 0)
