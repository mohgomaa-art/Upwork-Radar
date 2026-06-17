import os
import json
import sys
from pathlib import Path

try:
    from PyQt6.QtGui import QImage, QPainter
    from PyQt6.QtSvg import QSvgRenderer
    from PyQt6.QtCore import Qt
    from PyQt6.QtWidgets import QApplication
except ImportError:
    print("Error: PyQt6 is not installed. Please run: pip install PyQt6")
    sys.exit(1)

# --- Configuration ---
# Base directory is the current working directory (upwork-radar-ext)
BASE_DIR = Path(r"C:\Users\mnile\Desktop\upwork\upwork-radar-ext")
PUBLIC_DIR = BASE_DIR / "public"
ICONS_DIR = PUBLIC_DIR / "icons"
SVG_FILE = PUBLIC_DIR / "logo.svg" 
MANIFEST_FILE = BASE_DIR / "manifest.json"

ICON_SIZES = [16, 32, 48, 128]

def create_icons():
    """Converts the source SVG into multiple PNG sizes."""
    if not SVG_FILE.exists():
        print(f"Error: Input SVG not found at {SVG_FILE}")
        print("Please ensure your SVG is named 'logo.svg' and placed in the 'public' folder.")
        sys.exit(1)

    # 1. Create icons folder if it does not exist
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Directory ready: {ICONS_DIR}")

    # PyQt requires a QApplication instance to render fonts/graphics properly
    app = QApplication(sys.argv)
    
    renderer = QSvgRenderer(str(SVG_FILE))
    if not renderer.isValid():
        print("Error: Failed to load SVG file. It might be corrupted.")
        sys.exit(1)

    # 2. Generate PNGs
    generated_icons = {}
    for size in ICON_SIZES:
        png_path = ICONS_DIR / f"icon{size}.png"
        
        # Create a transparent QImage
        image = QImage(size, size, QImage.Format.Format_ARGB32)
        image.fill(Qt.GlobalColor.transparent)
        
        # Paint the SVG onto the Image
        painter = QPainter(image)
        # Enable anti-aliasing for smooth edges
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        
        renderer.render(painter)
        painter.end()
        
        # Save the file
        if image.save(str(png_path)):
            print(f"Successfully generated: {png_path.name}")
            # Store relative path for manifest update
            generated_icons[str(size)] = f"public/icons/icon{size}.png"
        else:
            print(f"Failed to save: {png_path.name}")

    return generated_icons

def update_manifest(icons_map):
    """Updates the manifest.json file with the generated icons."""
    if not MANIFEST_FILE.exists():
        print(f"\nWarning: manifest.json not found at {MANIFEST_FILE}.")
        print("Skipping manifest update.")
        return

    try:
        with open(MANIFEST_FILE, 'r', encoding='utf-8') as f:
            manifest_data = json.load(f)
        
        # Update or create the "icons" object in the manifest
        if "icons" not in manifest_data:
            manifest_data["icons"] = {}
            
        manifest_data["icons"].update(icons_map)

        # Update action/browser_action icons if they exist
        action_key = "action" if "manifest_version" in manifest_data and manifest_data["manifest_version"] == 3 else "browser_action"
        
        if action_key in manifest_data:
            if "default_icon" not in manifest_data[action_key]:
                manifest_data[action_key]["default_icon"] = {}
            manifest_data[action_key]["default_icon"].update(icons_map)

        with open(MANIFEST_FILE, 'w', encoding='utf-8') as f:
            json.dump(manifest_data, f, indent=2)
            
        print("\nSuccessfully updated manifest.json with new icon paths.")

    except json.JSONDecodeError:
        print("\nError: manifest.json is not valid JSON. Cannot update.")
    except Exception as e:
        print(f"\nError updating manifest: {str(e)}")

if __name__ == "__main__":
    print("Starting Upwork Radar Icon Generation...")
    icon_paths = create_icons()
    if icon_paths:
        update_manifest(icon_paths)
    print("\nProcess complete!")