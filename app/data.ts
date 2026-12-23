export const states = ["Играю", "В планах", "Пройдено", "На паузе", "Дропнул"];
export type Game = {
  description?: string;
  shots?: string[];
  sessions?: { date: string; minutes: number;video?:string }[];
  name: string;
  id: string;
  cover: string;
  status: number;
  genre: string;
  note: string;
  hours: string;
  video: string;
  year?: string;
  score?: string;
  chat?:boolean; hideChannel?:boolean;
  mode?: string;
  streamYear?: string;
};
export const initial = {
  bio: "Привет, я TOB_BEE! Здесь собираю свои прохождения и вместе с вами выбираю игры для следующих стримов.",
  live: false,
  channel: "",
  telegram: "",
  youtube: "",
  announcement: "",
  games: [
    "ARC Raiders",
    "Cyberpunk 2077",
    "Elden Ring",
    "Red Dead Redemption 2",
    "Hollow Knight",
    "Stardew Valley",
  ].map((name, i): Game => ({
    name,
    description: [
      "Вылазки на поверхность Земли, где за добычей охотятся и другие рейдеры, и машины ARC. Главное — успеть вернуться с находками в Сперанцу.",
      "В Найт-Сити наёмник Ви ищет способ выжить после неудачного ограбления. В голове поселился цифровой призрак Джонни Сильверхенда.",
      "Путешествие по Междуземью в поисках осколков Кольца Элден. Путь к Древу Эрд проходит через древние крепости, подземелья и битвы с полубогами.",
      "Артур Морган и банда Ван дер Линде скрываются после сорванного ограбления. На дворе 1899 год, и Дикий Запад меняется.",
      "Маленький рыцарь спускается в руины Халлоунеста. Каждая новая способность открывает путь в прежде недоступные уголки подземного королевства.",
      "Старая дедушкина ферма даёт шанс начать жизнь заново. Можно растить урожай, рыбачить, исследовать шахты и знакомиться с жителями долины.",
    ][i],
    shots: [1, 2, 3].map((n) => "/art/" + i + "-" + n + ".jpg"),
    id: String(i),
    cover: "/g" + i + ".webp",
    status: [0, 1, 2, 3, 2, 1][i],
    genre: [
      "Экстракшн-шутер",
      "Action RPG",
      "Soulslike",
      "Приключение",
      "Метроидвания",
      "Симулятор",
    ][i],
    year: ["2025", "2020", "2022", "2018", "2017", "2016"][i],
    mode: i === 0 ? "Кооп" : "Соло",
    note: "",
    hours: "",
    video: "",
  })),
  poll: {
    id: "demo",
    question: "Во что сыграем на следующем стриме?",
    options: ["Cyberpunk 2077", "Elden Ring", "Red Dead Redemption 2"],
    open: true,
  },
};
export type Hub = typeof initial;
