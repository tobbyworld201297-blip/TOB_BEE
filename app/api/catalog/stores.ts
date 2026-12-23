async function load(url: string, html = false): Promise<any> {
  const res = await fetch(url, {
    headers: { Accept: html ? "text/html" : "application/json" },
    signal: AbortSignal.timeout(8500),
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
function year(s: string) {
  return s?.match(/(?:19|20)\d{2}/)?.[0] || "";
}
export async function steam(q: string) {
  const data = await load(
    "https://store.steampowered.com/api/storesearch/?term=" +
      encodeURIComponent(q) +
      "&l=russian&cc=us",
  );
  return data.items
    .filter((p: any) => p.type === "app")
    .slice(0, 6)
    .map((p: any) => ({
      store: "Steam",
      id: String(p.id),
      name: clean(p.name),
      cover: url(p.tiny_image),
    }));
}
export async function gog(q: string) {
  const data = await load(
    "https://catalog.gog.com/v1/catalog?query=" +
      encodeURIComponent(q) +
      "&limit=5&locale=en-US&countryCode=US&currencyCode=USD",
  );
  return data.products
    .filter((p: any) => p.productType === "game")
    .slice(0, 5)
    .map((p: any) => ({
      store: "GOG",
      id: String(p.id),
      name: clean(p.title),
      cover: url(p.coverHorizontal),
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
          await load(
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
        .map((s: any) => url(s.path_thumbnail))
        .filter(Boolean),
    };
  }
  const data = await load(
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
      .map((s: any) =>
        url(
          s.formatted_images?.find((f: any) => f.formatter_name === "ggvgm_2x")
            ?.image_url,
        ),
      )
      .filter(Boolean),
  };
}
