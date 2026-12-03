#!/usr/bin/env bash
# Spanisch-Training von Anfang bis Ende, auf der gemieteten GPU-Maschine.
# Siehe docs/SPANISCH.md. Jeder Schritt bricht bei einem Fehler ab.
#
#   bash tools/spanisch_lauf.sh vorbereiten   # Nomenklaturen, Lehrer, Daten
#   bash tools/spanisch_lauf.sh vorher        # Messung des alten Modells
#   bash tools/spanisch_lauf.sh trainieren    # rund 1 bis 2 Stunden
#   bash tools/spanisch_lauf.sh nachher       # Messung des neuen Modells
set -euo pipefail
cd "$(dirname "$0")/.."

ALT=runs/ch-v71f
NEU=runs/ch-v72es
N_ALT=40000        # wie ch-v71f: 40 000 Beispiele DE/FR/IT/EN
N_ES=16000         # Spanisch: rund 30 % des Ganzen
N_EVAL=1000        # je Sprache, aus der Haltezone

schritt="${1:-}"
case "$schritt" in
vorbereiten)
  # Software: torch 2.8 (cu128) und transformers 5.25.1; ein blosses
  # `pip install transformers` hebt torch ohne passendes torchvision an.
  mkdir -p daten messung
  python3 tools/hole_esco.py --sprache es
  # Nomenklaturen: raw/ muss gefuellt sein (siehe build.py --fetch).
  python3 packs/ch/nomenclatures/build.py --build
  python3 packs/ch/nomenclatures/build.py --verify
  # Lehrer und Startmodell: das ausgelieferte ch-v71f, Pruefsummen geprueft.
  python3 -c "from pathlib import Path; from core.modell import manifest, hole; hole(manifest(), Path('$ALT'))"
  # Training: Zone training, Auswertung: Zone halten (anderer Keim).
  for l in de fr it en; do
    case $l in de) n=$((N_ALT*40/100));; *) n=$((N_ALT*20/100));; esac
    python3 tools/generate_dataset.py --lang $l --n $n --rauschen 0.08 \
      --zone training --seed 4711 --out daten/train_$l.jsonl
  done
  python3 tools/generate_dataset.py --lang es --n $N_ES --rauschen 0.08 \
    --zone training --seed 4711 --out daten/train_es.jsonl
  for l in de fr it en es; do
    python3 tools/generate_dataset.py --lang $l --n $N_EVAL --rauschen 0.08 \
      --zone halten --seed 63 --out daten/eval_$l.jsonl
  done
  python3 tools/mische_datensaetze.py --out daten/train.jsonl daten/train_*.jsonl
  python3 tools/mische_datensaetze.py --out daten/eval.jsonl daten/eval_*.jsonl
  python3 train.py --data daten/train.jsonl --eval-data daten/eval.jsonl --dry-run
  ;;
vorher|nachher)
  modell=$ALT; [ "$schritt" = nachher ] && modell=$NEU
  mkdir -p messung
  for l in de fr it en es; do
    python3 tools/evaluate_model.py --model "$modell" --data daten/eval_$l.jsonl \
      | tee messung/${schritt}_$l.txt
  done
  ;;
trainieren)
  # Start vom alten Modell; der Lehrer wacht ueber DE/FR/IT/EN, schweigt bei
  # Spanisch (das kennt er nicht) und bei Namen in Protokollkoepfen (wie v71f).
  # Ohne --eval-data: mit Zwischenmessung hing der Lauf am 02.12.2026 nach
  # Epoche 1 (torch 2.8, transformers 5.25). Gemessen wird danach mit `nachher`.
  TOKENIZERS_PARALLELISM=false python3 train.py --data daten/train.jsonl \
    --out "$NEU" --start-von "$ALT" \
    --lehrer "$ALT" --lehrer-gewicht 4 \
    --lehrer-frei protokoll_kopf --lehrer-frei-tags GIVENNAME,FULLNAME \
    --lehrer-frei-sprachen es \
    --epochs 2 --lr 2e-5 --seed 1291 | tee messung/training.txt
  ;;
*)
  echo "Aufruf: $0 vorbereiten|vorher|trainieren|nachher" >&2
  exit 2
  ;;
esac
