# Spanisches Pruefset (seit 02.12.2026)

Acht von Hand geschriebene, **frei erfundene** Texte aus dem Spanischunterricht
an einer Schweizer Schule, mit markierten Personendaten. Die Satzbauten
kommen in keiner Vorlage aus `templates/es/` vor: das Set prueft, ob das
Modell ueber die Vorlagen hinaus verallgemeinert.

Alle Namen, Adressen, Nummern und Ereignisse sind erfunden. Deshalb liegen
diese Dateien im Projektbaum, anders als echte Golddokumente (siehe
`specs/09_evaluation.md`).

Markierung wie bei `tools/gold_from_markup.py`: `[[TAG:Wert]]`, alles
andere ist `O`. Anlegen als Gold auf der Arbeitsmaschine:

    for f in packs/ch/eval/es_pruefset/*.markiert.txt; do
      python3 tools/gold_from_markup.py --anlegen "$f" \
        --id "es-$(basename "$f" .markiert.txt)" --lang es --doctype schule
    done

Gemessen wird vor und nach dem Training mit `tools/eval_documents.py`.
