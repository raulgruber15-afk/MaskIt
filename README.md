<p align="center"><img src="docs/bilder/logo.png" alt="MaskIt" width="360"></p>

**English** · [Deutsch](README.de.md)

**Protect personal data before it reaches the AI.** MaskIt replaces names,
addresses, IBANs, AHV numbers and other personal data in a text with
placeholders such as `[FULLNAME_1]`. You give the masked text to any AI
tool, paste its answer back, and MaskIt restores the original values.
Everything runs locally on your computer.

<img src="docs/bilder/vorschau-hell.png" alt="MaskIt with an example">

## How it works

1. **Original text:** paste text or drop a file (PDF, Word, mail, text).
2. **Masked:** MaskIt finds personal data and replaces it. Copy the result.
3. **Answer:** paste the answer from the AI tool.
4. **Final text:** MaskIt puts the original values back. Copy the result.

Detection works in three stages: checksums (AHV, IBAN, UID, credit cards),
patterns with context words, and a local language model for names,
addresses, dates and organisations.

## Run from source

```
python -m venv .venv
.venv/bin/pip install -r requirements.txt torch transformers pywebview
python app/fenster.py --model runs/<model>
```

`python app/app.py --ohne-modell` starts the interface in the browser
without a model (checksums and patterns only).

## Licence

See [LICENSE](LICENSE) and [LIZENZ.md](LIZENZ.md).
