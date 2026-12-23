type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function objects(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.map(object) : [];
}

function string(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function clean(s: string = "") {
  return s
    .replace(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\\s+/g, " ")
    .trim()
    .slice(0, 2000);
}

async function load(url: string, html = false): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: html ? "text/html" : "application/json" },
    signal: AbortSignal.timeout(8500),
  });
  if (!res.ok) throw Error("Store unavailable " + res.status);
  return html ? res.text() : res.json();
}

const url = (s: unknown) =>
  typeof s === "string" && s.startsWith("https://") && s.length <= 2000
    ? s
    : "";

function year(s: string) {
  return s?.match(/(?:19|20)\\d{2}/)?.[0] || "";
}

export async function steam(q: string) {
  const data = object(
    await load(
      "https://store.steampowered.com/api/storesearch/?term=" +
        encodeURIComponent(q) +
        "&l=russian&cc=us",
    ),
  );
  return objects(data.items)
    .filter((p) => p.type === "app")
    .slice(0, 6)
    .map((p) => ({
      store: "Steam",
      id: String(p.id ?? ""),
      name: clean(string(p.name)),
      cover: url(p.tiny_image),
    }));
}

export async function gog(q: string) {
  const data = object(
    await load(
      "https://catalog.gog.com/v1/catalog?query=" +
        encodeURIComponent(q) +
        "&limit=5&locale=en-US&countryCode=US&currencyCode=USD",
    ),
  );
  return objects(data.products)
    .filter((p) => p.productType === "game")
    .slice(0, 5)
    .map((p) => {
      const genres = objects(p.genres);
      return {
        store: "GOG",
        id: String(p.id ?? ""),
        name: clean(string(p.title)),
        cover: url(p.coverHorizontal),
        year: year(string(p.releaseDate)),
        genre: string(object(genres[0]).name),
      };
    });
}

export async function details(id: string, store: string) {
  if (store === "Steam") {
    let data: JsonObject = {};
    for (const lang of ["russian", "english"]) {
      try {
        const response = object(
          await load(
            "https://store.steampowered.com/api/appdetails?appids=" +
              encodeURIComponent(id) +
              "&l=" +
              lang +
              "&cc=us",
          ),
        );
        data = object(object(response[id]).data);
        if (Object.keys(data).length) break;
      } catch {
        // Try the next language when Steam's localized endpoint is unavailable.
      }
    }
    if (!Object.keys(data).length) throw Error();
    return {
      name: clean(string(data.name)),
      description: clean(
        string(data.short_description || data.about_the_game),
      ),
      cover: url(data.header_image),
      year: year(string(object(data.release_date).date)),
      genre: clean(string(object(objects(data.genres)[0]).description)),
      shots: objects(data.screenshots)
        .slice(0, 3)
        .map((s) => url(s.path_thumbnail))
        .filter(Boolean),
    };
  }

  const data = object(
    await load(
      "https://api.gog.com/products/" +
        encodeURIComponent(id) +
        "?expand=description,screenshots",
    ),
  );
  const descriptionData = object(data.description);
  let description =
    clean(string(descriptionData.lead)) ||
    clean(string(descriptionData.full));
  const slug = string(data.slug);
  if (description.startsWith("product_feature_")) description = "";
  if (description.length < 65 && /^[a-z0-9_-]+$/i.test(slug)) {
    try {
      const html = string(
        await load("https://www.gog.com/en/game/" + slug, true),
      );
      const part = html
        .split('<div class="description"')[1]
        ?.split("<div goodies")[0]
        ?.replace(/<p class="module">[\\s\\S]*?<\\/p>/gi, "");
      const text = part
        ?.split(/<\\/p>|<br\\s*\\/?>/gi)
        .map(clean)
        .find((s) => s.length > 70 && !s.includes("©"));
      description = text || description;
    } catch {
      // The catalog response remains usable when the product page cannot be fetched.
    }
  }
  const images = object(data.images);
  return {
    cover: url("https:" + string(images.background)),
    name: clean(string(data.title)),
    description: description.slice(0, 850),
    year: year(string(data.release_date)),
    shots: objects(data.screenshots)
      .slice(0, 3)
      .map((s) => {
        const formatted = objects(s.formatted_images);
        const preferred = formatted.find(
          (f) => f.formatter_name === "ggvgm_2x",
        );
        return url(object(preferred).image_url);
      })
      .filter(Boolean),
  };
}
