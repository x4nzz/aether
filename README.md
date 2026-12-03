# Aether

A BitChord & Apple Music Liquid Glass theme for Spicetify.

## Installation (Windows PowerShell)

~~~powershell
$themesDir = Join-Path (Split-Path (spicetify -c)) "Themes"
git clone https://github.com/x4nzz/aether.git "$themesDir\Aether"

spicetify config current_theme Aether
spicetify config color_scheme BitChordDark
spicetify config inject_css 1 replace_colors 1 inject_theme_js 1
spicetify apply
~~~

## Shortcuts
- `L` / `Alt + L` — Toggle Aether Lyrics
- `Alt + A` — Open Aether Settings
- `Esc` — Close Lyrics or Settings modal
