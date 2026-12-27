#!/usr/bin/env bash
# Ставит приложение в симулятор iPhone, запускает и делает снимок. Падает, если приложение вылетело.
# Запуск: smoke-ios.sh <путь к App.app> <папка для снимков>
set -euo pipefail
bundle=$1 out=$2 app=com.che1enger.tower
mkdir -p "$out"

device=$(xcrun simctl list devices available -j |
  python3 -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print([x["udid"] for k in sorted(d) for x in d[k] if x["name"].startswith("iPhone")][-1])')
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$bundle"
pid=$(xcrun simctl launch "$device" "$app" | awk '{print $2}')
sleep 15
xcrun simctl io "$device" screenshot "$out/1-menu.png"
kill -0 "$pid" || { echo 'Приложение вылетело'; exit 1; }
