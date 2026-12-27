# Публикация в Google Play и App Store

| Файл | Что внутри |
| --- | --- |
| [texts.uk.md](texts.uk.md), [texts.en.md](texts.en.md) | Название, описания, ключевые слова — по блоку на каждое поле |
| [forms.md](forms.md) | Ответы на анкеты: данные игроков, возрастной рейтинг, письмо проверяющему |
| `images/google-play` | Значок, шапка `feature.png` и снимки экрана |
| `images/app-store` | Снимки для iPhone и iPad |
| `images.mjs` | Скрипт, который рисует эти картинки заново |

Ссылки для анкет:

- политика конфиденциальности — `https://tetris-two-rouge.vercel.app/privacy.html`
- помощь — `https://tetris-two-rouge.vercel.app/support.html`
- удаление аккаунта — `https://tetris-two-rouge.vercel.app/delete-account.html`

## До первой публикации

1. **Проверьте название.** «Towerloop» — рабочее. Другое название подставит во все места одна команда из папки `frontend`:

   ```bash
   npm run rename -- "Новое название"
   ```

2. **Смените адрес сайта.** В нынешнем есть слово «tetris» — это чужой товарный знак, а адрес видят проверяющие и игроки. В Vercel: проект → Settings → Domains → добавьте, например, `towerloop.vercel.app`. Потом замените адрес в `frontend/.env.app` и `store`, добавьте его в `ALLOWED_ORIGINS` в `render.yaml`. После выпуска старый адрес отключать нельзя: установленные приложения обращаются к нему.
3. **Укажите адрес для связи.** Сейчас в `frontend/public/privacy.html` и `support.html` стоит ссылка на GitHub Issues. Почта подойдёт лучше: сообщения на GitHub видны всем.
4. **Прочитайте политику конфиденциальности.** Она описывает то, что игра делает сейчас. Если появятся реклама, аналитика или новый сервис, её нужно дополнить, как и ответы в анкетах.

Идентификатор приложения `com.che1enger.tower` после публикации изменить нельзя.

## Google Play

1. Зарегистрируйтесь в [Play Console](https://play.google.com/console) (25 $ один раз) и пройдите проверку личности.
2. Создайте ключ загрузки. Команда `keytool` есть в любой установке Java и Android Studio. Она спросит пароль — запишите его.

   ```bash
   keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

   Файл `upload.jks` и пароль храните отдельно от репозитория.
3. Добавьте секреты в GitHub: репозиторий → Settings → Secrets and variables → Actions.

   | Секрет | Значение |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | файл `upload.jks` в виде текста, команда ниже |
   | `ANDROID_KEYSTORE_PASSWORD` | пароль из шага 2 |

   Mac:

   ```bash
   base64 -i upload.jks | pbcopy
   ```

   Windows, PowerShell:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\upload.jks")) | Set-Clipboard
   ```

4. GitHub → Actions → «Выпуск» → Run workflow. Через несколько минут скачайте из Artifacts `google-play-…`: внутри `app-release.aab`.
5. В Play Console создайте приложение, заполните карточку из `texts.*.md` и `images/google-play`, анкеты — из `forms.md`.
6. Загрузите AAB в Testing → Closed testing. Личным аккаунтам, созданным после 13 ноября 2023 года, перед публикацией нужен [закрытый тест](https://support.google.com/googleplay/android-developer/answer/14151465): не меньше 12 участников 14 дней подряд.
7. После теста запросите доступ к выпуску: Dashboard → Apply for production.

## App Store

Mac не нужен: приложение собирает GitHub.

1. Вступите в [Apple Developer Program](https://developer.apple.com/programs/) (99 $ в год).
2. [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) → Identifiers → добавьте App ID `com.che1enger.tower`.
3. [App Store Connect](https://appstoreconnect.apple.com) → Apps → New App: платформа iOS, этот App ID, язык English (U.S.), SKU — любой, например `towerloop`.
4. App Store Connect → Users and Access → Integrations → App Store Connect API → создайте ключ с ролью Admin и скачайте файл `.p8`. Скачать его можно один раз.
5. Добавьте секреты в GitHub, там же, где для Android.

   | Секрет | Значение |
   | --- | --- |
   | `APPLE_API_KEY` | весь текст файла `.p8` |
   | `APPLE_API_KEY_ID` | Key ID из списка ключей |
   | `APPLE_API_ISSUER_ID` | Issuer ID над списком ключей |
   | `APPLE_TEAM_ID` | Team ID со страницы [Membership](https://developer.apple.com/account#MembershipDetailsCard) |

6. GitHub → Actions → «Выпуск» → Run workflow. Сборка появится во вкладке TestFlight через 10–30 минут. Поставьте её на свой iPhone и поиграйте.
7. Заполните карточку из `texts.*.md` и `images/app-store`, анкеты — из `forms.md`. Выберите сборку и нажмите Add for Review.

## Следующие версии

Измените `version` в `frontend/package.json` и снова запустите «Выпуск». Номер сборки растёт сам. Игра внутри приложения, поэтому обновление сайта её не меняет, но сервер общий: старые версии приложения должны продолжать с ним работать.

Если изменился интерфейс, перерисуйте картинки (нужен Playwright с Chromium):

```bash
node store/images.mjs
```
