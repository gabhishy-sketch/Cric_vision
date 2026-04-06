import os
import shutil

# Frontend path
base_dir = r"d:\PROJECT\P\frontend"

def move_dir(src, dst):
    src_path = os.path.join(base_dir, src)
    dst_path = os.path.join(base_dir, dst)
    if os.path.exists(src_path):
        print(f"Moving {src} to {dst}")
        shutil.move(src_path, dst_path)
    else:
        print(f"{src} not found")

def refactor_frontend():
    move_dir("app/(auth)/login", "app/login")
    move_dir("app/(auth)/signup", "app/signup")
    
    auth_dir = os.path.join(base_dir, "app/(auth)")
    if os.path.exists(auth_dir) and not os.listdir(auth_dir):
        os.rmdir(auth_dir)
        print("Removed empty (auth) directory")

import_replacements = {
    # If any imports reference (auth) which is unlikely in App Router,
    # but we will replace just in case.
}

if __name__ == '__main__':
    refactor_frontend()
    print("Done refactoring frontend")
