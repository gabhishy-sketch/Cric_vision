from typing import Dict, List, Optional


def classify_player(
    batting_sr: float,
    batting_avg: float,
    bowling_economy: float,
    bowling_sr: float,
    wickets: int,
    runs: int,
    role: str,
) -> str:
    """
    Rule-based player classifier. Returns one of:
    - Power Hitter, Anchor Batsman, Finisher, All-Rounder
    - Swing Bowler, Death Bowler, Spinner, Medium Pacer
    """
    if role in ["batsman", "wicket_keeper"]:
        if batting_sr >= 160:
            return "Power Hitter"
        elif batting_sr <= 120 and batting_avg >= 35:
            return "Anchor Batsman"
        elif batting_sr >= 140 and batting_avg >= 25:
            return "Finisher"
        else:
            return "Stroke Maker"

    elif role == "bowler":
        if bowling_economy <= 7.0 and bowling_sr <= 15:
            return "Death Bowler"
        elif bowling_economy <= 6.5:
            return "Swing Bowler"
        elif "spin" in (role or ""):
            return "Spinner"
        else:
            return "Medium Pacer"

    else:  # all-rounder
        if batting_sr >= 140 and bowling_economy <= 8.0:
            return "Impact All-Rounder"
        elif runs > wickets * 15:
            return "Batting All-Rounder"
        else:
            return "Bowling All-Rounder"


def calculate_rank_score(
    runs: int,
    batting_sr: float,
    batting_avg: float,
    wickets: int,
    bowling_economy: float,
    matches: int,
) -> float:
    """
    Composite ranking score (0-1000).
    Balanced formula rewarding both batting and bowling contributions.
    """
    if matches == 0:
        return 0.0

    # Batting score (max 500)
    batting_score = min(500, (
        (runs / max(matches, 1)) * 2.5 +
        min(batting_avg, 80) * 2 +
        min(batting_sr, 200) * 0.5
    ))

    # Bowling score (max 500)
    economy_factor = max(0, (12 - bowling_economy) * 5) if bowling_economy > 0 else 0
    bowling_score = min(500, (
        (wickets / max(matches, 1)) * 30 +
        economy_factor
    ))

    return round(batting_score + bowling_score, 2)


def get_improvement_suggestions(
    batting_sr: float,
    batting_avg: float,
    dot_ball_pct: float,
    economy: float,
    boundary_pct: float,
    role: str,
) -> List[str]:
    """Generate personalized improvement suggestions for a player"""
    suggestions = []

    if role in ["batsman", "all_rounder", "wicket_keeper"]:
        if dot_ball_pct > 40:
            suggestions.append("⚡ Reduce dot ball percentage — aim for better strike rotation in middle overs")
        if batting_sr < 120:
            suggestions.append("🏏 Work on increasing strike rate — practice attacking shots against spinners")
        if batting_avg < 20:
            suggestions.append("📈 Focus on building longer innings — avoid early rash shots")
        if boundary_pct < 15:
            suggestions.append("💥 Increase boundary hitting — practice powerful drives and pulls")

    if role in ["bowler", "all_rounder"]:
        if economy > 9.0:
            suggestions.append("🎯 Improve economy rate — bowl more dot balls and yorkers in death overs")
        if economy > 8.0:
            suggestions.append("🔄 Master the change-up delivery to keep batsmen guessing")
        if economy < 6.0:
            suggestions.append("✅ Excellent economy — maintain consistency and vary your pace more")

    if not suggestions:
        suggestions.append("🌟 Great overall performance — keep it up and stay consistent!")

    return suggestions


def get_captain_suggestions(
    batsman_id: int,
    batsman_classification: str,
    available_bowlers: List[Dict],
    overs_remaining: int,
    wickets_remaining: int,
) -> Dict:
    """AI Captain Assistant: recommend bowler and fielding setup"""
    suggestions = {
        "recommended_bowler": None,
        "bowling_strategy": "",
        "fielding_setup": "",
        "batting_tip": "",
    }

    # If power hitter on crease, recommend death specialist / yorker bowler
    if batsman_classification in ["Power Hitter", "Finisher"]:
        for b in available_bowlers:
            if b.get("classification") in ["Death Bowler", "Swing Bowler"]:
                suggestions["recommended_bowler"] = b["name"]
                suggestions["bowling_strategy"] = f"Bowl yorkers and slower balls against {batsman_classification}. Avoid full tosses."
                break
        suggestions["fielding_setup"] = "Deep fine leg, deep square leg, long on, long off — protect boundaries"
    elif batsman_classification in ["Anchor Batsman"]:
        suggestions["bowling_strategy"] = "Bowl on off-stump line, use bouncers to create pressure. Restrict singles."
        suggestions["fielding_setup"] = "Mid-on, mid-off up in powerplay. Slip cordon active."
    else:
        suggestions["bowling_strategy"] = "Vary pace and line. Use change of ends to break partnerships."
        suggestions["fielding_setup"] = "Standard field — balanced attack and defence"

    if wickets_remaining <= 3:
        suggestions["batting_tip"] = "Wickets in hand crucial — rotate strike and avoid big shots until last 3 overs"
    elif overs_remaining <= 5:
        suggestions["batting_tip"] = "Final push — target boundaries every over, use powerplay wisely"

    return suggestions
