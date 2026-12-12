export interface Language {
  code: string;
  native: string;
  english: string;
  region: string;
}

export interface Currency {
  code: string;
  symbol: string;
  name: string;
  rate: number;
  locale: string;
}

export const LANGUAGES: Language[] = [
  { code: "en-US", native: "English (US)", english: "English (United States)", region: "United States" },
  { code: "en-GB", native: "English (UK)", english: "English (United Kingdom)", region: "United Kingdom" },
  { code: "en-AU", native: "English (Australia)", english: "English (Australia)", region: "Australia" },
  { code: "en-IN", native: "English (India)", english: "English (India)", region: "India" },
  { code: "zh-CN", native: "中文(简体)", english: "Chinese (Simplified)", region: "China" },
  { code: "zh-TW", native: "中文(繁體)", english: "Chinese (Traditional)", region: "Taiwan" },
  { code: "da-DK", native: "Dansk", english: "Danish", region: "Denmark" },
  { code: "de-DE", native: "Deutsch", english: "German", region: "Germany" },
  { code: "es-ES", native: "Español", english: "Spanish", region: "Spain" },
  { code: "fr-FR", native: "Français", english: "French", region: "France" },
  { code: "it-IT", native: "Italiano", english: "Italian", region: "Italy" },
  { code: "ja-JP", native: "日本語", english: "Japanese", region: "Japan" },
  { code: "ko-KR", native: "한국어", english: "Korean", region: "South Korea" },
  { code: "nl-NL", native: "Nederlands", english: "Dutch", region: "Netherlands" },
  { code: "nb-NO", native: "Norsk", english: "Norwegian", region: "Norway" },
  { code: "pl-PL", native: "Polski", english: "Polish", region: "Poland" },
  { code: "pt-BR", native: "Português (Brasil)", english: "Portuguese (Brazil)", region: "Brazil" },
  { code: "pt-PT", native: "Português (Portugal)", english: "Portuguese (Portugal)", region: "Portugal" },
  { code: "ru-RU", native: "Русский", english: "Russian", region: "Russia" },
  { code: "sv-SE", native: "Svenska", english: "Swedish", region: "Sweden" },
  { code: "vi-VN", native: "Tiếng Việt", english: "Vietnamese", region: "Vietnam" },
  { code: "tr-TR", native: "Türkçe", english: "Turkish", region: "Turkey" },
  { code: "ar-SA", native: "العربية", english: "Arabic", region: "Saudi Arabia" },
  { code: "hi-IN", native: "हिन्दी", english: "Hindi", region: "India" },
  { code: "id-ID", native: "Bahasa Indonesia", english: "Indonesian", region: "Indonesia" },
  { code: "th-TH", native: "ไทย", english: "Thai", region: "Thailand" },
  { code: "he-IL", native: "עברית", english: "Hebrew", region: "Israel" },
  { code: "uk-UA", native: "Українська", english: "Ukrainian", region: "Ukraine" },
  { code: "cs-CZ", native: "Čeština", english: "Czech", region: "Czechia" },
  { code: "el-GR", native: "Ελληνικά", english: "Greek", region: "Greece" },
  { code: "hu-HU", native: "Magyar", english: "Hungarian", region: "Hungary" },
  { code: "fi-FI", native: "Suomi", english: "Finnish", region: "Finland" },
  { code: "ga-IE", native: "Gaeilge", english: "Irish", region: "Ireland" },
  { code: "cy-GB", native: "Cymraeg", english: "Welsh", region: "United Kingdom" },
  { code: "ro-RO", native: "Română", english: "Romanian", region: "Romania" },
  { code: "bg-BG", native: "Български", english: "Bulgarian", region: "Bulgaria" },
  { code: "hr-HR", native: "Hrvatski", english: "Croatian", region: "Croatia" },
  { code: "sr-RS", native: "Српски", english: "Serbian", region: "Serbia" },
  { code: "sk-SK", native: "Slovenčina", english: "Slovak", region: "Slovakia" },
  { code: "sl-SI", native: "Slovenščina", english: "Slovenian", region: "Slovenia" },
  { code: "et-EE", native: "Eesti", english: "Estonian", region: "Estonia" },
  { code: "lv-LV", native: "Latviešu", english: "Latvian", region: "Latvia" },
  { code: "lt-LT", native: "Lietuvių", english: "Lithuanian", region: "Lithuania" },
  { code: "mt-MT", native: "Malti", english: "Maltese", region: "Malta" },
  { code: "ca-ES", native: "Català", english: "Catalan", region: "Spain" },
  { code: "gl-ES", native: "Galego", english: "Galician", region: "Spain" },
  { code: "eu-ES", native: "Euskara", english: "Basque", region: "Spain" },
  { code: "is-IS", native: "Íslenska", english: "Icelandic", region: "Iceland" },
  { code: "mk-MK", native: "Македонски", english: "Macedonian", region: "North Macedonia" },
  { code: "sq-AL", native: "Shqip", english: "Albanian", region: "Albania" },
  { code: "ka-GE", native: "ქართული", english: "Georgian", region: "Georgia" },
  { code: "hy-AM", native: "Հայերեն", english: "Armenian", region: "Armenia" },
  { code: "az-AZ", native: "Azərbaycanca", english: "Azerbaijani", region: "Azerbaijan" },
  { code: "ur-PK", native: "اردو", english: "Urdu", region: "Pakistan" },
  { code: "bn-IN", native: "বাংলা", english: "Bengali", region: "India" },
  { code: "ta-IN", native: "தமிழ்", english: "Tamil", region: "India" },
  { code: "te-IN", native: "తెలుగు", english: "Telugu", region: "India" },
  { code: "mr-IN", native: "मराठी", english: "Marathi", region: "India" },
  { code: "gu-IN", native: "ગુજરાતી", english: "Gujarati", region: "India" },
  { code: "pa-IN", native: "ਪੰਜਾਬੀ", english: "Punjabi", region: "India" },
  { code: "ne-NP", native: "नेपाली", english: "Nepali", region: "Nepal" },
  { code: "si-LK", native: "සිංහල", english: "Sinhala", region: "Sri Lanka" },
  { code: "km-KH", native: "ខ្មែរ", english: "Khmer", region: "Cambodia" },
  { code: "lo-LA", native: "ລາວ", english: "Lao", region: "Laos" },
  { code: "my-MM", native: "မြန်မာ", english: "Burmese", region: "Myanmar" },
  { code: "mn-MN", native: "Монгол", english: "Mongolian", region: "Mongolia" },
  { code: "fa-IR", native: "فارسی", english: "Persian", region: "Iran" },
  { code: "sw-KE", native: "Kiswahili", english: "Swahili", region: "Kenya" },
  { code: "af-ZA", native: "Afrikaans", english: "Afrikaans", region: "South Africa" },
  { code: "am-ET", native: "አማርኛ", english: "Amharic", region: "Ethiopia" },
  { code: "fil-PH", native: "Filipino", english: "Filipino", region: "Philippines" },
  { code: "ms-MY", native: "Bahasa Melayu", english: "Malay", region: "Malaysia" },
  { code: "zu-ZA", native: "isiZulu", english: "Zulu", region: "South Africa" },
];

