#!/usr/bin/env bash
# Ставит APK в эмулятор, открывает игру и делает снимки. Падает, если приложение вылетело.
# Запуск: smoke-android.sh <путь к apk> <папка для снимков>
set -euo pipefail
apk=$1 out=$2 app=com.che1enger.tower
image='system-images;android-35;google_apis;x86_64'
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
mkdir -p "$out"

[ -w /dev/kvm ] || sudo chmod 666 /dev/kvm
(yes || true) | sdkmanager --install emulator platform-tools "$image" >/dev/null
echo no | avdmanager create avd --force --name smoke --package "$image" --device pixel_7 >/dev/null
emulator -avd smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$out/emulator.log" 2>&1 &
timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'

adb install -r "$apk"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 12
adb exec-out screencap -p >"$out/1-menu.png"

read -r width height < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((width / 2)) $((height * 91 / 100)) # «Играть»
sleep 6
adb exec-out screencap -p >"$out/2-help.png"
adb shell input tap $((width / 2)) $((height * 91 / 100)) # «Начать»
sleep 4
adb exec-out screencap -p >"$out/3-game.png"
adb shell input keyevent KEYCODE_BACK # «назад» ставит на паузу
sleep 2
adb exec-out screencap -p >"$out/4-back.png"

adb logcat -d >"$out/logcat.txt"
grep -E 'Capacitor/Console|chromium.*(ERROR|Uncaught)' "$out/logcat.txt" | tail -20 || true
adb shell pidof "$app" >/dev/null || { echo 'Приложение вылетело'; grep -A20 'FATAL EXCEPTION' "$out/logcat.txt"; exit 1; }
