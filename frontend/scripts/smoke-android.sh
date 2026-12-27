#!/usr/bin/env bash
# Ставит APK в эмулятор, проходит от меню до паузы и делает снимки.
# Падает, если приложение вылетело или на экране нет нужной кнопки.
# Запуск: smoke-android.sh <путь к apk> <папка для снимков>
set -euo pipefail
apk=$1 out=$2 app=com.che1enger.tower
image='system-images;android-35;google_apis;x86_64'
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
# Без этого avdmanager и emulator на машинах GitHub ищут виртуальный телефон в разных папках
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$out" "$ANDROID_AVD_HOME"

fail() {
  echo "::error::$1"
  adb logcat -d >"$out/logcat.txt" 2>/dev/null || true
  grep -E 'Capacitor/Console|FATAL EXCEPTION|AndroidRuntime' "$out/logcat.txt" | tail -40 || true
  exit 1
}

# Печатает центр элемента с таким текстом, а если его нет — весь текст экрана в stderr
locate() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
  adb exec-out cat /sdcard/ui.xml 2>/dev/null | python3 -c '
import re, sys, xml.etree.ElementTree as tree
wanted, seen = sys.argv[1].lower(), []
try:
    nodes = tree.fromstring(sys.stdin.buffer.read()).iter("node")
except tree.ParseError:
    sys.exit("экран не прочитан")
for node in nodes:
    text = node.get("text") or node.get("content-desc") or ""
    if text.strip().lower() == wanted:
        left, top, right, bottom = map(int, re.findall(r"-?\d+", node.get("bounds")))
        # Пока шторка не выехала, у кнопки нулевой размер: нажатие ушло бы в угол экрана
        if right > left and bottom > top:
            print((left + right) // 2, (top + bottom) // 2)
            sys.exit()
    if text.strip():
        seen.append(text.strip())
sys.exit(" | ".join(seen))' "$1"
}

# Ждёт до 40 секунд, пока текст появится и перестанет двигаться, и делает снимок
see() {
  local deadline=$((SECONDS + 40)) screen="$out/screen.txt"
  until position=$(locate "$1" 2>"$screen") && [ "$position" = "$(locate "$1" 2>/dev/null)" ]; do
    [ $SECONDS -lt $deadline ] || {
      adb exec-out screencap -p >"$out/$2-нет.png"
      fail "Нет «$1» на экране. Видно: $(cat "$screen")"
    }
    sleep 1
  done
  adb exec-out screencap -p >"$out/$2.png"
  echo "есть «$1» в точке $position"
}

[ -w /dev/kvm ] || sudo chmod 666 /dev/kvm
(yes 2>/dev/null || true) | sdkmanager --install emulator platform-tools "$image" >/dev/null
echo no | avdmanager create avd --force --name smoke --package "$image" --device pixel_7 >/dev/null
emulator -avd smoke -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$out/emulator.log" 2>&1 &
emulator=$!
until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do
  kill -0 $emulator 2>/dev/null || { tail -40 "$out/emulator.log"; echo '::error::Эмулятор закрылся'; exit 1; }
  [ $SECONDS -lt 480 ] || { tail -40 "$out/emulator.log"; echo '::error::Эмулятор не загрузился'; exit 1; }
  sleep 2
done
echo "эмулятор загрузился за $SECONDS с"

adb install -r "$apk"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
see Play 1-menu
adb shell input tap $position
see Start 2-help
adb shell input tap $position
sleep 3
adb exec-out screencap -p >"$out/3-game.png"
adb shell input keyevent KEYCODE_BACK
see Resume 4-pause

adb shell pidof "$app" >/dev/null || fail 'Приложение вылетело'
adb logcat -d >"$out/logcat.txt"
! grep ' E Capacitor/Console' "$out/logcat.txt" || fail 'Ошибки в приложении'
echo 'Приложение работает'