export const CURRENCIES: Currency[] = [
  { code: "INR", symbol: "₹", name: "Indian Rupee", rate: 1, locale: "en-IN" },
  { code: "USD", symbol: "$", name: "US Dollar", rate: 0.012, locale: "en-US" },
  { code: "EUR", symbol: "€", name: "Euro", rate: 0.011, locale: "de-DE" },
  { code: "GBP", symbol: "£", name: "British Pound", rate: 0.0093, locale: "en-GB" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham", rate: 0.044, locale: "ar-AE" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", rate: 0.018, locale: "en-AU" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real", rate: 0.065, locale: "pt-BR" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar", rate: 0.0165, locale: "en-CA" },
  { code: "CHF", symbol: "CHF", name: "Swiss Franc", rate: 0.0105, locale: "de-CH" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan", rate: 0.086, locale: "zh-CN" },
  { code: "DKK", symbol: "kr", name: "Danish Krone", rate: 0.082, locale: "da-DK" },
  { code: "HKD", symbol: "HK$", name: "Hong Kong Dollar", rate: 0.093, locale: "zh-HK" },
  { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah", rate: 190, locale: "id-ID" },
  { code: "ILS", symbol: "₪", name: "Israeli Shekel", rate: 0.045, locale: "he-IL" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", rate: 1.78, locale: "ja-JP" },
  { code: "KRW", symbol: "₩", name: "South Korean Won", rate: 16.2, locale: "ko-KR" },
  { code: "MXN", symbol: "MX$", name: "Mexican Peso", rate: 0.22, locale: "es-MX" },
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit", rate: 0.053, locale: "ms-MY" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", rate: 17.5, locale: "en-NG" },
  { code: "NOK", symbol: "kr", name: "Norwegian Krone", rate: 0.13, locale: "nb-NO" },
  { code: "NZD", symbol: "NZ$", name: "New Zealand Dollar", rate: 0.0195, locale: "en-NZ" },
  { code: "PHP", symbol: "₱", name: "Philippine Peso", rate: 0.69, locale: "fil-PH" },
  { code: "PKR", symbol: "₨", name: "Pakistani Rupee", rate: 3.4, locale: "ur-PK" },
  { code: "PLN", symbol: "zł", name: "Polish Zloty", rate: 0.047, locale: "pl-PL" },
  { code: "SAR", symbol: "﷼", name: "Saudi Riyal", rate: 0.045, locale: "ar-SA" },
  { code: "SEK", symbol: "kr", name: "Swedish Krona", rate: 0.125, locale: "sv-SE" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar", rate: 0.016, locale: "en-SG" },
  { code: "THB", symbol: "฿", name: "Thai Baht", rate: 0.42, locale: "th-TH" },
  { code: "TRY", symbol: "₺", name: "Turkish Lira", rate: 0.38, locale: "tr-TR" },
  { code: "TWD", symbol: "NT$", name: "New Taiwan Dollar", rate: 0.37, locale: "zh-TW" },
  { code: "UAH", symbol: "₴", name: "Ukrainian Hryvnia", rate: 0.48, locale: "uk-UA" },
  { code: "VND", symbol: "₫", name: "Vietnamese Dong", rate: 300, locale: "vi-VN" },
  { code: "ZAR", symbol: "R", name: "South African Rand", rate: 0.21, locale: "en-ZA" },
];

export const DEFAULT_LANGUAGE = LANGUAGES[3];
export const DEFAULT_CURRENCY = CURRENCIES[0];

const LANGUAGE_KEY = "stayly_language";
const CURRENCY_KEY = "stayly_currency";

export function readLanguage(): Language {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  const code = window.localStorage.getItem(LANGUAGE_KEY);
  return LANGUAGES.find((l) => l.code === code) ?? DEFAULT_LANGUAGE;
}

export function readCurrency(): Currency {
  if (typeof window === "undefined") return DEFAULT_CURRENCY;
  const code = window.localStorage.getItem(CURRENCY_KEY);
  return CURRENCIES.find((c) => c.code === code) ?? DEFAULT_CURRENCY;
}

export function storeLanguage(code: string) {
  if (typeof window !== "undefined") window.localStorage.setItem(LANGUAGE_KEY, code);
}

export function storeCurrency(code: string) {
  if (typeof window !== "undefined") window.localStorage.setItem(CURRENCY_KEY, code);
}
