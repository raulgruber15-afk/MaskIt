<p align="center"><img src="docs/bilder/logo.png" alt="MaskIt" width="360"></p>

[English](README.md) · **Deutsch**

**Personendaten schützen, bevor sie zur KI gehen.** MaskIt ersetzt Namen,
Adressen, IBAN, AHV-Nummern und andere Personendaten in einem Text durch
Platzhalter wie `[FULLNAME_1]`. Den maskierten Text gibst du in ein
beliebiges KI-Werkzeug, die Antwort fügst du wieder ein, und MaskIt setzt
die Originalwerte zurück. Alles läuft lokal auf deinem Computer.

<img src="docs/bilder/vorschau-hell.png" alt="MaskIt mit einem Beispiel">

## Ablauf

1. **Originaltext:** Text einfügen oder Datei ablegen (PDF, Word, Mail, Text).
2. **Maskiert:** MaskIt erkennt Personendaten und ersetzt sie. Ergebnis kopieren.
3. **Antwort:** die Antwort des KI-Werkzeugs einfügen.
4. **Finaler Text:** MaskIt setzt die Originalwerte zurück. Ergebnis kopieren.

Die Erkennung arbeitet in drei Stufen: Prüfsummen (AHV, IBAN, UID,
Kreditkarten), Muster mit Kontextwörtern und ein lokales Sprachmodell für
Namen, Adressen, Daten und Organisationen.

## Aus dem Quellcode starten

```
python -m venv .venv
.venv/bin/pip install -r requirements.txt torch transformers pywebview
python app/fenster.py --model runs/<modell>
```

`python app/app.py --ohne-modell` startet die Oberfläche im Browser ohne
Modell (nur Prüfsummen und Muster).

## Lizenz

Siehe [LICENSE](LICENSE) und [LIZENZ.md](LIZENZ.md).
