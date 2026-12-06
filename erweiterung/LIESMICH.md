# MaskIt in der Seitenleiste (Edge, Chrome)

Die Erweiterung zeigt MaskIt in der Seitenleiste des Browsers, neben
ChatGPT, Claude, Copilot oder jedem anderen KI-Werkzeug. Sie ist nur ein
Rahmen um die Oberfläche der **installierten MaskIt-App**: erkannt,
maskiert und zurückgesetzt wird dort, auf diesem Gerät.

## Was sie darf und was nicht

- Sie spricht nur mit `http://127.0.0.1` (Port 4343, änderbar).
- Sie liest keine Webseiten, füllt keine Chatfelder und schickt nichts weg.
  Kopieren und Einfügen machst du selbst, wie im Fenster.
- MaskIt lässt sich nur in **diese** Erweiterung einbetten
  (`frame-ancestors` in `app/serve.py`), in keine Webseite und keine andere
  Erweiterung.

## Installieren (ohne Store)

1. MaskIt starten. Die App muss laufen, solange du die Seitenleiste nutzt
   (das Symbol im Infobereich genügt).
2. **Edge:** `edge://extensions` öffnen, links «Entwicklermodus» einschalten,
   «Entpackt laden» und diesen Ordner `erweiterung` wählen.
   **Chrome:** `chrome://extensions`, oben rechts «Entwicklermodus»,
   «Entpackte Erweiterung laden», Ordner `erweiterung`.
3. Das MaskIt-Symbol in der Symbolleiste anheften und anklicken: die
   Seitenleiste öffnet sich.

Die Kennung der Erweiterung ist auf jedem Rechner
`kpagiemmhhalbfbhnleifhflibomocnf`, weil das Manifest den öffentlichen
Schlüssel trägt. Genau diese Kennung lässt MaskIt zu. Kommt die Erweiterung
später aus einem Store, vergibt der Store eine eigene Kennung, und die
gehört in `ERWEITERUNGEN` in `app/serve.py`.

## Grenzen

- Ohne laufende App zeigt die Seitenleiste nur einen Hinweis.
- Dateien in die Seitenleiste ziehen, nicht direkt bei der KI hochladen:
  sonst geht die Datei unmaskiert hinaus.
- Die Rückübersetzung klappt, solange die KI die Platzhalter wie
  `[FULLNAME_1]` unverändert lässt.
- MaskIt pseudonymisiert und erkennt nicht alles. Vor dem Senden den
  maskierten Text ansehen.
- Firefox ist noch nicht dabei: dort hat jede Installation eine andere,
  zufällige Kennung, die MaskIt nicht fest zulassen kann.
