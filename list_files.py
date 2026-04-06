import os

def generate_tree(dir_path, ignore_dirs):
    tree_lines = []
    
    for root, dirs, files in os.walk(dir_path):
        dirs[:] = [d for d in dirs if d not in ignore_dirs]
        
        level = root.replace(dir_path, '').count(os.sep)
        indent = ' ' * 4 * (level)
        tree_lines.append(f"{indent}{os.path.basename(root)}/")
        
        subindent = ' ' * 4 * (level + 1)
        for f in files:
            tree_lines.append(f"{subindent}{f}")
            
    return "\n".join(tree_lines)

if __name__ == "__main__":
    ignore = {"node_modules", ".next", ".git", "__pycache__", "venv"}
    tree_str = generate_tree(r"d:\PROJECT\P", ignore)
    with open(r"d:\PROJECT\P\project_map.txt", "w", encoding="utf-8") as f:
        f.write(tree_str)
    print("Map generated at project_map.txt")
