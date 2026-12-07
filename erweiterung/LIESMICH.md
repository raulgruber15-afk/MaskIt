# MaskIt in der Seitenleiste und Prüfhinweis (Edge, Chrome)

Die Erweiterung zeigt MaskIt in der Seitenleiste des Browsers, neben
ChatGPT, Claude, Copilot oder jedem anderen KI-Werkzeug. Sie ist nur ein
Rahmen um die Oberfläche der **installierten MaskIt-App**: erkannt,
maskiert und zurückgesetzt wird dort, auf diesem Gerät.

## Prüfhinweis auf KI-Seiten

Auf ChatGPT, Claude, Microsoft Copilot (auch M365), Gemini, Mistral,
Perplexity und DeepSeek prüft die Erweiterung, was du ins Eingabefeld
einfügst (Kopieren und Einfügen, Hineinziehen) oder als Datei anhängst, und
zeigt neben dem Eingabebereich (rechts, sonst links, sonst oben rechts):

- **rot:** Personendaten erkannt, nicht pseudonymisiert (mit den Arten,
  z. B. «Kontonummer, Telefon»). Der Link öffnet MaskIt in der Seitenleiste.
- **grün:** keine Personendaten erkannt, dazu die Zahl der Platzhalter
  wie `[NAME1]`, wenn der Text schon maskiert ist.
- **grau:** MaskIt läuft nicht, es wurde nichts geprüft.

Der Hinweis lässt sich mit der Maus an einen freien Platz ziehen. Die Stelle
gilt je Website, auch nach dem Neuladen. Ein Doppelklick auf den Hinweis
setzt ihn wieder neben das Eingabefeld.

Was du selbst tippst, wird nicht geprüft. Steht ein roter Hinweis, prüft
MaskIt beim Tippen weiter, damit er nach dem Korrigieren grün wird. Ist das
Feld leer (gesendet), verschwindet der Hinweis.

Geprüft wird von der installierten App (`POST /api/pruefen`), nicht im
Browser und nicht im Netz. Der Hinweis hält nichts auf.

### Pseudonymisieren mit einem Klick

Im roten Hinweis ersetzt **«Pseudonymisieren»** den Text im Eingabefeld
durch die maskierte Fassung. Danach liest die Erweiterung nach: steht nicht
genau der maskierte Text im Feld, bleibt der Hinweis rot, und «Kopieren»
legt den maskierten Text in die Zwischenablage. Gesendet wird nie von
selbst: ansehen und Enter drücken bleibt beim Menschen.

Bei einer Datei heisst der Knopf **«Als maskierten Text einfügen»**: der
Inhalt kommt maskiert ins Feld. Die Datei selbst bitte aus dem Chat
entfernen.

### Antwort zurückübersetzen

Sobald die Antwort der KI Platzhalter aus diesem Tab enthält, erscheint
**«Zurückübersetzen»** im Hinweis. Ein Klick zeigt die letzte Antwort (oder
die markierte Stelle) mit den Originalwerten, «Kopieren» übernimmt sie. Die
Seite selbst bleibt unverändert. Dasselbe geht per Rechtsklick auf eine
markierte Stelle: **«MaskIt: Antwort zurückübersetzen»**.

Platzhalter, die schon im Text stehen, zählen nicht als Personendaten und
werden nicht noch einmal maskiert.

Was MaskIt selbst ins Feld gesetzt hat, gilt als geprüft. Das Modell sieht
im maskierten Text manchmal neue Funde («Lieber Herr [NAME2]»,
«Unterricht»), weil sich der Zusammenhang geändert hat. Die zählen nicht. Ein
Name, den du danach dazuschreibst, zählt weiter.

### Kurze Platzhalter

Auf der KI-Seite stehen kurze Platzhalter, damit der Text lesbar bleibt:

| App (lang) | KI-Seite (kurz) | | App (lang) | KI-Seite (kurz) |
|---|---|---|---|---|
| `[FULLNAME_1]` | `[NAME1]` | | `[PHONE_1]` | `[TEL1]` |
| `[GIVENNAME_1]` | `[VN1]` | | `[EMAIL_1]` | `[MAIL1]` |
| `[STREET_1]` | `[STR1]` | | `[AHVN13_1]` | `[AHV1]` |
| `[CITY_1]` | `[ORT1]` | | `[DATE_1]` | `[DAT1]` |
| `[ORG_1]` | `[ORG1]` | | `[IBAN_1]` | `[IBAN1]` |

Die vollständige Liste steht als `KURZ` in `hintergrund.js`. Die Erweiterung
übersetzt nur an der Grenze zur Seite: zur MaskIt-App geht immer die lange
Form, das Wörterbuch bleibt lang. Darum braucht die installierte App keinen
Neubau. Die Rückübersetzung und der Prüfhinweis verstehen beide Formen; die
Seitenleiste (die App selbst) zeigt weiter die lange Form.

Das Wörterbuch dafür gilt je Tab: dieselbe Person behält im selben Chat
denselben Platzhalter, auch über mehrere Nachrichten. Es liegt nur im
Arbeitsspeicher und ist weg, wenn der Tab oder der Browser zugeht.

## Was sie darf und was nicht

- Sie spricht nur mit `http://127.0.0.1` (Port 4343, änderbar).
- Auf den genannten KI-Seiten liest sie das Eingabefeld und angehängte
  Dateien, nur um sie von der lokalen App prüfen zu lassen. Ins Feld
  schreibt sie nur auf Klick auf «Pseudonymisieren». Sie sendet nie selbst,
  hält kein Senden auf und schickt nichts anderswohin.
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
  zu verhindern, und eine hochgeladene Datei lässt sich nicht
  pseudonymisieren. Dateien darum lieber gleich in die Seitenleiste ziehen.
- Nach einem Neuladen des Tabs ist das Wörterbuch noch da, nach dem
  Schliessen nicht mehr: dann lassen sich ältere Antworten nicht mehr
  zurückübersetzen.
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
  `[NAME1]` unverändert lässt.
- MaskIt pseudonymisiert und erkennt nicht alles. Vor dem Senden den
  maskierten Text ansehen.
- Firefox ist noch nicht dabei: dort hat jede Installation eine andere,
  zufällige Kennung, die MaskIt nicht fest zulassen kann.
