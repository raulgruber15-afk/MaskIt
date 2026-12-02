#!/usr/bin/env python3
"""Mehrere Datensaetze aus generate_dataset.py zu einem mischen.

    python3 tools/mische_datensaetze.py --out daten/train.jsonl daten/train_*.jsonl

Je Sprache getrennt erzeugen und dann mischen: so bestimmt man den Anteil
jeder Sprache selbst, statt ihn der Zahl der Vorlagen zu ueberlassen.
Alle Teile muessen denselben Labelvertrag tragen, sonst Abbruch.
"""
import argparse
import json
import random
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("teile", nargs="+")
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=2026)
    a = ap.parse_args()

    meta, zeilen = None, []
    for teil in a.teile:
        if Path(teil).resolve() == Path(a.out).resolve():
            continue
        with open(teil, encoding="utf-8") as fh:
            for zeile in fh:
                obj = json.loads(zeile)
                if "_meta" in obj:
                    m = obj["_meta"]
                    if meta and m["label_hash"] != meta["label_hash"]:
                        raise SystemExit(f"ABBRUCH: {teil} hat einen anderen "
                                         "Labelvertrag")
                    meta = meta or {**m, "seed": None, "teile": []}
                    meta["teile"].append(Path(teil).name)
                    continue
                zeilen.append(zeile)
    if meta is None:
        raise SystemExit("ABBRUCH: keine Kopfzeile gefunden")
    random.Random(a.seed).shuffle(zeilen)
    with open(a.out, "w", encoding="utf-8") as fh:
        fh.write(json.dumps({"_meta": meta}, ensure_ascii=False) + "\n")
        fh.writelines(zeilen)
    print(f"{len(zeilen)} Beispiele aus {len(meta['teile'])} Teilen -> {a.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
