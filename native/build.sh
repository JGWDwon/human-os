set -eu
: "${ANDROID_JAR:?}" "${BT:?}" "${KEYSTORE:?}" "${STOREPASS:?}"
rm -rf build/classes;mkdir -p build/classes
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -I "$ANDROID_JAR" --manifest AndroidManifest.xml -A assets -R build/res.zip --auto-add-overlay -0 pdf -o build/base.apk
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$BT/core-lambda-stubs.jar:$ANDROID_JAR" -d build/classes java/*.java
"$BT/d8" --lib "$ANDROID_JAR" --min-api 29 --output build build/classes/kr/humanos/study/orbit36/*.class
(cd build;zip -q base.apk classes.dex)
"$BT/zipalign" -f 4 build/base.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out build/HumanOS.apk build/aligned.apk
"$BT/apksigner" verify --verbose build/HumanOS.apk
actual=$("$BT/apksigner" verify --print-certs build/HumanOS.apk | awk '/Signer #1 certificate SHA-256 digest:/ {print $NF}')
[ "$actual" = "$(cat signer.sha256)" ] || { rm -f build/HumanOS.apk; echo '배포 중단 · 36판과 서명이 다릅니다.' >&2; exit 1; }
unzip -p build/HumanOS.apk res/raw/bell2.mp3 | cmp res/raw/bell2.mp3 -
