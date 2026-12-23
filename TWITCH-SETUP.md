# Twitch OAuth — TOB_BEE на VPS

1. Войдите в https://dev.twitch.tv/console/apps под аккаунтом tob_bee.
   Пройдите необходимую проверку аккаунта Twitch (включая 2FA, если требуется).
2. Register Your Application:
   Name: TOB_BEE Hub (если занято, выберите уникальное имя)
   OAuth Redirect URLs: https://tobbee.ru/api/auth/twitch/callback
   Category: Website Integration
   Client Type: Confidential (если поле доступно).
   Нажмите Add рядом с URL и затем Create.
3. Manage → Client ID, New Secret. Секрет не отправляйте в чаты.
4. Только после согласования RELEASE-V2.md, на VPS в /var/www/tobbee выполните:
   
   ```bash
   test -f .env || (umask 077; cp .env.example .env)
   chmod 600 .env
   nano .env
   ```

   Заполните TWITCH_CLIENT_ID и TWITCH_CLIENT_SECRET, оставьте TWITCH_OWNER_ID
   пустым до проверки, сохраните TWITCH_REDIRECT_URI без изменений.
5. `npm run twitch:owner` найдёт числовой ID канала tob_bee через Twitch API.
   Вставьте этот ID в TWITCH_OWNER_ID в .env.
6. `pm2 restart tobbee` (или запустите приложение, если оно ещё не работает).
7. После настройки DNS и HTTPS откройте https://tobbee.ru и войдите через Twitch.

Используется OAuth Authorization Code Grant с одноразовым состоянием на 10 минут,
серверным обменом кода, локальной сессией до 24 часов (не дольше срока действия Twitch-токена), HttpOnly/Secure/SameSite=Lax
cookie и проверкой origin для записывающих запросов. Приложение не запрашивает
email или права на чат, хранит только зашифрованный токен доступа на сервере для периодической проверки Twitch; refresh-токен не сохраняется. Требуется таймер в RELEASE-V2.md.
Кабинет принадлежит исключительно числовому TWITCH_OWNER_ID, а не первому
вошедшему пользователю. Гости могут просматривать публичные данные без входа;
зрители могут голосовать, предлагать игры и ставить лайки.
Учётные записи старого сайта не сопоставляются с Twitch автоматически; при
наличии старых голосов их результаты сохраняются. Для нового голосования на
Twitch лучше создать новый опрос.

Документация: https://dev.twitch.tv/docs/authentication/register-app/
