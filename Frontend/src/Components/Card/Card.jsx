import styles from "./Card.module.css";

const SPYMASTER_COLORS = {
  blue: {
    background: "linear-gradient(160deg, #072f51 0%, #1180f0 100%)",
    borderColor: "#08498f",
    boxShadow:
      "0 3px 10px rgba(47,128,216,0.35), inset 0 1px 0 rgba(255,255,255,0.45)",
  },
  green: {
    background: "linear-gradient(160deg, #075707 0%, #35a865 100%)",
    borderColor: "#23a85a",
    boxShadow:
      "0 3px 10px rgba(35,168,90,0.35), inset 0 1px 0 rgba(255,255,255,0.45)",
  },
  assassin: {
    background: "linear-gradient(160deg, #38220c 0%, #161310 100%)",
    borderColor: "#1c1713",
    boxShadow:
      "0 3px 10px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  neutral: {
    background: "linear-gradient(160deg, #f8f8f8 0%, #ece9e5 100%)",
    borderColor: "#9f8d75",
    boxShadow:
      "0 3px 8px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.45)",
  },
  white: {
    background: "linear-gradient(160deg, #f8f8f8 0%, #ece9e5 100%)",
    borderColor: "#9f8d75",
    boxShadow:
      "0 3px 8px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.45)",
  },
};

const REVEALED_COLORS = {
  blue: {
    background: "linear-gradient(160deg, #0d263e 0%, #3a7fd4 100%)",
    borderColor: "#1d4ed8",
    boxShadow:
      "0 3px 12px rgba(29,78,216,0.4), inset 0 1px 0 rgba(255,255,255,0.35)",
  },
  green: {
    background: "linear-gradient(160deg, #5dda85 0%, #28a055 100%)",
    borderColor: "#15803d",
    boxShadow:
      "0 3px 12px rgba(21,128,61,0.4), inset 0 1px 0 rgba(255,255,255,0.35)",
  },
  assassin: {
    background: "linear-gradient(160deg, #3a3a3a 0%, #111 100%)",
    borderColor: "#000",
    boxShadow:
      "0 3px 12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)",
  },
  neutral: {
    background: "linear-gradient(160deg, #e8e0d0 0%, #c8bfb0 100%)",
    borderColor: "#a09890",
    boxShadow:
      "0 2px 8px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.5)",
  },
  white: {
    background: "linear-gradient(160deg, #e8e0d0 0%, #c8bfb0 100%)",
    borderColor: "#a09890",
    boxShadow:
      "0 2px 8px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.5)",
  },
};

const WHITE_CARD_TYPES = ["neutral", "white"];

const CARD_WORD_TRANSLATIONS = {
  LAPTOP: { en: "LAPTOP", ar: "حاسوب", tr: "DİZÜSTÜ" },
  QUEEN: { en: "QUEEN", ar: "ملكة", tr: "KRALİÇE" },
  GARDEN: { en: "GARDEN", ar: "حديقة", tr: "BAHÇE" },
  CASTLE: { en: "CASTLE", ar: "قلعة", tr: "KALE" },
  DESERT: { en: "DESERT", ar: "صحراء", tr: "ÇÖL" },
  FOREST: { en: "FOREST", ar: "غابة", tr: "ORMAN" },
  PLANET: { en: "PLANET", ar: "كوكب", tr: "GEZEGEN" },
  TIGER: { en: "TIGER", ar: "نمر", tr: "KAPLAN" },
  SCHOOL: { en: "SCHOOL", ar: "مدرسة", tr: "OKUL" },
  BRIDGE: { en: "BRIDGE", ar: "جسر", tr: "KÖPRÜ" },
  PENCIL: { en: "PENCIL", ar: "قلم", tr: "KALEM" },
  APPLE: { en: "APPLE", ar: "تفاحة", tr: "ELMA" },
  MARKET: { en: "MARKET", ar: "سوق", tr: "PAZAR" },
  BOTTLE: { en: "BOTTLE", ar: "زجاجة", tr: "ŞİŞE" },
  CAMERA: { en: "CAMERA", ar: "كاميرا", tr: "KAMERA" },
  DOCTOR: { en: "DOCTOR", ar: "طبيب", tr: "DOKTOR" },
  RIVER: { en: "RIVER", ar: "نهر", tr: "NEHİR" },
  PHONE: { en: "PHONE", ar: "هاتف", tr: "TELEFON" },
  CLOUD: { en: "CLOUD", ar: "سحابة", tr: "BULUT" },
  TRAIN: { en: "TRAIN", ar: "قطار", tr: "TREN" },
  PIZZA: { en: "PIZZA", ar: "بيتزا", tr: "PİZZA" },
  MOON: { en: "MOON", ar: "قمر", tr: "AY" },
  ROCKET: { en: "ROCKET", ar: "صاروخ", tr: "ROKET" },
  OCEAN: { en: "OCEAN", ar: "محيط", tr: "OKYANUS" },
  ENGINE: { en: "ENGINE", ar: "محرك", tr: "MOTOR" },
};

