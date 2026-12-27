# Ответы на анкеты

Верны для версии 1.0.0: без рекламы, покупок и аналитики. Если это изменится, анкеты нужно обновить.

## Google Play

**App access** — «All or some functionality is restricted». Битвы требуют входа. Создайте в игре отдельный аккаунт для проверяющих и впишите его ник и пароль.

**Ads** — No.

**Content rating** — категория Game. Насилие, страх, секс, брань, наркотики, азартные игры — No. Users can interact or exchange content — Yes: в битвах и рекордах видны ники других игроков. Чата, обмена файлами, передачи местоположения и покупок нет — No.

**Target audience** — 13–15, 16–17, 18 and over. Не отмечайте возраст до 13: тогда действуют [правила для детских приложений](https://support.google.com/googleplay/android-developer/answer/9893335), а при регистрации игра спрашивает почту.

**Data safety**

| Вопрос | Ответ |
| --- | --- |
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data encrypted in transit? | Yes |
| Which methods of account creation does your app support? | Username and password |
| Delete account URL | адрес `/delete-account.html` |

| Данные | Collected | Shared | Обязательно | Цель |
| --- | --- | --- | --- | --- |
| Personal info → Email address | Yes | No | Users can choose | Account management |
| Personal info → User IDs | Yes | No | Users can choose | App functionality, Account management |
| App activity → Other actions (результаты игр) | Yes | No | Users can choose | App functionality |

«Users can choose» — потому что классика и расстановка работают без аккаунта. Хостинг, база данных и отправка писем обрабатывают данные по поручению разработчика, это не считается передачей (Shared).

**Government, Financial, Health, News** — нет. **Advertising ID** — No.

**Store settings** — Game → Puzzle.

## App Store

**Category** — Games → Puzzle, вторая — Casual.

**App Privacy** — собираем данные. Для всех трёх видов: цель App Functionality, связаны с игроком (Linked) — Yes, отслеживание (Tracking) — No. То же записано в `PrivacyInfo.xcprivacy`.

| Данные | Что это |
| --- | --- |
| Contact Info → Email Address | почта аккаунта |
| Identifiers → User ID | ник |
| User Content → Gameplay Content | рекорды и история игр |

**Age Rating** — везде None или No. Чата, рекламы, покупок, азартных игр и доступа к произвольным сайтам в игре нет. Ожидаемый рейтинг — 4+.

**Encryption** — уже указано в приложении: только стандартное шифрование соединения.

**Content Rights** — No: чужих материалов нет. Звуки создаёт сама игра, шрифты Geist под лицензией OFL.

**Digital Services Act** — укажите, продаёте ли вы что-то как бизнес. Бесплатная игра без рекламы от частного лица обычно не делает вас торговцем (trader), но решать вам.

**App Review Information** — Sign-in required: Yes, данные того же аккаунта для проверяющих. В Notes:

```
Towerloop is a block puzzle on a four-sided tower. A row disappears only when it is filled all the way around, on all four sides.

Classic and Placement work offline and without an account. An account is needed only for Battle and for the online records.

To test Battle, open the app on two devices with two different accounts and press "Find opponent" on both. The server may need up to a minute to wake up before the first battle.

An account can be deleted in the app: Profile, then Delete account.

The game is bundled in the app and does not load its code from a website. It uses haptics, native system bars and the iOS safe areas, and it runs without a network connection.
```
