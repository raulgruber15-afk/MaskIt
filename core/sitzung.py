"""Eine Sitzung zwischenspeichern — verschluesselt, lokal, nur auf Befehl.

Wer viele Dateien maskiert (eine ganze Klasse), arbeitet oft ueber Stunden
und schliesst MaskIt zwischendurch. Ohne das Woerterbuch gibt es KEINE
Rueckfuehrung mehr. Dieses Modul haelt den Stand fest: Original, maskierten
Text, Woerterbuch und eingefuegte Antwort.

⚠️ Das ist die Stelle, an der Klartext auf die Platte kommt. Deshalb:

* **Nur auf ausdruecklichen Befehl.** Der Anwender schaltet es in der
  Oberflaeche ein; ohne das schreibt dieses Modul nichts.
* **Verschluesselt mit dem Windows-Benutzerkonto (DPAPI).** Die Datei laesst
  sich nur unter demselben Konto auf demselben Geraet lesen. Kein Passwort,
  das man vergessen kann, und kein Schluessel, der daneben liegt.
* **Ohne Windows gibt es das nicht.** Eine «Verschluesselung» mit einem
  Schluessel daneben waere nur ein Anschein; dann sagt `moeglich()` nein, und
  die Oberflaeche zeigt den Knopf nicht.
* **Loeschbar**, jederzeit (`loesche()`), und «Alles leeren» tut es auch.

Die Datei liegt im Datenordner des Programms (`core/pfade.daten`).
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path

from core import pfade

DATEI = "sitzung.bin"
# Automatische Loeschung: eine Sitzung, die so lange liegt, wird beim
# naechsten Zugriff geloescht. Personendaten sollen nicht ewig bleiben.
HOECHSTALTER = 7 * 24 * 3600
# Grenze, damit eine Fehlbedienung keine Platte fuellt.
HOECHSTENS = 128 * 1024 * 1024


class NichtMoeglich(RuntimeError):
    """Auf diesem System gibt es keine sichere Ablage."""


def pfad() -> Path:
    return pfade.daten(DATEI)


def moeglich() -> bool:
    return os.name == "nt"


# --- DPAPI -------------------------------------------------------------------

def _blob(daten: bytes):
    import ctypes
    from ctypes import wintypes

    class DATA_BLOB(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD),
                    ("pbData", ctypes.POINTER(ctypes.c_char))]
    puffer = ctypes.create_string_buffer(daten, len(daten))
    return DATA_BLOB(len(daten), ctypes.cast(puffer, ctypes.POINTER(ctypes.c_char))), puffer


def _dpapi(daten: bytes, schuetzen: bool) -> bytes:
    import ctypes
    from ctypes import wintypes
    ein, _halter = _blob(daten)
    aus = type(ein)()
    krypt, kern = ctypes.windll.crypt32, ctypes.windll.kernel32
    funktion = krypt.CryptProtectData if schuetzen else krypt.CryptUnprotectData
    ok = funktion(ctypes.byref(ein), None, None, None, None, 0x1,  # UI_FORBIDDEN
                  ctypes.byref(aus))
    if not ok:
        raise OSError("Windows konnte die Sitzung nicht ver-/entschluesseln.")
    try:
        return ctypes.string_at(aus.pbData, aus.cbData)
    finally:
        kern.LocalFree(aus.pbData)


def schuetzen(daten: bytes) -> bytes:
    if not moeglich():
        raise NichtMoeglich("Verschluesselte Sitzung gibt es nur unter Windows.")
    return _dpapi(daten, True)


def entschuetzen(daten: bytes) -> bytes:
    if not moeglich():
        raise NichtMoeglich("Verschluesselte Sitzung gibt es nur unter Windows.")
    return _dpapi(daten, False)


# --- Ablage ------------------------------------------------------------------

def speichere(inhalt: dict) -> dict:
    """Schreibt die Sitzung (atomar). Gibt `status()` zurueck."""
    roh = json.dumps({"zeit": time.time(), "inhalt": inhalt},
                     ensure_ascii=False).encode("utf-8")
    if len(roh) > HOECHSTENS:
        raise ValueError("Die Sitzung ist zu gross zum Zwischenspeichern.")
    verschluesselt = schuetzen(roh)
    ziel = pfad()
    ziel.parent.mkdir(parents=True, exist_ok=True)
    temp = ziel.with_suffix(".tmp")
    temp.write_bytes(verschluesselt)
    os.replace(temp, ziel)
    return status()


def _abgelaufen() -> bool:
    ziel = pfad()
    if ziel.is_file() and time.time() - ziel.stat().st_mtime > HOECHSTALTER:
        loesche()
        return True
    return False


def lade() -> dict | None:
    """Der gespeicherte Inhalt oder `None`. Eine unlesbare Datei (anderes
    Konto, beschaedigt) wirft `OSError` — sie wird NICHT still verworfen."""
    _abgelaufen()
    ziel = pfad()
    if not ziel.is_file():
        return None
    roh = json.loads(entschuetzen(ziel.read_bytes()).decode("utf-8"))
    return roh.get("inhalt")


def loesche() -> None:
    for ziel in (pfad(), pfad().with_suffix(".tmp")):
        try:
            ziel.unlink()
        except FileNotFoundError:
            pass


def status() -> dict:
    """Ohne zu entschluesseln: gibt es eine, und von wann."""
    _abgelaufen()
    ziel = pfad()
    vorhanden = ziel.is_file()
    return {"tage": HOECHSTALTER // 86400, "moeglich": moeglich(), "vorhanden": vorhanden,
            "zeit": ziel.stat().st_mtime if vorhanden else None}
