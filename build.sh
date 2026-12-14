#!/bin/sh
# Builds the hostable app into docs/ (GitHub Pages can serve this folder directly).
# Connect the alerts server with:  MAUSAM_API=https://mausam-closet.<you>.workers.dev ./build.sh
set -e
cd "$(dirname "$0")"
mkdir -p docs
{
  printf '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'
  printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
  printf '<meta name="description" content="Islamabad weather and what to wear today, Eastern and Western.">\n'
  printf '<meta name="theme-color" content="#2f86d6">\n'
  printf '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
  printf '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Mausam">\n'
  printf '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">\n'
  printf '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>\n'
  printf '<script>window.MAUSAM_HOSTED=true;window.MAUSAM_API="%s"</script>\n</head><body>\n' "${MAUSAM_API:-}"
  cat app.html
  printf '\n</body></html>\n'
} > docs/index.html
cp assets/sw.js assets/manifest.webmanifest docs/
for f in icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do [ -f "assets/$f" ] && cp "assets/$f" docs/; done
echo "Built docs/"
