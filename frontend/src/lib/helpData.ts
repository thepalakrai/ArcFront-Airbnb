export interface HelpSection {
  heading: string;
  body?: string[];
  steps?: { platform: string; items: string[] }[];
  note?: string;
}

export interface HelpArticle {
  id: string;
  title: string;
  category: string;
  breadcrumb: string[];
  summary: string;
  sections: HelpSection[];
  related: string[];
}

const desktopCurrencySteps = [
  { platform: "Desktop", items: ["Click Menu", "Click Languages & currency", "Click Currency, and choose your currency"] },
  { platform: "iOS app", items: ["Tap Profile, then Account settings", "Tap Languages & currency", "Tap Currency and choose your currency"] },
  { platform: "Android app", items: ["Tap Profile, then Account settings", "Tap Languages & currency", "Tap Currency and choose your currency"] },
  { platform: "Mobile browser", items: ["Tap the menu icon, then Languages & currency", "Tap Currency and choose your currency"] },
];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "2651",
    title: "Changing the language on Airbnb",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Your account", "Managing your account", "Editing your account details"],
    summary: "Mother tongue or another one? You can change your preferences at any time to browse Stayly in the language of your choice.",
    sections: [
      {
        heading: "Update your preferred language",
        steps: [
          { platform: "Desktop", items: ["Click Menu, click Account settings, then click Languages & translation", "Under Preferred language, click Edit", "Select your preferred language and click Save"] },
          { platform: "iOS app", items: ["Tap Profile, then Account settings", "Tap Languages & translation", "Under Preferred language, tap Edit", "Select your preferred language and tap Save"] },
          { platform: "Android app", items: ["Tap Profile, then Account settings", "Tap Languages & translation", "Under Preferred language, tap Edit", "Select your preferred language and tap Save"] },
          { platform: "Mobile browser", items: ["Tap the menu icon, then Account settings", "Tap Languages & translation", "Under Preferred language, tap Edit", "Select your preferred language and tap Save"] },
        ],
      },
      {
        heading: "Temporarily change the language",
        body: [
          "If you'd like to temporarily browse Stayly in a different language, you can click or tap the language icon and Select a language. We'll revert back to your preferred language when you visit next time.",
        ],
        note: "Tip: Be sure to note which languages you speak on your profile.",
      },
    ],
    related: ["280", "3371", "95"],
  },
  {
    id: "3371",
    title: "Set or change your default payment currency",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment methods"],
    summary: "You can change your display currency at any time, and select your payment currency when booking a new reservation.",
    sections: [
      {
        heading: "Change your default currency",
        body: ["Just know that we only show the currencies in which we can process payments."],
        steps: desktopCurrencySteps,
      },
      {
        heading: "Change the currency when paying for a reservation",
        body: [
          "You can also change your currency when booking a reservation. Under Price details, click or tap the currency next to your total to change your selection.",
          "If there are restrictions on the currency at the time of payment, you may need to update your currency. Learn more about supported currencies.",
        ],
      },
      {
        heading: "When you can't change your currency",
        body: ["Once you've made a payment on a reservation, the currency can't be changed for that whole reservation. This includes any upcoming installment payments."],
      },
    ],
    related: ["3796", "95", "214"],
  },
  {
    id: "3796",
    title: "Set your default payment currency",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment methods"],
    summary: "Stayly supports a number of different currencies to give you more flexibility when you stay with us.",
    sections: [
      {
        heading: "Set your default currency",
        body: ["The prices on Stayly will show in your default currency, which you can change at any time. Note: We only show the currencies in which we can process payments."],
        steps: desktopCurrencySteps,
      },
    ],
    related: ["3371", "95"],
  },
  {
    id: "95",
    title: "Supported currencies and currency fees",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment methods"],
    summary: "Stayly offers a number of payment options in various currencies, allowing you to select your default currency and change it at any time.",
    sections: [
      { heading: "Prices will show in the currency you've selected", body: ["Stayly displays prices in the currency you selected. If you change the currency at any point while booking, the price will automatically update in the new currency."] },
      { heading: "Selected currency may not be supported by your payment method", body: ["Some currencies may not be available for all payment methods. If your payment method doesn't support the currency you've chosen, you can select a different currency at checkout."] },
      { heading: "Service fee may change when paying in a currency that's different than the listing currency", body: ["The service fee may vary slightly based on the currency you choose to pay in."] },
      { heading: "Third-party fees may apply", body: ["Your bank or card issuer may charge foreign transaction fees. Check with your provider for details."] },
      { heading: "Cross-border fees may apply", body: ["Additional fees may apply when the listing currency and your payment currency are different."] },
    ],
    related: ["3371", "3796"],
  },
  {
    id: "280",
    title: "Quick access to all your essential account settings",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Your account", "Managing your account", "Editing your account details"],
    summary: "Once you're logged in to Stayly, your Account settings is a convenient place to access any personal settings and preferences.",
    sections: [
      {
        heading: "What you can manage in Account settings",
        body: [
          "Personal information: View or edit your personal details, including your legal name, preferred name, phone number, email address, physical address, emergency contact and identity verification status.",
          "Login and security: Update your password and secure your account with two-factor authentication, view device history and approve shared access to your account.",
          "Privacy and sharing: Turn read receipts on or off, allow search engines to include your listing in results, update review settings, request your personal data and choose what information is shared with third parties.",
          "Notifications: Choose notification preferences for your account, including offers and updates, and how you want to be contacted.",
          "Payments and payouts: Add payment methods, review your payments, view credits and coupons, add or change a payout method and view your earnings dashboard.",
          "Translation: Select whether you want reviews, descriptions and messages automatically translated into the language you've set to view Stayly in.",
          "Taxes: Manage taxpayer information and your tax documents.",
          "Professional hosting tools: Manage several properties in one place.",
          "Accessibility: Choose whether you prefer infinite scroll, and add zoom and pan controls to maps.",
        ],
      },
    ],
    related: ["2651", "211"],
  },
  {
    id: "211",
    title: "Cancel your home reservation as a guest",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Reservations", "Cancellations"],
    summary: "You can cancel or make changes to your home reservation in your trips.",
    sections: [
      { heading: "Cancel your reservation", steps: [
        { platform: "Desktop", items: ["Click Trips", "Find your upcoming trip and click it", "Click Cancel reservation, then follow the instructions"] },
        { platform: "iOS app", items: ["Tap Trips", "Select your trip", "Tap Cancel reservation and follow the instructions"] },
        { platform: "Android app", items: ["Tap Trips", "Select your trip", "Tap Cancel reservation and follow the instructions"] },
        { platform: "Mobile browser", items: ["Tap the menu icon, then Trips", "Select your trip", "Tap Cancel reservation"] },
      ] },
      { heading: "Refunds", body: ["Your refund is based on the host's cancellation policy, which you can find on your confirmation and in your trip details."] },
    ],
    related: ["213", "216"],
  },
  {
    id: "212",
    title: "Change the date or time of your service or experience reservation",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Reservations", "Changes"],
    summary: "When you book a service or experience, you can update the date or time depending on your host's availability and their cancellation policy.",
    sections: [
      { heading: "Request a change", body: ["Open your trip, select the reservation and choose Change reservation. Pick a new date or time and send your request to the host."] },
      { heading: "If the host isn't available", body: ["If the host can't accommodate your request, you can cancel and get a refund according to the cancellation policy."] },
    ],
    related: ["211", "213"],
  },
  {
    id: "213",
    title: "If your host cancels your home reservation",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Reservations", "Cancellations"],
    summary: "If your reservation is cancelled by your host, you'll get a full refund or we'll help you rebook a similar place to stay.",
    sections: [
      { heading: "What happens next", body: ["We'll let you know as soon as your host cancels. You'll get a full refund, or we'll help you find a similar place at a comparable price, depending on availability."] },
      { heading: "Rebooking another stay", body: ["Our support team can help you find alternative stays and may cover the difference in price for a comparable listing."] },
    ],
    related: ["211", "95"],
  },
  {
    id: "214",
    title: "Payment methods accepted",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment methods"],
    summary: "We support different payment methods depending on the country your payment account is located in.",
    sections: [
      { heading: "Common payment methods", body: ["Most guests can pay with a credit or debit card, PayPal, Apple Pay, Google Pay, or a gift card. Available methods are shown at checkout."] },
      { heading: "Payment methods by region", body: ["Some payment options are only available in certain countries. If a method isn't shown at checkout, it isn't available for your reservation."] },
    ],
    related: ["215", "95"],
  },
  {
    id: "215",
    title: "Add or remove a payment method",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment methods"],
    summary: "Find out how to manage your payment methods.",
    sections: [
      { heading: "Add a payment method", steps: [
        { platform: "Desktop", items: ["Click Account settings", "Click Payments and payouts", "Click Add payment method and enter your details"] },
        { platform: "iOS app", items: ["Tap Profile, then Account settings", "Tap Payments and payouts", "Tap Add payment method"] },
        { platform: "Android app", items: ["Tap Profile, then Account settings", "Tap Payments and payouts", "Tap Add payment method"] },
      ] },
      { heading: "Remove a payment method", body: ["Open Payments and payouts, select the payment method and click Remove. You can't remove a method attached to an upcoming reservation."] },
    ],
    related: ["214", "216"],
  },
  {
    id: "216",
    title: "When you'll pay for your reservation",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Payments", "Payment timing"],
    summary: "Timing differs by the type of booking you're making, how you're paying and the location of the stay.",
    sections: [
      { heading: "Home reservations", body: ["Most guests pay at the time of booking. For longer stays, you may pay in installments."] },
      { heading: "Services and experiences", body: ["Payment timing depends on the host's listing and the cancellation policy shown before you book."] },
    ],
    related: ["214", "211"],
  },
  {
    id: "217",
    title: "How we build a foundation of trust",
    category: "Community policy",
    breadcrumb: ["Home", "All topics", "Community policies"],
    summary: "Our community policies explain what's expected of everyone in the Stayly community.",
    sections: [
      { heading: "Our commitment", body: ["We build a foundation of trust through verified profiles, reviews, and clear expectations for hosts and guests."] },
      { heading: "Anti-discrimination", body: ["Everyone is welcome. We don't tolerate discrimination based on race, ethnicity, national origin, religion, sexual orientation, gender identity or disability."] },
    ],
    related: ["218"],
  },
  {
    id: "218",
    title: "Safety tips and guidelines",
    category: "Travel tips & inspiration",
    breadcrumb: ["Home", "All topics", "Safety"],
    summary: "Resources to help travellers stay safe.",
    sections: [
      { heading: "Before you travel", body: ["Read reviews, communicate through Stayly messages, and never send money outside the platform."] },
      { heading: "During your stay", body: ["Keep your valuables secure, follow the host's house rules and contact support if something goes wrong."] },
    ],
    related: ["217", "211"],
  },
  {
    id: "219",
    title: "Contact us",
    category: "Get help",
    breadcrumb: ["Home", "Get help"],
    summary: "We'll start with some questions and get you to the right place.",
    sections: [
      { heading: "Get in touch", body: ["Tell us what you need help with and we'll connect you with the right support option. For urgent safety issues, contact local emergency services first."] },
    ],
    related: ["217", "218"],
  },
];

