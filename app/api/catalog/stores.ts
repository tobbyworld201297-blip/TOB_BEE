type SteamItem={type?:string;id:number|string;name:string;tiny_image?:string};
type GogItem={productType?:string;id:number|string;title:string;coverHorizontal?:string;coverVertical?:string;releaseDate?:string;genres?:{name:string}[]};
type SteamDetails={name:string;short_description?:string;about_the_game?:string;header_image?:string;release_date?:{date:string};genres?:{description:string}[];screenshots?:{path_thumbnail:string;path_full?:string}[]};
type GogDetails={description?:{lead?:string;full?:string};slug:string;images?:{background:string};title:string;release_date?:string;screenshots?:{formatted_images?:{formatter_name:string;image_url:string}[]}[]};
async function load<T>(url: string, html?: false): Promise<T>;
async function load(url: string, html: true): Promise<string>;
async function load(url: string, html = false): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: html ? "text/html" : "application/json" },
    signal: AbortSignal.timeout(5400),
  });
  if (!res.ok) throw Error("Store unavailable " + res.status);
  return html ? res.text() : res.json();
}
function clean(s: string = "") {
  return s
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2000);
}
const url = (s: unknown) =>
  typeof s === "string" && s.startsWith("https://") && s.length <= 2000
    ? s
    : "";
function year(s?: string) {
  return s?.match(/(?:19|20)\d{2}/)?.[0] || "";
}
export async function steam(q: string) {
  const data = await load<{items:SteamItem[]}>(
    "https://store.steampowered.com/api/storesearch/?term=" +
      encodeURIComponent(q) +
      "&l=russian&cc=us",
  );
  return data.items
    .filter((p) => p.type === "app"||p.type==="game"||!p.type)
    .slice(0, 12)
    .map((p) => ({
      store: "Steam",
      id: String(p.id),
      name: clean(p.name),
      cover: url(p.tiny_image)||"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/"+p.id+"/header.jpg",
    }));
}
export async function gog(q: string) {
  const data = await load<{products:GogItem[]}>(
    "https://catalog.gog.com/v1/catalog?query=" +
      encodeURIComponent(q) +
      "&limit=5&locale=en-US&countryCode=US&currencyCode=USD",
  );
  return data.products
    .filter((p) => !p.productType||String(p.productType).toLowerCase()==="game")
    .slice(0, 5)
    .map((p) => ({
      store: "GOG",
      id: String(p.id),
      name: clean(p.title),
      cover: url(p.coverHorizontal||p.coverVertical),
      year: year(p.releaseDate),
      genre: p.genres?.[0]?.name || "",
    }));
}
export async function details(id: string, store: string) {
  if (store === "Steam") {
    let data;
    for (const lang of ["russian", "english"]) {
      try {
        data = (
          await load<Record<string,{data?:SteamDetails}>>(
            "https://store.steampowered.com/api/appdetails?appids=" +
              id +
              "&l=" +
              lang +
              "&cc=us",
          )
        )[id]?.data;
        if (data) break;
      } catch {}
    }
    if (!data) throw Error();
    return {
      name: clean(data.name),
      description: clean(data.short_description || data.about_the_game),
      cover: url(data.header_image),
      year: year(data.release_date?.date),
      genre: clean(data.genres?.[0]?.description),
      shots: (data.screenshots || [])
        .slice(0, 3)
        .map((s) => url(s.path_full) || url(s.path_thumbnail))
        .filter(Boolean),
    };
  }
  const data = await load<GogDetails>(
    "https://api.gog.com/products/" + id + "?expand=description,screenshots",
  );
  let description =
    clean(data.description?.lead || "") || clean(data.description?.full || "");
  if (description.startsWith("product_feature_")) description = "";
  if (description.length < 65 && /^[a-z0-9_-]+$/i.test(data.slug)) {
    try {
      const html: string = await load(
        "https://www.gog.com/en/game/" + data.slug,
        true,
      );
      const part = html
        .split('<div class="description"')[1]
        ?.split("<div goodies")[0]
        ?.replace(/<p class="module">[\s\S]*?<\/p>/gi, "");
      const text = part
        ?.split(/<\/p>|<br\s*\/?>/gi)
        .map(clean)
        .find((s) => s.length > 70 && !s.includes("©"));
      description = text || description;
    } catch {}
  }
  return {
    cover: url("https:" + data.images?.background),
    name: clean(data.title),
    description: description.slice(0, 850),
    year: year(data.release_date),
    shots: (data.screenshots || [])
      .slice(0, 3)
      .map((s) =>
        url(
          s.formatted_images?.find((f) => f.formatter_name === "ggvgm_2x")
            ?.image_url,
        ),
      )
      .filter(Boolean),
  };
}
