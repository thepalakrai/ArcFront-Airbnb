"use client";

import { useApp } from "@/context/AppContext";

/**
 * Tiny dictionary-based i18n (no library). English is the source of truth and lives inline at the call
 * site as the fallback:   t("nav.login", "Log in")
 * Other languages only need the keys they translate; anything missing falls back to the English string.
 * Supported: Hindi, Spanish, French (the navigation / search / common UI). The language picker lists many
 * more languages; those show English text until a dictionary is added here.
 */
type Dict = Record<string, string>;

const hi: Dict = {
  "nav.login": "लॉग इन", "nav.signup": "साइन अप", "nav.logout": "लॉग आउट", "nav.trips": "यात्राएँ",
  "nav.wishlists": "विशलिस्ट", "nav.messages": "संदेश", "nav.notifications": "सूचनाएँ", "nav.host": "अपना घर होस्ट करें",
  "nav.account": "खाता", "nav.help": "सहायता केंद्र", "nav.admin": "एडमिन", "nav.dashboard": "होस्ट डैशबोर्ड",
  "search.where": "कहाँ", "search.anywhere": "गंतव्य खोजें", "search.checkin": "चेक-इन", "search.checkout": "चेक-आउट",
  "search.who": "कौन", "search.addguests": "मेहमान जोड़ें", "search.search": "खोजें", "search.adults": "वयस्क",
  "search.children": "बच्चे", "search.infants": "शिशु", "search.pets": "पालतू जानवर", "search.flexible": "लचीली तिथियाँ",
  "search.exact": "सटीक तिथियाँ", "search.recent": "हाल की खोजें",
  "common.save": "सहेजें", "common.cancel": "रद्द करें", "common.close": "बंद करें", "common.clear": "सब हटाएँ",
  "common.filters": "फ़िल्टर", "common.night": "रात", "common.total": "कुल", "common.reviews": "समीक्षाएँ",
  "common.guests": "मेहमान", "common.loading": "लोड हो रहा है…", "common.showmap": "नक्शा दिखाएँ", "common.showlist": "सूची दिखाएँ",
  "common.showplaces": "{n} जगहें दिखाएँ",
  "auth.email": "ईमेल", "auth.password": "पासवर्ड", "auth.welcome": "Stayly में आपका स्वागत है",
};

const es: Dict = {
  "nav.login": "Iniciar sesión", "nav.signup": "Regístrate", "nav.logout": "Cerrar sesión", "nav.trips": "Viajes",
  "nav.wishlists": "Favoritos", "nav.messages": "Mensajes", "nav.notifications": "Notificaciones", "nav.host": "Anuncia tu casa",
  "nav.account": "Cuenta", "nav.help": "Centro de ayuda", "nav.admin": "Administración", "nav.dashboard": "Panel de anfitrión",
  "search.where": "Dónde", "search.anywhere": "Buscar destinos", "search.checkin": "Llegada", "search.checkout": "Salida",
  "search.who": "Quién", "search.addguests": "Añade huéspedes", "search.search": "Buscar", "search.adults": "Adultos",
  "search.children": "Niños", "search.infants": "Bebés", "search.pets": "Mascotas", "search.flexible": "Fechas flexibles",
  "search.exact": "Fechas exactas", "search.recent": "Búsquedas recientes",
  "common.save": "Guardar", "common.cancel": "Cancelar", "common.close": "Cerrar", "common.clear": "Borrar todo",
  "common.filters": "Filtros", "common.night": "noche", "common.total": "total", "common.reviews": "reseñas",
  "common.guests": "huéspedes", "common.loading": "Cargando…", "common.showmap": "Mostrar mapa", "common.showlist": "Mostrar lista",
  "common.showplaces": "Mostrar {n} alojamientos",
  "auth.email": "Correo electrónico", "auth.password": "Contraseña", "auth.welcome": "Te damos la bienvenida a Stayly",
};

const fr: Dict = {
  "nav.login": "Connexion", "nav.signup": "Inscription", "nav.logout": "Déconnexion", "nav.trips": "Voyages",
  "nav.wishlists": "Favoris", "nav.messages": "Messages", "nav.notifications": "Notifications", "nav.host": "Mettre mon logement en ligne",
  "nav.account": "Compte", "nav.help": "Centre d'aide", "nav.admin": "Administration", "nav.dashboard": "Tableau de bord hôte",
  "search.where": "Destination", "search.anywhere": "Rechercher une destination", "search.checkin": "Arrivée", "search.checkout": "Départ",
  "search.who": "Voyageurs", "search.addguests": "Ajouter des voyageurs", "search.search": "Rechercher", "search.adults": "Adultes",
  "search.children": "Enfants", "search.infants": "Bébés", "search.pets": "Animaux", "search.flexible": "Dates flexibles",
  "search.exact": "Dates précises", "search.recent": "Recherches récentes",
  "common.save": "Enregistrer", "common.cancel": "Annuler", "common.close": "Fermer", "common.clear": "Tout effacer",
  "common.filters": "Filtres", "common.night": "nuit", "common.total": "total", "common.reviews": "commentaires",
  "common.guests": "voyageurs", "common.loading": "Chargement…", "common.showmap": "Afficher la carte", "common.showlist": "Afficher la liste",
  "common.showplaces": "Afficher {n} logements",
  "auth.email": "E-mail", "auth.password": "Mot de passe", "auth.welcome": "Bienvenue sur Stayly",
};

const DICTS: Record<string, Dict> = { hi, es, fr };

export function translate(langCode: string, key: string, fallback: string, vars?: Record<string, string | number>): string {
  const base = langCode.split("-")[0].toLowerCase();
  let s = DICTS[base]?.[key] ?? fallback;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
  return s;
}

/** const t = useT();   t("nav.login", "Log in")   t("common.showplaces", "Show {n} places", { n: 12 }) */
export function useT() {
  const { language } = useApp();
  return (key: string, fallback: string, vars?: Record<string, string | number>) =>
    translate(language.code, key, fallback, vars);
}

/** Languages that have a real dictionary (shown with a tick in the picker). */
export const TRANSLATED_LANGUAGES = ["en", ...Object.keys(DICTS)];
