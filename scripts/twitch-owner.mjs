// Look up the fixed owner's numeric Twitch ID using app credentials.
// No token or secret is printed, written to disk, or passed as a shell argument.
const client_id=process.env.TWITCH_CLIENT_ID?.trim(), client_secret=process.env.TWITCH_CLIENT_SECRET?.trim();
if (!client_id || !client_secret) {
  console.error("Сначала заполните TWITCH_CLIENT_ID и TWITCH_CLIENT_SECRET в .env.");
  process.exit(1);
}
try {
  const token=await fetch("https://id.twitch.tv/oauth2/token", {
    method:"POST",body:new URLSearchParams({client_id,client_secret,grant_type:"client_credentials"}),signal:AbortSignal.timeout(15000)
  });
  if(!token.ok)throw Error("Twitch token endpoint: HTTP "+token.status);
  const {access_token}=await token.json();
  if(!access_token)throw Error("Twitch не выдал токен");
  const user=await fetch("https://api.twitch.tv/helix/users?login=tob_bee", {
    headers:{"Client-Id":client_id,Authorization:"Bearer "+access_token},signal:AbortSignal.timeout(15000)
  });
  if(!user.ok)throw Error("Twitch Users API: HTTP "+user.status);
  const {data}=await user.json();
  const account=data?.[0];
  if(account?.login!=="tob_bee" || !/^\d+$/.test(account?.id))throw Error("Аккаунт tob_bee не найден");
  console.log("Проверенный аккаунт:",account.login);
  console.log("Добавьте в .env: TWITCH_OWNER_ID="+account.id);
} catch(e) { console.error(e instanceof Error?e.message:"Не удалось получить ID"); process.exitCode=1; }
