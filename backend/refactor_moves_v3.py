import os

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
    for root, dirs, files in os.walk('.'):
        if 'venv' in dirs: dirs.remove('venv')
        if 'alembic' in dirs: dirs.remove('alembic')
        if '__pycache__' in dirs: dirs.remove('__pycache__')
        
        for file in files:
            if file.endswith('.py') and file != 'refactor_moves.py' and file != 'refactor_moves_v2.py':
                path = os.path.join(root, file)
                try:
                    with open(path, 'r', encoding='utf-8') as f:
                        content = f.read()
                    
                    new_content = content
                    for old, new in import_replacements.items():
                        new_content = new_content.replace(old, new)
                    
                    if new_content != content:
                        with open(path, 'w', encoding='utf-8') as f:
                            f.write(new_content)
                        print(f'Updated imports in {path}')
                except Exception as e:
                    print(f'Error reading {path}: {e}')

if __name__ == '__main__':
    update_imports()
    print("Done refactoring backend imports")
