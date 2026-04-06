import ast
import sys

files = [
    "main.py",
    "api/teams.py",
    "api/matches.py",
    "api/tournaments.py",
    "api/players.py",
    "services/scoring_engine.py",
    "database/connection.py",
]

errors = []
for f in files:
    try:
        with open(f, encoding="utf-8") as fh:
            source = fh.read()
        ast.parse(source)
        print(f"  ✅ {f}")
    except SyntaxError as e:
        print(f"  ❌ {f}: {e}")
        errors.append(f)

if errors:
    print(f"\n{len(errors)} file(s) have syntax errors!")
    sys.exit(1)
else:
    print("\nAll files passed syntax check ✅")
