"""
CricVision Database Seed Script
Populates DB with: 5 teams, 60 players, 3 tournaments, multiple matches with ball events
Run: python -m database.seed
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session
from database.connection import engine, SessionLocal
from database.models import (
    Base, User, Player, Team, TeamPlayer, Match, BallEvent,
    Tournament, TournamentTeam, PlayerRole, UserRole, MatchStatus,
    TournamentFormat, DismissalType
)
from auth.security import get_password_hash
import random
from datetime import datetime, timedelta

random.seed(42)


def seed():
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()

    print("🌱 Seeding CricVision database...")

    # 1. Create admin user
    admin = User(
        username="admin",
        email="admin@cricvision.com",
        hashed_password=get_password_hash("Admin@123"),
        full_name="CricVision Admin",
        role=UserRole.admin,
    )
    db.add(admin)
    db.flush()

    # 2. Create 60 players with users
    player_names = [
        "Rohit Sharma", "Virat Kohli", "MS Dhoni", "Jasprit Bumrah", "Ravindra Jadeja",
        "Hardik Pandya", "KL Rahul", "Shubman Gill", "Rishabh Pant", "Shreyas Iyer",
        "Yuzvendra Chahal", "Mohammed Shami", "Kuldeep Yadav", "Axar Patel", "Suryakumar Yadav",
        "Ishan Kishan", "Sanju Samson", "Arshdeep Singh", "Deepak Chahar", "Washington Sundar",
        "David Warner", "Steve Smith", "Pat Cummins", "Mitchell Starc", "Josh Hazlewood",
        "Travis Head", "Marnus Labuschagne", "Adam Zampa", "Glenn Maxwell", "Marcus Stoinis",
        "Kane Williamson", "Ross Taylor", "Trent Boult", "Tim Southee", "Martin Guptill",
        "Devon Conway", "Daryl Mitchell", "Mitchell Santner", "Lockie Ferguson", "James Neesham",
        "Babar Azam", "Shaheen Afridi", "Shadab Khan", "Fakhar Zaman", "Mohammad Rizwan",
        "Hasan Ali", "Naseem Shah", "Iftikhar Ahmed", "Mohammad Nawaz", "Asif Ali",
        "Jason Roy", "Jos Buttler", "Ben Stokes", "Jofra Archer", "Adil Rashid",
        "Moeen Ali", "Chris Woakes", "Mark Wood", "Liam Livingstone", "Sam Curran",
    ]

    roles = [PlayerRole.batsman, PlayerRole.bowler, PlayerRole.all_rounder, PlayerRole.wicket_keeper]
    batting_styles = ["right_hand", "left_hand"]
    bowling_styles = [
        "right_arm_fast", "left_arm_fast", "right_arm_medium",
        "left_arm_medium", "right_arm_off_spin", "left_arm_orthodox_spin",
        "right_arm_leg_spin", "left_arm_chinaman"
    ]
    cities = ["Mumbai", "Delhi", "Bangalore", "Chennai", "Kolkata", "Hyderabad", "Pune", "Ahmedabad"]

    players = []
    for i, name in enumerate(player_names):
        username = name.lower().replace(" ", "_") + str(random.randint(1, 99))
        user = User(
            username=username,
            email=f"{username}@cricvision.com",
            hashed_password=get_password_hash("Player@123"),
            full_name=name,
            role=UserRole.player,
        )
        db.add(user)
        db.flush()

        role = roles[i % 4]
        player = Player(
            user_id=user.id,
            name=name,
            player_role=role,
            batting_style=random.choice(batting_styles),
            bowling_style=random.choice(bowling_styles),
            city=random.choice(cities),
            age=random.randint(20, 36),
            composite_rank_score=random.uniform(100, 950),
            player_classification=random.choice([
                "Power Hitter", "Anchor Batsman", "Finisher",
                "Death Bowler", "Swing Bowler", "Impact All-Rounder"
            ]),
        )
        db.add(player)
        db.flush()
        players.append(player)

    print(f"  ✅ Created {len(players)} players")

    # 3. Create 5 teams
    team_configs = [
        {"name": "Mumbai Strikers", "short_name": "MBS", "home_ground": "Wankhede Stadium"},
        {"name": "Delhi Dynamos", "short_name": "DLD", "home_ground": "Feroz Shah Kotla"},
        {"name": "Bangalore Royals", "short_name": "BLR", "home_ground": "Chinnaswamy Stadium"},
        {"name": "Chennai Kings", "short_name": "CHK", "home_ground": "MA Chidambaram Stadium"},
        {"name": "Kolkata Thunder", "short_name": "KLT", "home_ground": "Eden Gardens"},
    ]

    teams = []
    for i, tc in enumerate(team_configs):
        team_players = players[i * 12: (i + 1) * 12]
        team = Team(
            name=tc["name"],
            short_name=tc["short_name"],
            home_ground=tc["home_ground"],
            captain_id=team_players[0].id,
            vice_captain_id=team_players[1].id,
            founded_year=random.randint(2010, 2020),
            created_by=admin.id,
        )
        db.add(team)
        db.flush()

        for j, p in enumerate(team_players):
            tp = TeamPlayer(team_id=team.id, player_id=p.id, jersey_number=j + 1)
            db.add(tp)

        teams.append(team)

    print(f"  ✅ Created {len(teams)} teams")

    # 4. Create tournament
    tournament = Tournament(
        name="CricVision Premier League 2024",
        format=TournamentFormat.league,
        description="The premier T20 cricket tournament on CricVision platform",
        start_date=datetime(2024, 4, 1),
        end_date=datetime(2024, 5, 31),
        overs_per_match=20,
        venue="Multiple Venues",
        prize_pool="₹10,00,000",
        created_by=admin.id,
    )
    db.add(tournament)
    db.flush()

    for team in teams:
        tt = TournamentTeam(
            tournament_id=tournament.id,
            team_id=team.id,
            points=random.choice([0, 2, 4, 6, 8]),
            matches_played=random.randint(2, 6),
            matches_won=random.randint(0, 3),
            nrr=round(random.uniform(-1.5, 2.5), 3),
        )
        db.add(tt)

    print(f"  ✅ Created tournament: {tournament.name}")

    # 5. Create 10 completed matches with realistic ball events
    match_pairs = [
        (teams[0], teams[1]),
        (teams[2], teams[3]),
        (teams[0], teams[4]),
        (teams[1], teams[2]),
        (teams[3], teams[4]),
        (teams[0], teams[2]),
        (teams[1], teams[4]),
        (teams[2], teams[4]),
        (teams[0], teams[3]),
        (teams[1], teams[3]),
    ]

    for idx, (team_a, team_b) in enumerate(match_pairs):
        match_date = datetime(2024, 4, 5) + timedelta(days=idx * 3)
        innings_runs = [random.randint(130, 200), 0]  # team batting first
        winner = team_a if random.random() > 0.5 else team_b

        match = Match(
            team_a_id=team_a.id,
            team_b_id=team_b.id,
            tournament_id=tournament.id,
            overs=20,
            venue=team_a.home_ground,
            match_date=match_date,
            status=MatchStatus.completed,
            toss_winner_id=team_a.id,
            batting_first_id=team_a.id,
            current_inning=2,
            winner_id=winner.id,
            result=f"{winner.name} won by {random.randint(5, 45)} runs" if winner == team_a else f"{winner.name} won by {random.randint(1, 7)} wickets",
            created_by=admin.id,
        )
        db.add(match)
        db.flush()

        # Generate ball events for both innings
        for inning in [1, 2]:
            batsmen = players[team_a.id * 2: team_a.id * 2 + 11] if inning == 1 else players[team_b.id * 2: team_b.id * 2 + 11]
            bowlers = players[team_b.id * 2: team_b.id * 2 + 5] if inning == 1 else players[team_a.id * 2: team_a.id * 2 + 5]

            # Fallback to first 11 players
            if len(batsmen) < 11:
                batsmen = players[:11]
            if len(bowlers) < 5:
                bowlers = players[:5]

            current_batsman_idx = 0
            current_non_striker_idx = 1
            wickets = 0
            target_runs = random.randint(130, 200)
            total_for_inning = 0
            dismissal_types = list(DismissalType)

            for over in range(1, 21):
                bowler = bowlers[(over - 1) % len(bowlers)]
                balls_in_over = 0
                balls_target = 6

                while balls_in_over < balls_target:
                    is_wide = random.random() < 0.06
                    is_no_ball = random.random() < 0.03 and not is_wide

                    if is_wide or is_no_ball:
                        extra_runs = random.choice([1, 2]) if random.random() < 0.3 else 1
                        ball = BallEvent(
                            match_id=match.id,
                            inning=inning,
                            over_number=over,
                            ball_number=balls_in_over + 1,
                            batsman_id=batsmen[current_batsman_idx].id,
                            bowler_id=bowler.id,
                            non_striker_id=batsmen[current_non_striker_idx].id if current_non_striker_idx < len(batsmen) else batsmen[0].id,
                            runs=0,
                            is_wide=is_wide,
                            is_no_ball=is_no_ball,
                            extra_runs=extra_runs,
                        )
                        db.add(ball)
                        total_for_inning += extra_runs
                        balls_target += 1
                    else:
                        is_wicket = random.random() < 0.06 and wickets < 9
                        runs = 0 if is_wicket else random.choices(
                            [0, 1, 2, 3, 4, 6],
                            weights=[35, 30, 10, 3, 12, 5]
                        )[0]

                        ball = BallEvent(
                            match_id=match.id,
                            inning=inning,
                            over_number=over,
                            ball_number=balls_in_over + 1,
                            batsman_id=batsmen[current_batsman_idx].id,
                            bowler_id=bowler.id,
                            non_striker_id=batsmen[current_non_striker_idx].id if current_non_striker_idx < len(batsmen) else batsmen[0].id,
                            runs=runs,
                            is_wicket=is_wicket,
                            dismissal_type=random.choice(dismissal_types) if is_wicket else None,
                        )
                        db.add(ball)
                        total_for_inning += runs
                        balls_in_over += 1

                        if is_wicket:
                            wickets += 1
                            if current_batsman_idx + 2 < len(batsmen):
                                current_batsman_idx += 1
                        elif runs % 2 == 1:
                            # Rotate strike on odd runs
                            current_batsman_idx, current_non_striker_idx = current_non_striker_idx, current_batsman_idx

                if wickets >= 10:
                    break

        print(f"  ✅ Match {idx + 1}: {team_a.name} vs {team_b.name}")

    db.commit()
    print("\n🏏 Database seeded successfully!")
    print(f"   - Admin: admin / Admin@123")
    print(f"   - Players: {len(players)} players (password: Player@123)")
    print(f"   - Teams: {len(teams)}")
    print(f"   - Tournament: CricVision Premier League 2024")
    print(f"   - Matches: {len(match_pairs)} completed matches")
    db.close()


if __name__ == "__main__":
    seed()