const CARD_WORD_ALIASES = {
  LAPTOP: ["حاسوب", "كمبيوتر", "BİLGİSAYAR", "BILGISAYAR", "DİZÜSTÜ", "DIZUSTU"],
  CLOUD: ["غيم", "سحابة"],
  OCEAN: ["محيط", "بحر"],
  PHONE: ["هاتف", "تلفون", "TELEFON"],
  BOTTLE: ["زجاجة", "قارورة", "ŞİŞE", "SISE"],
  QUEEN: ["ملكة", "KRALİÇE", "KRALICE"],
  GARDEN: ["حديقة", "BAHÇE", "BAHCE"],
  BRIDGE: ["جسر", "KÖPRÜ", "KOPRU"],
  PENCIL: ["قلم", "KALEM"],
  RIVER: ["نهر", "NEHİR", "NEHIR"],
  PIZZA: ["بيتزا", "PİZZA", "PIZZA"],
  PLANET: ["كوكب", "GEZEGEN"],
  TIGER: ["نمر", "KAPLAN"],
  SCHOOL: ["مدرسة", "OKUL"],
  CAMERA: ["كاميرا", "KAMERA"],
  ROCKET: ["صاروخ", "ROKET"],
  ENGINE: ["محرك", "MOTOR"],
  FOREST: ["غابة", "ORMAN"],
  CASTLE: ["قلعة", "KALE"],
  DESERT: ["صحراء", "ÇÖL", "COL"],
  DOCTOR: ["طبيب", "DOKTOR"],
  MARKET: ["سوق", "PAZAR"],
  TRAIN: ["قطار", "TREN"],
  APPLE: ["تفاحة", "ELMA"],
  MOON: ["قمر", "AY"],
};

const normalizeWordKey = (word = "") =>
  String(word)
    .trim()
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .toLocaleUpperCase("tr-TR")
    .replace(/İ/g, "I")
    .replace(/Ç/g, "C")
    .replace(/Ş/g, "S")
    .replace(/Ğ/g, "G")
    .replace(/Ü/g, "U")
    .replace(/Ö/g, "O")
    .replace(/\s+/g, " ");

const WORD_FIELD_BY_LANGUAGE = {
  en: ["wordEn", "englishWord", "english", "en"],
  ar: ["wordAr", "arabicWord", "arabic", "ar"],
  tr: ["wordTr", "turkishWord", "turkish", "tr"],
};

const findTranslationGroup = (word) => {
  const normalizedWord = normalizeWordKey(word);

  for (const [key, group] of Object.entries(CARD_WORD_TRANSLATIONS)) {
    const searchableWords = [
      ...Object.values(group),
      ...(CARD_WORD_ALIASES[key] || []),
    ];

    if (
      searchableWords.some(
        (translatedWord) => normalizeWordKey(translatedWord) === normalizedWord,
      )
    ) {
      return group;
    }
  }

  return null;
};

const getCardWord = (card, language = "en") => {
  const cleanLanguage = language?.split("-")?.[0] || "en";

  if (card.words && card.words[cleanLanguage]) {
    return card.words[cleanLanguage];
  }

  const possibleFields = WORD_FIELD_BY_LANGUAGE[cleanLanguage] || [];
  const translatedWord = possibleFields
    .map((field) => card[field])
    .find(Boolean);

  if (translatedWord) return translatedWord;

  const translationGroup = findTranslationGroup(card.word);

  return translationGroup?.[cleanLanguage] || card.word;
};

export default function Card({
  card,
  onClick,
  gameOver,
  rolesChosen,
  canReveal,
  isSpymaster = false,
  language = "en",
}) {
  const { type, revealed } = card;
  const word = getCardWord(card, language);
  const isWhiteCard = WHITE_CARD_TYPES.includes(type);

  const shouldShowTypeColor = revealed || isSpymaster;
  const hiddenCardClass = !shouldShowTypeColor ? styles.hiddenCard : "";
  const typeClass = shouldShowTypeColor
    ? isWhiteCard
      ? styles.neutral
      : styles[type]
    : "";

  const wordColorClass = !shouldShowTypeColor
    ? styles.hiddenWord
    : isWhiteCard
      ? styles.darkWord
      : styles.lightWord;

  const cleanLanguage = language?.split("-")?.[0] || "en";
  const languageClass =
    cleanLanguage === "ar"
      ? styles.arabicWord
      : cleanLanguage === "tr"
        ? styles.turkishWord
        : styles.englishWord;

  let inlineStyle = {};

  if (revealed) {
    inlineStyle = REVEALED_COLORS[type] ?? {};
  } else if (isSpymaster) {
    inlineStyle = {
      ...(SPYMASTER_COLORS[type] ?? {}),
      opacity: 0.9,
    };
  }

  return (
    <button
      className={`${styles.card} ${hiddenCardClass} ${typeClass} ${revealed ? styles.revealed : ""}`}
      style={inlineStyle}
      onClick={() => onClick(card.id)}
      disabled={gameOver || revealed || !canReveal}
    >
      <span className={`${styles.word} ${wordColorClass} ${languageClass}`}>{word}</span>
    </button>
  );
}
