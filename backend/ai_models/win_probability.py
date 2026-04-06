import numpy as np
from typing import Dict


def calculate_win_probability(
    current_runs: int,
    wickets_fallen: int,
    overs_completed: float,
    target: int,
    total_overs: int,
) -> Dict[str, float]:
    """
    Logistic-regression-inspired win probability calculator.
    Returns win probability for batting team (team2) and bowling team (team1).
    """
    if target <= 0 or total_overs <= 0:
        return {"batting_team": 50.0, "bowling_team": 50.0}

    runs_needed = target - current_runs
    balls_remaining = (total_overs * 6) - int(overs_completed * 6)
    wickets_remaining = 10 - wickets_fallen

    if runs_needed <= 0:
        return {"batting_team": 99.0, "bowling_team": 1.0}
    if balls_remaining <= 0 or wickets_remaining <= 0:
        return {"batting_team": 1.0, "bowling_team": 99.0}

    # Required run rate
    rrr = runs_needed / (balls_remaining / 6) if balls_remaining > 0 else 99
    # Current run rate
    crr = current_runs / overs_completed if overs_completed > 0 else 0

    # Pressure index: higher = more pressure on batting team
    resource_factor = (wickets_remaining / 10) * (balls_remaining / (total_overs * 6))
    pressure = rrr / (crr + 0.5 + resource_factor * 4)

    # Sigmoid-based probability
    # pressure < 1 means batting team is ahead
    logit = -2.0 * np.log(max(pressure, 0.01))
    batting_prob = 1 / (1 + np.exp(-logit))

    # Clamp to reasonable range
    batting_prob = float(np.clip(batting_prob, 0.02, 0.98))
    bowling_prob = 1.0 - batting_prob

    return {
        "batting_team": round(batting_prob * 100, 1),
        "bowling_team": round(bowling_prob * 100, 1),
        "runs_needed": runs_needed,
        "balls_remaining": balls_remaining,
        "required_run_rate": round(rrr, 2),
        "current_run_rate": round(crr, 2),
    }
