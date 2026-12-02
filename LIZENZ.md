# Lizenz

| Teil | Lizenz | Datei |
|---|---|---|
| Quellcode | MIT | `LICENSE` |
| Gebaute Pakete (Windows-Installer, Docker) | MIT; mitgelieferte Bibliotheken unter ihren eigenen Lizenzen | `LICENSE` |

PDF werden mit pypdfium2 (Apache-2.0 / BSD-3) und pypdf (BSD-3) gelesen. Bildschirmfotos liest unter Windows die eingebaute Texterkennung, angebunden über pywinrt (MIT).
Keine mitgelieferte Bibliothek steht unter AGPL. Ausnahme: das Linux-Paket
(AppImage, Flatpak) bringt PyQt6 (GPL-3) fuer das Fenster mit.

Teile des Quellcodes stammen aus Werken unter der MIT-Lizenz. Deren
Urheberrechtsvermerke stehen in `LICENSE` und müssen jede Kopie begleiten.

Das Sprachmodell ist nicht Teil des Quellcodes und wird getrennt geladen;
es steht unter MIT.

Die mitgelieferten Bibliotheken behalten ihre eigenen Lizenzen. Die
Schriften liegen unter der SIL Open Font License.
