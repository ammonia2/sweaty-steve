"""Generate first-to-7 replays for every Nash scoring / PPO policy pairing.

Run from the repository root:
    uv run python -m experiments.score7_replays

Writes match summaries and 18 replay JSONs (6 pairings x 3 seeds) under
results/. A match can also stop at the game's episode time limit. The Nash
solver, look-ahead, commitment, and seed are fixed below.
"""
from __future__ import annotations

from pathlib import Path

from gtbots.arena import play_matches
from gtbots.bots.nash import NashBot
from gtbots.bots.ppo import PpoBot
from gtbots.env import ROOT
from gtbots.scoring.critic import CriticScore
from gtbots.scoring.heuristic import HeuristicScore
from gtbots.solvers.lp import lp

CONFIG = {
    "matches": 3,
    "seed": 31,
    "target": 7,
    "max_decisions": 20_000,
    "ticks": 14,
    "follow": "hold",
    "commit": 3,
    "out": ROOT / "results",
}

PPO_POLICIES = {
    "stage1-open": ROOT / "game" / "policies" / "stage1-open.bin",
    "stage2": ROOT / "game" / "policies" / "stage2.bin",
}

NASH_SCORERS = {
    "heuristic": lambda layout: HeuristicScore(layout),
    "critic-stage1-open": lambda _layout: CriticScore(
        ROOT / "game" / "policies" / "stage1-open.critic.bin"
    ),
    "critic-stage2": lambda _layout: CriticScore(
        ROOT / "game" / "policies" / "stage2.critic.bin"
    ),
}


def main() -> None:
    out = Path(CONFIG["out"])
    out.mkdir(parents=True, exist_ok=True)

    for scorer_name, make_score in NASH_SCORERS.items():
        for policy_name, policy_path in PPO_POLICIES.items():
            def make_nash(layout, seed, score_factory=make_score):
                return NashBot(
                    score_factory(layout),
                    lp,
                    layout,
                    ticks=CONFIG["ticks"],
                    follow=CONFIG["follow"],
                    commit=CONFIG["commit"],
                    seed=seed,
                )

            def make_ppo(_layout, _seed, path=policy_path):
                return PpoBot(path)

            tag = f"score7_nash-{scorer_name}_vs_ppo-{policy_name}"
            result, records = play_matches(
                make_nash,
                make_ppo,
                matches=CONFIG["matches"],
                seed=CONFIG["seed"],
                target=CONFIG["target"],
                max_decisions=CONFIG["max_decisions"],
                env_config={"powerUps": False},
                out=out,
                tag=tag,
            )
            print(
                f"{tag}: {result.a_goals}-{result.b_goals} total goals, "
                f"{len(records)} replays, {result.cut_off} time cutoffs"
            )

    print(f"Replay JSONs and match CSVs: {out / 'replays'} and {out}")


if __name__ == "__main__":
    main()
