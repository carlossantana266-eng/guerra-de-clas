#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$ROOT_DIR/.." && pwd)"
WEB_DIR="$PROJECT_ROOT/web"
SRC_DIR="$ROOT_DIR/app/src/main"
BUILD_DIR="$ROOT_DIR/build"
DIST_DIR="$PROJECT_ROOT/dist"

ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$ANDROID_SDK/build-tools/35.0.0"
PLATFORM_JAR="$ANDROID_SDK/platforms/android-35/android.jar"

KEYSTORE="${KEYSTORE:-$ROOT_DIR/guerra-de-clas.jks}"
KEY_ALIAS="${KEY_ALIAS:-guerra_de_clas}"
STORE_PASS="${KEYSTORE_PASS:-android}"

echo "1) Preparando diretórios e copiando assets web..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$DIST_DIR"
rm -rf "$SRC_DIR/assets"
mkdir -p "$SRC_DIR/assets/icons" "$SRC_DIR/assets/sprites"
cp "$WEB_DIR/index.html" "$WEB_DIR/styles.css" "$WEB_DIR/i18n.js" "$WEB_DIR/pi-config.js" "$WEB_DIR/pi-bridge.js" "$WEB_DIR/social.js" "$WEB_DIR/audio.js" "$WEB_DIR/game.js" "$ROOT_DIR/apk-fiat.js" "$SRC_DIR/assets/"
cp "$WEB_DIR/icons/favicon-64.png" "$WEB_DIR/icons/icon-192.png" "$WEB_DIR/icons/apple-touch-icon.png" "$SRC_DIR/assets/icons/"
cp "$WEB_DIR/sprites/"*.png "$SRC_DIR/assets/sprites/"
# Remove service worker registration & external CDN Pi SDK inside APK offline assets and inject APK-only PagBank addon
python3 - "$SRC_DIR/assets/index.html" <<'PY'
import sys, pathlib, re
p = pathlib.Path(sys.argv[1])
txt = p.read_text(encoding="utf-8")
start = txt.find("<script>\n    if ('serviceWorker'")
if start != -1:
    end = txt.find("</script>", start) + len("</script>")
    txt = txt[:start] + txt[end:]
txt = txt.replace('  <link rel="manifest" href="./manifest.webmanifest" />\n', '')
txt = txt.replace('  <script src="https://sdk.minepi.com/pi-sdk.js"></script>\n', '')
txt, n = re.subn(r'([ \t]*<script\s+src="\./game\.js[^"]*"></script>)', r'\1\n  <script src="./apk-fiat.js"></script>', txt, count=1)
assert n == 1 and './apk-fiat.js"' in txt, "Failed to inject apk-fiat.js into APK index.html"
p.write_text(txt, encoding="utf-8")
PY

echo "2) Compilando recursos Android com aapt2..."
"$BUILD_TOOLS/aapt2" compile --dir "$SRC_DIR/res" -o "$BUILD_DIR/compiled/res.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$SRC_DIR/AndroidManifest.xml" \
  -A "$SRC_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --auto-add-overlay \
  "$BUILD_DIR/compiled/res.zip"

echo "3) Compilando código Java..."
javac --release 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  $(find "$SRC_DIR/java" "$BUILD_DIR/gen" -name "*.java")

echo "4) Convertendo bytecode para DEX com d8..."
"$BUILD_TOOLS/d8" \
  --lib "$PLATFORM_JAR" \
  --min-api 24 \
  --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name "*.class")

echo "5) Empacotando classes.dex e alinhando APK..."
zip -q -j "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex/classes.dex"
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "6) Gerando chave de assinatura APK..."
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass "$STORE_PASS" \
    -keypass "$STORE_PASS" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Guerra de Clas, O=GuerraDeClas, C=BR"
fi

echo "7) Assinando APK final..."
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$STORE_PASS" \
  --key-pass "pass:$STORE_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --out "$DIST_DIR/GuerraDeClas.apk" \
  "$BUILD_DIR/aligned.apk"

echo "8) Verificando assinatura do APK..."
"$BUILD_TOOLS/apksigner" verify --verbose "$DIST_DIR/GuerraDeClas.apk" | head -n 12
ls -lh "$DIST_DIR/GuerraDeClas.apk"
