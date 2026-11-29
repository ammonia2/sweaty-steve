"""Collects the numbers the report and worksheet print into data.json.

    PYTHONPATH=. uv run python report/tools/make_data.py   (from the repository root)
"""
import csv, json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
M = np.round(np.load(ROOT / "fixtures/snapshot_20.npz")["critic"], 3).tolist()
tour = list(csv.reader(open(ROOT / "results/tournament/tournament_matrix.csv")))
summary = list(csv.DictReader(open(ROOT / "results/commitment/summary.csv")))
matches = list(csv.DictReader(open(ROOT / "results/tournament/tournament_matches.csv")))
json.dump({"M": M, "tour": tour, "summary": summary, "tour_matches": len(matches),
           "tour_cut": sum(r["ended_by"] == "time" for r in matches)},
          open(Path(__file__).parent / "data.json", "w"))
