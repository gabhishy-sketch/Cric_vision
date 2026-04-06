import os
import glob

moves = {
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

def rename_files():
    for src, dst in moves.items():
        if os.path.exists(src):
            print(f'Moved {src} to {dst}')
            os.rename(src, dst)
        else:
            print(f'{src} not found')

import_replacements = {
    'from api.auth_routes import': 'from api.auth_routes import',
    'import api.auth_routes': 'import api.auth_routes_routes',
    'from api.match_routes import': 'from api.match_routes import',
    'import api.match_routes': 'import api.match_routes',
    'from api.player_routes import': 'from api.player_routes import',
    'import api.player_routes': 'import api.player_routes',
    'from api.tournament_routes import': 'from api.tournament_routes import',
    'import api.tournament_routes': 'import api.tournament_routes',
    'from api.scoring_routes import': 'from api.scoring_routes import',
    'import api.scoring_routes': 'import api.scoring_routes',
    'from api.admin_routes import': 'from api.admin_routes import',
    'import api.admin_routes': 'import api.admin_routes_routes',
    'from api.team_routes import': 'from api.team_routes import',
    'import api.team_routes': 'import api.team_routes',
    'from services.match_service import': 'from services.match_service import',
    'import services.match_service': 'import services.match_service',
    'from services.scoring_service import': 'from services.scoring_service import',
    'import services.scoring_service': 'import services.scoring_service',
    'from websocket.scoring_ws import': 'from websocket.scoring_ws import',
    'import websocket.scoring_ws': 'import websocket.scoring_ws_ws',
}

def update_imports():
    for root, _, files in os.walk('.'):
        for file in files:
            if file.endswith('.py') and file != 'refactor_moves.py':
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                new_content = content
                for old, new in import_replacements.items():
                    new_content = new_content.replace(old, new)
                
                if new_content != content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    print(f'Updated imports in {path}')

if __name__ == '__main__':
    rename_files()
    update_imports()
    print("Done refactoring backend")
