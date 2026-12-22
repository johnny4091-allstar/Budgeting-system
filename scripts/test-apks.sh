#!/bin/bash
# Makes the three Android test copies for test/android.cjs. They're signed with throwaway keys and update from this computer.
set -e; out=$(realpath -m "$1"); mkdir -p "$out"; cd "$(dirname "$0")/.."
for k in right wrong; do [ -f "$out/$k.jks" ] || keytool -genkeypair -keystore "$out/$k.jks" -storetype PKCS12 -alias ledgerwren -keyalg RSA -keysize 2048 -validity 30 -storepass testing1 -dname CN=test 2> /dev/null; done
node node_modules/@capacitor/cli/bin/capacitor sync android; export ANDROID_KEYSTORE="$out/right.jks" ANDROID_KEYSTORE_PASSWORD=testing1 ANDROID_KEY_ALIAS=ledgerwren; cd android
for v in 1.0.0 1.0.1; do ./gradlew assembleDirectRelease --console=plain -q -PtestVersion=$v -PtestUpdates=http://127.0.0.1:8765/android.json; cp app/build/outputs/apk/direct/release/app-direct-release.apk "$out/test-$v.apk"; done
signer=$(ls -d "${ANDROID_HOME:-/opt/android}"/build-tools/*/ | sort -V | tail -1)apksigner; cp "$out/test-1.0.1.apk" "$out/wrong-key.apk"; "$signer" sign --ks "$out/wrong.jks" --ks-pass pass:testing1 "$out/wrong-key.apk"; ls -la "$out"
