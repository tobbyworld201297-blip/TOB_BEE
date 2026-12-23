> **Исторические команды ручной установки. Не выполнять на действующем VPS.**
> Для перехода на V2 используйте только [RELEASE-V2.md](RELEASE-V2.md).

# TOB_BEE — установка на RealityHost (Ubuntu 24.04)

Пакет создан из актуальной версии сайта. Дизайн, игровые картриджи, BEE TV,
обложки, игры, голосования, идеи и кабинет сохранены. Серверный запуск:
Vinext + Node.js 24 + SQLite. Внешний D1 и ChatGPT не нужны.

## 1. Загрузка

В WinSCP поместите архив TOB_BEE-vps.zip и отдельный приватный снимок
TOB_BEE-vps-data.sqlite в /home/tobbee (НЕ в public/). База — это данные
старого сайта, а не шаблон: не публикуйте и не пересылайте её.

На сервере, под пользователем tobbee (НЕ root):

```bash
cd /var/www/tobbee
unzip -t /home/tobbee/TOB_BEE-vps.zip
unzip -o /home/tobbee/TOB_BEE-vps.zip
mkdir -p -m 700 ~/.local/share/tobbee
chmod 700 ~/.local/share/tobbee
if [ ! -e ~/.local/share/tobbee/tobbee.sqlite ]; then
  install -m 600 /home/tobbee/TOB_BEE-vps-data.sqlite ~/.local/share/tobbee/tobbee.sqlite
else
  echo "База уже существует — не заменяем!"
fi
test -f .env || (umask 077; cp .env.example .env)
chmod 600 .env
npm run db:check
npm test
npm run build
```

Зависимости и lockfile совпадают с исходным проектом. Если node_modules
отсутствует или установка повреждена, сначала выполните npm run install:ci.
Не удаляйте node_modules, пока он исправен. Существующую базу не перезаписывайте.

Снимок: одна запись hub, одно предложение игры; votes, likes, game_catalog
были пусты. Старое поле owner сохранено как историческое; реальные права
вычисляются по TWITCH_OWNER_ID, поэтому оно не открывает кабинет.
Если облачный сайт изменился после выгрузки, требуется новый снимок.

## 2. Запуск и проверка

```bash
cd /var/www/tobbee
pm2 start ecosystem.config.cjs
pm2 save
pm2 status
curl -sS -o /dev/null -w 'Главная: %{http_code}\n' http://127.0.0.1:3000/
curl -sS http://127.0.0.1:3000/api/hub | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{const j=JSON.parse(s);console.log({signed:j.signed,admin:j.admin,authReady:j.authReady,games:j.data.games.length});})'
curl -sS -o /dev/null -w 'Nginx: %{http_code}\n' -H 'Host: tobbee.ru' http://127.0.0.1/
```

Ожидается HTTP 200 и signed=false, admin=false. authReady=false нормально,
пока Twitch Client ID/Secret/Owner ID не настроены. В случае ошибки:
pm2 logs tobbee --lines 60 --nostream. Не публикуйте .env.
Старый dist будет заменён новой сборкой — wrangler запускать не нужно.

## 3. DNS и HTTPS

В панели управления DNS домена (REG.RU, если его NS используются):
- A @ → 84.21.191.165
- A www → 84.21.191.165 (или CNAME www → tobbee.ru.)
- Удалите только конфликтующие A/AAAA записи этих двух имён. Не трогайте
  NS, MX, TXT и другие записи. AAAA добавляйте только при наличии рабочего IPv6.

Проверьте с VPS:
```bash
dig @1.1.1.1 tobbee.ru A +short
dig @1.1.1.1 www.tobbee.ru A +short
sudo nginx -t
sudo certbot --nginx -d tobbee.ru -d www.tobbee.ru
sudo certbot renew --dry-run
```
Запускайте certbot после того, как оба DNS-имени указывают на VPS. При
настройке только основного домена уберите www из команды и конфигурации.
В Nginx должен быть server_name tobbee.ru www.tobbee.ru и proxy_pass
http://127.0.0.1:3000. Сделайте www перенаправлением на https://tobbee.ru
после получения сертификата. Не открывайте порт 3000 в UFW.

## 4. OAuth

См. TWITCH-SETUP.md. Вход работает после HTTPS, установки трёх параметров
TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET, TWITCH_OWNER_ID и перезапуска PM2.
Проверьте гостевой режим в инкогнито, вход под tob_bee (владелец), вход под
другим аккаунтом (зритель), выход, голосования и кабинет.

## 5. Хранение данных

Данные по умолчанию: ~/.local/share/tobbee/tobbee.sqlite.
SQLite хранит WAL рядом с БД. Не используйте cp для копии работающей БД:
выполняйте согласованный онлайн-бэкап, например:

```bash
cd /var/www/tobbee
mkdir -p -m 700 ~/backups
umask 077
npm run db:backup
```

Отдельно сохраняйте .env в надёжном месте (не в публичном архиве).
При обновлениях проекта база остаётся вне /var/www/tobbee.
