#!/bin/sh
# Publica o APK compilado no ramo "dist" (só a última versão; o histórico do ramo é substituído).
# Uso: sh tools/publicar_release.sh "notas curtas"
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
APK="$ROOT/TekkenCompanion.apk"
GRADLE="$ROOT/android/app/build.gradle"
CODE=$(sed -n 's/.*versionCode \([0-9]*\).*/\1/p' "$GRADLE")
NAME=$(sed -n 's/.*versionName "\(.*\)".*/\1/p' "$GRADLE")
NOTES=${1:-}
FILE="TekkenCompanion-$NAME.apk"
TMP=$(mktemp -d)
cp "$APK" "$TMP/$FILE"
python -c "import json,sys;print(json.dumps({'versionCode':int(sys.argv[1]),'versionName':sys.argv[2],'apk':sys.argv[3],'notes':sys.argv[4]},ensure_ascii=False))" "$CODE" "$NAME" "$FILE" "$NOTES" > "$TMP/version.json"
cd "$TMP"
git init -q -b dist
git add .
git -c user.name=wangbroomk-sys -c user.email=356604692+wangbroomk-sys@users.noreply.github.com commit -q -m "Release $NAME"
git push -f "$(git -C "$ROOT" remote get-url origin)" dist
echo "Publicado $NAME ($FILE)"
