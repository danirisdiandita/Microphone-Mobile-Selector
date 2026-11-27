#!/usr/bin/env bash
# Builds an installable MicCheck APK into build-output/.
#
#   scripts/build-apk.sh            release APK (debug-signed, R8-minified)
#   scripts/build-apk.sh --debug    debug APK (loads JS from Metro: npx expo start)
#   scripts/build-apk.sh --clean    regenerate android/ with expo prebuild --clean first
set -euo pipefail

FALLBACK_JDK=/usr/lib/jvm/java-17-openjdk-amd64

die() {
  echo "error: $*" >&2
  exit 1
}

usage() {
  sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'
}

variant=release
clean=false
for arg in "$@"; do
  case "$arg" in
    --debug) variant=debug ;;
    --clean) clean=true ;;
    -h | --help)
      usage
      exit 0
      ;;
    *) die "unknown option '$arg' (try --help)" ;;
  esac
done

cd "$(dirname "${BASH_SOURCE[0]}")/.."
repo_root=$(pwd)

command -v node >/dev/null || die "node is not on PATH"
command -v npx >/dev/null || die "npx is not on PATH"

java_major() {
  "$1" -version 2>&1 | awk -F'"' '/version/ { split($2, v, "."); print (v[1] == "1") ? v[2] : v[1]; exit }'
}

resolve_java_home() {
  local java_bin=""
  if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
    java_bin="$JAVA_HOME/bin/java"
  elif command -v java >/dev/null; then
    java_bin=$(command -v java)
  fi
  local major=""
  [[ -n "$java_bin" ]] && major=$(java_major "$java_bin")
  if [[ "$major" =~ ^[0-9]+$ ]] && ((major >= 17)); then
    java_bin=$(readlink -f "$java_bin")
    dirname "$(dirname "$java_bin")"
    return
  fi
  [[ -x "$FALLBACK_JDK/bin/java" ]] || die "JDK 17 or newer is required. Install it or set JAVA_HOME."
  echo "$FALLBACK_JDK"
}

JAVA_HOME=$(resolve_java_home)
export JAVA_HOME
echo "Using JDK $(java_major "$JAVA_HOME/bin/java") at $JAVA_HOME"

ANDROID_HOME=${ANDROID_HOME:-$HOME/Android/Sdk}
[[ -d "$ANDROID_HOME" ]] || die "Android SDK not found at $ANDROID_HOME. Set ANDROID_HOME."
export ANDROID_HOME

if [[ ! -d node_modules ]]; then
  echo "Installing dependencies (npm ci)"
  npm ci
fi

if [[ "$clean" == true ]]; then
  echo "Regenerating android/ (expo prebuild --clean)"
  npx expo prebuild --platform android --clean --no-install
elif [[ ! -d android ]]; then
  echo "Generating android/ (expo prebuild)"
  npx expo prebuild --platform android --no-install
fi

if [[ ! -f android/local.properties ]] || ! grep -q '^sdk.dir=' android/local.properties; then
  echo "sdk.dir=$ANDROID_HOME" >>android/local.properties
fi

if [[ "$variant" == release ]]; then
  task=assembleRelease
else
  task=assembleDebug
fi
echo "Running ./gradlew $task"
(cd android && ./gradlew "$task")

version=$(node -p "require('./app.json').expo.version")
apk="android/app/build/outputs/apk/$variant/app-$variant.apk"
[[ -f "$apk" ]] || die "Gradle finished but $apk is missing"

mkdir -p build-output
out="build-output/miccheck-$variant-$version.apk"
cp "$apk" "$out"

echo
echo "APK: $repo_root/$out ($(du -h "$out" | cut -f1))"
if [[ "$variant" == release ]]; then
  echo "Note: this release APK is signed with the debug keystore from expo prebuild."
  echo "      It installs on devices for testing but must not be uploaded to the Play Store."
else
  echo "Note: debug APKs load JavaScript from Metro. Run 'npx expo start' and connect the device."
fi
