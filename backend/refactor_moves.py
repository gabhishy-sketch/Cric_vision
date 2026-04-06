import os

backend_moves = {
    'api/auth.py': 'api/auth_routes.py',
    'api/matches.py': 'api/match_routes.py',
    'api/players.py': 'api/player_routes.py',
    'api/tournaments.py': 'api/tournament_routes.py',
    'api/analytics.py': 'api/scoring_routes.py',
    'api/admin.py': 'api/admin_routes.py',
    'api/teams.py': 'api/team_routes.py',
    'services/match_player_service.py': 'services/match_service.py',
    'services/scoring_engine.py': 'services/scoring_service.py',
    'websocket/scoring.py': 'websocket/scoring_ws.py',
}

def do_moves():
    for src, dst in backend_moves.items():
        if os.path.exists(src):
            print(f'Moving {src} to {dst}')
            os.rename(src, dst)
        else:
            print(f'File {src} does not exist')

do_moves()
