# MaskIt in der Seitenleiste und Prüfhinweis (Edge, Chrome)

Die Erweiterung zeigt MaskIt in der Seitenleiste des Browsers, neben
ChatGPT, Claude, Copilot oder jedem anderen KI-Werkzeug. Sie ist nur ein
Rahmen um die Oberfläche der **installierten MaskIt-App**: erkannt,
maskiert und zurückgesetzt wird dort, auf diesem Gerät.

## Prüfhinweis auf KI-Seiten

Auf ChatGPT, Claude, Microsoft Copilot (auch M365), Gemini, Mistral,
Perplexity und DeepSeek prüft die Erweiterung, was du ins Eingabefeld
schreibst, einfügst oder als Datei anhängst, und zeigt über dem Feld:

- **rot:** Personendaten erkannt, nicht pseudonymisiert (mit den Arten,
  z. B. «Kontonummer, Telefon»). Der Link öffnet MaskIt in der Seitenleiste.
- **grün:** keine Personendaten erkannt, dazu die Zahl der Platzhalter
  wie `[FULLNAME_1]`, wenn der Text schon maskiert ist.
- **grau:** MaskIt läuft nicht, es wurde nichts geprüft.

Geprüft wird von der installierten App (`POST /api/pruefen`), nicht im
Browser und nicht im Netz. Der Hinweis hält nichts auf und ändert nichts.

## Was sie darf und was nicht

- Sie spricht nur mit `http://127.0.0.1` (Port 4343, änderbar).
- Auf den genannten KI-Seiten liest sie das Eingabefeld und angehängte
  Dateien, nur um sie von der lokalen App prüfen zu lassen. Sie füllt keine
  Felder aus, hält kein Senden auf und schickt nichts anderswohin.
  Auf allen anderen Seiten läuft sie gar nicht.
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

- Der Hinweis warnt, er hält nicht auf. Wer trotz Rot sendet, sendet.
- Eine Datei wird geprüft, wenn sie angehängt wird. Viele KI-Seiten laden
  sie im selben Moment schon hoch: der Hinweis kommt dann zu spät, um das
  zu verhindern. Dateien darum zuerst in MaskIt maskieren.
- Grün heisst «nichts erkannt», nicht «nichts drin». Ohne Modell erkennt
  MaskIt nur Prüfsummen und Muster, keine Namen und Adressen.
- Andere KI-Seiten als die genannten sind nicht abgedeckt. Neue Seiten
  gehören in `matches` im Manifest.
- Baut eine KI-Seite ihr Eingabefeld ungewöhnlich (kein `textarea`, kein
  `contenteditable`), erscheint kein Hinweis.

- Ohne laufende App zeigt die Seitenleiste nur einen Hinweis.
- Dateien in die Seitenleiste ziehen, nicht direkt bei der KI hochladen:
  sonst geht die Datei unmaskiert hinaus.
- Die Rückübersetzung klappt, solange die KI die Platzhalter wie
  `[FULLNAME_1]` unverändert lässt.
- MaskIt pseudonymisiert und erkennt nicht alles. Vor dem Senden den
  maskierten Text ansehen.
- Firefox ist noch nicht dabei: dort hat jede Installation eine andere,
  zufällige Kennung, die MaskIt nicht fest zulassen kann.