export const TOP_ARTICLE_IDS = ["211", "212", "213", "214", "215", "216"];

export const ROLES = ["Guest", "Home host", "Experience host", "Service host", "Travel admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_CONTENT: Record<Role, { guides: { title: string; subtitle: string; id: string }[]; top: string[] }> = {
  Guest: {
    guides: [
      { title: "AirCover for guests", subtitle: "Book with confidence", id: "213" },
      { title: "Essential resources for new guests", subtitle: "Everything you need for your first stay", id: "211" },
    ],
    top: TOP_ARTICLE_IDS,
  },
  "Home host": {
    guides: [
      { title: "AirCover for Hosts", subtitle: "Protection and support for hosts", id: "217" },
      { title: "Essential resources for new hosts", subtitle: "Get started hosting your home", id: "280" },
    ],
    top: ["2651", "3371", "214", "215", "217", "218"],
  },
  "Experience host": {
    guides: [
      { title: "Hosting an experience", subtitle: "Share what you love with travellers", id: "212" },
      { title: "Experience quality standards", subtitle: "What makes a great experience", id: "217" },
    ],
    top: ["212", "216", "217", "218"],
  },
  "Service host": {
    guides: [
      { title: "Hosting a service", subtitle: "Offer your expertise to guests", id: "212" },
      { title: "Service quality standards", subtitle: "Set your service up for success", id: "217" },
    ],
    top: ["212", "216", "214", "217"],
  },
  "Travel admin": {
    guides: [
      { title: "Manage work travel", subtitle: "Tools for travel administrators", id: "280" },
      { title: "Travel policy setup", subtitle: "Get your team travelling", id: "217" },
    ],
    top: ["280", "216", "214", "217"],
  },
};

export function getArticle(id: string) {
  return HELP_ARTICLES.find((a) => a.id === id);
}

export function searchArticles(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return HELP_ARTICLES.filter((a) =>
    `${a.title} ${a.summary} ${a.category} ${a.sections.map((s) => s.heading + " " + (s.body ?? []).join(" ")).join(" ")}`
      .toLowerCase()
      .includes(q),
  );
}
