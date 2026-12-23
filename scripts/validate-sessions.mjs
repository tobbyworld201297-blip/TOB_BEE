import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
registerHooks({resolve(spec,ctx,next) {
  if (spec.startsWith(".") && ctx.parentURL?.startsWith("file:")) {
    const url=new URL(spec,ctx.parentURL);
    if(existsSync(url.pathname+".ts")) return next(url.href+".ts",ctx);
  }
  return next(spec,ctx);
}});
const {sweepSessions}=await import("../app/twitch-auth.ts");
await sweepSessions();
