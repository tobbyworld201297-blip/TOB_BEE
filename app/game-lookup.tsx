"use client";
import { useEffect, useRef, useState } from "react";
import { Game } from "./data";
import { Search } from "lucide-react";
type Item = {
  saved?: boolean;
  id: string;
  store: string;
  name: string;
  cover: string;
  genre?: string;
  year?: string;
  description?: string;
  shots?: string[];
};
export function GameLookup({ game }: { game: Game }) {
  const [name, rename] = useState(game.name),
    [auto, enable] = useState(!game.id),
    [items, list] = useState<Item[]>([]),
    [hint, say] = useState(""),
    [loading, wait] = useState(false),
    [preview, display] = useState(""),
    [retry, refresh] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    pending = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!auto || name.trim().length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      say("Поиск в Steam и GOG…");
      try {
        const r = await fetch(
          "/api/catalog?q=" + encodeURIComponent(name.trim()),
          { signal: stop.signal },
        );
        if (!r.ok) throw Error();
        const result = (await r.json()) as { items: Item[]; failed: string[] };
        if (stop.signal.aborted) return;
        list(result.items);
        const note = result.failed.length
          ? "Нет ответа от " + result.failed.join(" и ") + ". "
          : "";
        say(
          note +
            (result.items.length
              ? "Выбери игру для заполнения полей."
              : result.failed.length
                ? "Можно повторить поиск или заполнить поля вручную."
                : "Совпадений нет. Заполни карточку вручную."),
        );
      } catch {
        if (!stop.signal.aborted)
          say("Поиск недоступен. Поля можно заполнить вручную.");
      }
    }, 520);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [auto, name, retry]);
  useEffect(() => () => pending.current?.abort(), []);
  function clear() {
    pending.current?.abort();
    wait(false);
    say("");
    list([]);
    display("");
  }
  async function choose(item: Item) {
    const form = input.current?.form;
    if (!form) return;
    const get = (k: string) =>
      form.elements.namedItem(k) as HTMLInputElement | HTMLTextAreaElement;
    const keys = ["year", "genre", "cover", "description", "pictures"];
    const before = keys.map((k) => get(k).value);
    if (
      before.some(Boolean) &&
      !confirm(
        "Заменить совпадающие поля данными из " +
          item.store +
          "? Оценка, комментарий и журнал сохранятся.",
      )
    )
      return;
    const ctrl = new AbortController();
    pending.current = ctrl;
    wait(true);
    say("Загружаю карточку…");
    let data: Partial<Item> = {};
    try {
      if (item.saved) data = item;
      else {
        const r = await fetch(
          "/api/catalog?store=" + item.store + "&id=" + item.id,
          { signal: ctrl.signal },
        );
        if (r.ok) data = (await r.json()) as Item;
      }
    } catch {}
    if (ctrl.signal.aborted || !form.isConnected) return;
    const cover =
      (item.store === "GOG" && item.cover) || data.cover || item.cover;
    const values = [
      data.year || item.year,
      data.genre || item.genre,
      cover,
      data.description,
      data.shots?.join("\n"),
    ];
    keys.forEach((k, i) => {
      if (values[i] && get(k).value === before[i]) get(k).value = values[i]!;
    });
    enable(false);
    rename((data.name || item.name).slice(0, 120));
    list([]);
    wait(false);
    display(get("cover").value);
    say(
      item.store +
        " · " +
        (data.description && cover
          ? "Поля заполнены. Проверь их перед сохранением."
          : "Доступна только часть данных. Остальное можно добавить вручную."),
    );
  }
  return (
    <>
      <label>
        Название
        <input
          name="name"
          ref={input}
          value={name}
          onChange={(e) => {
            clear();
            rename(e.target.value);
          }}
          autoComplete="off"
          maxLength={120}
          required
          placeholder="Например, Portal 2"
        />
      </label>
      <div className="lookup">
        <label>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              clear();
              enable(e.target.checked);
            }}
          />{" "}
          Поиск в Steam и GOG
        </label>
        <button
          type="button"
          className="btn"
          disabled={name.trim().length < 2 || loading}
          onClick={() => {
            clear();
            enable(true);
            refresh((r) => r + 1);
          }}
        >
          <Search />
          Найти
        </button>
      </div>
      {hint && (
        <p role="status" className="lookupHint">
          {hint}
        </p>
      )}
      {preview && (
        <img
          className="imported"
          src={preview}
          alt="Загруженная обложка"
          onError={() => display("")}
        />
      )}
      {!!items.length && (
        <div className="matches">
          {items.map((item) => (
            <button
              type="button"
              key={item.store + item.id}
              disabled={loading}
              onClick={() => choose(item)}
            >
              <img
                src={item.cover || "/logo.webp"}
                alt=""
                onError={(e) => (e.currentTarget.src = "/logo.webp")}
              />
              <span>
                {item.name}
                <small>
                  {item.store}
                  {item.saved ? " · из архива" : ""}
                  {item.year ? " · " + item.year : ""}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
