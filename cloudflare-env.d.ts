declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    TWITCH_CLIENT_ID?: string;
    TWITCH_CLIENT_SECRET?: string;
    TWITCH_OWNER_ID?: string;
    TWITCH_REDIRECT_URI?: string;
    BUCKET?: R2Bucket;
  }
}
