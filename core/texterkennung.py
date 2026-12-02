"""Text aus einem Bild lesen — mit der Texterkennung von Windows.

Fuer Bildschirmfotos, etwa aus dem Snipping Tool: das Bild wird in Spalte 1
eingefuegt, hier zu Text, und dann ganz normal maskiert.

Warum die Windows-eigene Erkennung (`Windows.Media.Ocr`) und nicht Tesseract:
sie ist in Windows 10/11 schon da, kostet keine Megabytes im Paket und liest
Bildschirmtext sehr gut. Die Anbindung (`winrt-*`, pywinrt) steht unter MIT.
Auf anderen Systemen gibt es sie nicht; dann kommt eine klare Absage statt
eines leeren Befunds.

⚠️ Das Bild verlaesst das Geraet nicht. Die Erkennung laeuft lokal.
"""
from __future__ import annotations

import asyncio
import io
import sys

# Unter dieser Breite liest die Erkennung kleine Schrift schlechter. Ein
# Bildschirmausschnitt hat oft 12-px-Schrift; verdoppelt liest sie sicherer.
VERGROESSERN_UNTER = 1600


class KeineErkennung(RuntimeError):
    """Die Texterkennung steht auf diesem System nicht zur Verfuegung."""


def _vorbereiten(daten: bytes) -> bytes:
    """Kleine Bilder verdoppeln, alles als PNG weitergeben."""
    try:
        from PIL import Image
    except ImportError:
        return daten
    with Image.open(io.BytesIO(daten)) as bild:
        bild.load()
        if bild.mode not in ("RGB", "RGBA", "L"):
            bild = bild.convert("RGBA")
        if bild.width < VERGROESSERN_UNTER and bild.height < 4000:
            bild = bild.resize((bild.width * 2, bild.height * 2),
                               Image.LANCZOS)
        aus = io.BytesIO()
        bild.save(aus, format="PNG")
        return aus.getvalue()


async def _erkennen(daten: bytes) -> str:
    from winrt.windows.globalization import Language
    from winrt.windows.graphics.imaging import (BitmapDecoder, BitmapPixelFormat,
                                                SoftwareBitmap)
    from winrt.windows.media.ocr import OcrEngine
    from winrt.windows.storage.streams import (DataWriter,
                                               InMemoryRandomAccessStream)

    strom = InMemoryRandomAccessStream()
    schreiber = DataWriter(strom)
    schreiber.write_bytes(daten)
    await schreiber.store_async()
    await schreiber.flush_async()
    schreiber.detach_stream()
    strom.seek(0)
    decoder = await BitmapDecoder.create_async(strom)
    bitmap = await decoder.get_software_bitmap_async()
    if bitmap.bitmap_pixel_format != BitmapPixelFormat.BGRA8:
        bitmap = SoftwareBitmap.convert(bitmap, BitmapPixelFormat.BGRA8)

    maschine = OcrEngine.try_create_from_user_profile_languages()
    if maschine is None:
        for kennung in ("de-CH", "de-DE", "en-US"):
            sprache = Language(kennung)
            if OcrEngine.is_language_supported(sprache):
                maschine = OcrEngine.try_create_from_language(sprache)
                break
    if maschine is None:
        raise KeineErkennung("Keine Sprache fuer die Texterkennung installiert.")
    ergebnis = await maschine.recognize_async(bitmap)
    return "\n".join(zeile.text for zeile in ergebnis.lines)


def bild_zu_text(daten: bytes) -> str:
    """Den Text eines Bildes, Zeile fuer Zeile."""
    if sys.platform != "win32":
        raise KeineErkennung("Texterkennung gibt es nur unter Windows.")
    try:
        import winrt.windows.media.ocr  # noqa: F401
    except ImportError as e:
        raise KeineErkennung("Die Windows-Texterkennung fehlt im Paket.") from e
    return asyncio.run(_erkennen(_vorbereiten(daten)))
