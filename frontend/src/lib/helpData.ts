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

const DEMO_NOTE =
  "Stayly is a college demo project: no real payments are processed, no money moves and no card details are collected.";

const currencySteps = [
  { platform: "Desktop", items: ["Click the globe icon in the header", "Choose the Currency tab", "Pick your currency"] },
  { platform: "Mobile browser", items: ["Tap the globe icon or open the menu", "Choose Language & currency", "Pick your currency"] },
];

export const HELP_ARTICLES: HelpArticle[] = [
  // ------------------------------------------------------------------ account & preferences
  {
    id: "2651",
    title: "Changing the language on Stayly",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Your account", "Preferences"],
    summary: "You can switch the language of the interface at any time. Some languages are fully translated; others fall back to English.",
    sections: [
      {
        heading: "Update your language",
        steps: [
          { platform: "Desktop", items: ["Click the globe icon in the header", "Choose the Language tab", "Select a language. Languages with a tick are translated"] },
          { platform: "Mobile browser", items: ["Tap the globe icon or open the menu", "Choose Language & currency", "Select a language"] },
        ],
      },
      {
        heading: "Which languages are translated?",
        body: ["The interface is translated into Hindi, Spanish and French. Choosing any other language keeps the text in English but still applies the language setting (for example right-to-left layout for Arabic)."],
        note: "Tip: list the languages you speak on your profile so hosts and guests know how to talk to you.",
      },
    ],
    related: ["280", "3371"],
  },
  {
    id: "3371",
    title: "Set or change your display currency",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Payments", "Currency"],
    summary: "Prices are stored in Indian rupees and converted to the currency you choose for display.",
    sections: [
      { heading: "Change your currency", steps: currencySteps },
      {
        heading: "How conversion works",
        body: [
          "Stayly fetches exchange rates from the server and falls back to built-in approximate rates if they are unavailable. Converted prices are for display only.",
        ],
        note: DEMO_NOTE,
      },
    ],
    related: ["95", "214"],
  },
  {
    id: "95",
    title: "Supported currencies and exchange rates",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Payments", "Currency"],
    summary: "Every listing is priced in INR. Other currencies are an approximate conversion.",
    sections: [
      { heading: "Prices will show in the currency you've selected", body: ["The nightly price, cleaning fee, service fee and total all convert using the same rate, so the breakdown always adds up."] },
      { heading: "Rates are approximate", body: ["Rates come from a public exchange-rate feed when available, otherwise from a static table bundled with the app. Rounding can make totals differ by a unit or two."] },
      { heading: "No real charges", body: ["Because this demo doesn't process payments, no currency conversion fee is ever charged."] },
    ],
    related: ["3371", "214"],
  },
  {
    id: "280",
    title: "Your account settings",
    category: "How-to",
    breadcrumb: ["Home", "All topics", "Your account", "Managing your account"],
    summary: "Account settings is where you edit your profile and secure your account.",
    sections: [
      {
        heading: "What you can manage",
        body: [
          "Profile: your name, photo, bio, phone number and the languages you speak. This is what hosts and guests see.",
          "Login and security: change your password, verify your email address and turn on two-factor authentication.",
          "Notifications: the bell in the header lists booking, message and review updates.",
          "Display: choose your language and the currency used to show prices.",
        ],
      },
    ],
    related: ["two-factor", "2651"],
  },
  {
    id: "two-factor",
    title: "Two-factor authentication (2FA)",
    category: "Account security",
    breadcrumb: ["Home", "All topics", "Your account", "Login and security"],
    summary: "Add a second step to logging in using an authenticator app that generates a 6-digit code.",
    sections: [
      {
        heading: "Turn on two-factor authentication",
        steps: [
          { platform: "Desktop", items: [
            "Open Account settings and go to Login and security",
            "Choose Set up two-factor authentication",
            "Scan the QR code (or enter the secret key) in an authenticator app such as Google Authenticator or Authy",
            "Type the 6-digit code from the app to confirm",
          ] },
        ],
      },
      {
        heading: "Logging in with 2FA",
        body: ["After you enter your email and password, Stayly asks for the current 6-digit code from your authenticator app. Codes change every 30 seconds."],
      },
      {
        heading: "Turning it off",
        body: ["You can disable 2FA from the same page. You'll be asked for a current code so that nobody else can switch it off for you."],
        note: "Keep your authenticator app safe. If you lose access to it you won't be able to log in, so contact support using the form on the Help Centre page.",
      },
    ],
    related: ["280", "reporting"],
  },

  // ------------------------------------------------------------------ bookings & payments
  {
    id: "cancellation-policies",
    title: "Booking and cancellation policies",
    category: "Reservations",
    breadcrumb: ["Home", "All topics", "Reservations", "Cancellations"],
    summary: "Each listing shows a cancellation policy — Flexible, Moderate or Strict — before you book.",
    sections: [
      {
        heading: "The three policies",
        body: [
          "Flexible: the most guest-friendly option, with a full refund if you cancel shortly before check-in.",
          "Moderate: a full refund if you cancel several days ahead, with a partial refund closer to the date.",
          "Strict: the host keeps more of the booking value when you cancel, so choose it only if your plans are firm.",
        ],
      },
      {
        heading: "Where to find it",
        body: ["The policy is shown on the listing page under \"Things to know\", on the checkout page, and again on your booking confirmation in Trips. You can also filter search results by Flexible cancellation."],
      },
      {
        heading: "Cancelling a booking",
        steps: [
          { platform: "Desktop", items: ["Open Trips", "Select the upcoming booking", "Choose Cancel reservation and confirm"] },
          { platform: "Mobile browser", items: ["Open the menu, then Trips", "Select the upcoming booking", "Choose Cancel reservation and confirm"] },
        ],
        note: `${DEMO_NOTE} The policy tells you what a refund would be in a real service, but in this demo the booking is simply marked cancelled and no money is returned.`,
      },
    ],
    related: ["211", "214"],
  },
  {
    id: "211",
    title: "Cancel your home reservation as a guest",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Reservations", "Cancellations"],
    summary: "You can cancel an upcoming reservation from your trips.",
    sections: [
      {
        heading: "Cancel your reservation",
        steps: [
          { platform: "Desktop", items: ["Click Trips", "Find your upcoming trip and open it", "Click Cancel reservation, then confirm"] },
          { platform: "Mobile browser", items: ["Open the menu, then Trips", "Select your trip", "Tap Cancel reservation and confirm"] },
        ],
      },
      { heading: "Refunds", body: ["The refund you would receive depends on the host's cancellation policy. See \"Booking and cancellation policies\" for how the three policies differ. In this demo no payment is taken, so nothing is actually refunded."] },
      { heading: "Changed your mind about dates?", body: ["There is no \"change dates\" flow yet. Cancel the reservation and book new dates, or message the host first to check availability."] },
    ],
    related: ["cancellation-policies", "213"],
  },
  {
    id: "213",
    title: "If your host cancels your reservation",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Reservations", "Cancellations"],
    summary: "Hosts can decline or cancel bookings, and you are notified straight away.",
    sections: [
      { heading: "What happens next", body: ["You'll get a notification and the trip shows as cancelled in Trips. Use Messages or the Contact support form on the Help Centre page if you need help finding another stay."] },
    ],
    related: ["211", "messaging"],
  },
  {
    id: "214",
    title: "How payments work in this demo",
    category: "Payments",
    breadcrumb: ["Home", "All topics", "Payments"],
    summary: "Checkout shows a realistic price breakdown, but Stayly doesn't charge you.",
    sections: [
      {
        heading: "What you'll see at checkout",
        body: ["A price breakdown (nightly rate, cleaning fee, service fee and total) for the dates you chose, in your selected currency. Confirming creates a booking record."],
      },
      {
        heading: "What does not happen",
        body: ["Checkout includes a simulated card step so you can try the full flow with the test card 4242 4242 4242 4242. The details stay in the form: they are never sent or stored, no payment provider is contacted, and no money moves. There are no saved payment methods and no payouts for hosts."],
        note: "Never enter real card numbers anywhere on this site. If you are asked to pay outside Stayly, report it.",
      },
    ],
    related: ["cancellation-policies", "95"],
  },
  {
    id: "212",
    title: "About Experiences and Services",
    category: "Experiences and services",
    breadcrumb: ["Home", "All topics", "Experiences and services"],
    summary: "Experiences and Services are demo previews and cannot be booked yet.",
    sections: [
      { heading: "What are these pages?", body: ["The Experiences and Services pages show what Stayly could offer later. Each card links to stays in that city. There is no booking, hosting or payment flow for them yet."] },
      { heading: "Looking for a stay?", body: ["Stays are the fully working part of Stayly: search, book, message hosts, review and host your own place."] },
    ],
    related: ["messaging", "217"],
  },

  // ------------------------------------------------------------------ reviews & trust
  {
    id: "reviews",
    title: "How reviews work (double-blind)",
    category: "Reviews",
    breadcrumb: ["Home", "All topics", "Reviews"],
    summary: "Guests and hosts review each other within 14 days of check-out, and reviews are revealed together.",
    sections: [
      {
        heading: "The 14-day window",
        body: ["After a stay ends, both the guest and the host have 14 days from check-out to write a review. Open Trips (guests) or your host dashboard to leave one."],
      },
      {
        heading: "Revealed together",
        body: [
          "Reviews are double-blind: neither side can see the other's review while writing theirs. A review becomes public as soon as both people have submitted one, or when the 14-day window closes, whichever comes first.",
          "This keeps reviews honest and prevents anyone from writing a retaliatory or flattering review in response.",
        ],
      },
      {
        heading: "What gets counted",
        body: ["Only published guest reviews count towards a listing's rating, Guest favourite status and a host's Superhost status."],
      },
    ],
    related: ["superhost", "guest-favourite"],
  },
  {
    id: "superhost",
    title: "Becoming a Superhost",
    category: "Hosting",
    breadcrumb: ["Home", "All topics", "Hosting", "Hosting standards"],
    summary: "Superhosts are experienced, highly rated hosts. The badge is evaluated automatically every quarter.",
    sections: [
      {
        heading: "The criteria",
        body: [
          "An overall rating of 4.7 or higher from public guest reviews.",
          "At least 5 completed stays.",
          "A response rate of 90% or more: the share of guest enquiries you replied to.",
        ],
      },
      { heading: "When it's evaluated", body: ["Stayly re-checks every host at the start of each quarter, so you can gain or lose the badge between quarters. Your host dashboard shows each criterion and how close you are."] },
      { heading: "Tips", body: ["Reply to messages promptly (the quick-reply chips in Messages help), keep your calendar up to date and describe your place accurately."] },
    ],
    related: ["guest-favourite", "messaging"],
  },
  {
    id: "guest-favourite",
    title: "Guest favourite listings",
    category: "Hosting",
    breadcrumb: ["Home", "All topics", "Hosting", "Hosting standards"],
    summary: "Guest favourite marks listings that guests consistently rate highly.",
    sections: [
      {
        heading: "How a listing earns the badge",
        body: ["A listing is a Guest favourite when its rating is 4.6 or higher across at least 3 published reviews. The badge updates automatically as new reviews are published."],
      },
    ],
    related: ["reviews", "superhost"],
  },

  // ------------------------------------------------------------------ features
  {
    id: "messaging",
    title: "Messaging hosts and guests",
    category: "Messages",
    breadcrumb: ["Home", "All topics", "Messages"],
    summary: "Ask questions before you book and keep every conversation in one inbox.",
    sections: [
      {
        heading: "Contact a host",
        steps: [
          { platform: "Desktop", items: ["Open any listing", "Click Message host and write your question", "Continue the conversation in Messages"] },
        ],
      },
      {
        heading: "The inbox",
        body: [
          "Messages shows every conversation, with filters for Traveling, Hosting and Unread. New messages appear within a few seconds while the page is open, and the badge in the header counts what you haven't read yet.",
          "Hosts get quick-reply chips for common answers. Press Enter to send and Shift+Enter for a new line. Messages are plain text up to 2,000 characters.",
        ],
        note: "Keep conversations and payments on Stayly. Never send money or share card details in a message.",
      },
    ],
    related: ["superhost", "reporting"],
  },
  {
    id: "wishlists",
    title: "Wishlists and sharing",
    category: "How-to • Guest",
    breadcrumb: ["Home", "All topics", "Wishlists"],
    summary: "Save places you like into named lists and share a list with friends.",
    sections: [
      {
        heading: "Save a place",
        body: ["Tap the heart on any listing. It saves to your default list, or choose Save to a list to pick or create another one."],
      },
      {
        heading: "Share a list",
        steps: [
          { platform: "Desktop", items: ["Open Wishlists and select a list", "Turn on sharing to get a link", "Send the link to anyone. They can view it without an account, but can't edit it"] },
        ],
        note: "You can turn sharing off at any time and the old link stops working.",
      },
    ],
    related: ["messaging", "280"],
  },
  {
    id: "calendar-sync",
    title: "Sync your host calendar with iCal",
    category: "Hosting",
    breadcrumb: ["Home", "All topics", "Hosting", "Calendar"],
    summary: "Keep your Stayly availability in step with other calendars to avoid double bookings.",
    sections: [
      {
        heading: "Export your Stayly calendar",
        steps: [
          { platform: "Desktop", items: ["Open your host dashboard and choose Calendar", "Copy the iCal export link for the listing", "Add it as a subscribed calendar in Google Calendar, Apple Calendar or Outlook"] },
        ],
      },
      {
        heading: "Import another calendar",
        body: ["Paste the .ics link (or file contents) from another platform and Stayly blocks those dates so guests can't book them."],
        note: "External calendars refresh on their own schedule and can take a while to update, so double-check busy dates yourself.",
      },
    ],
    related: ["superhost", "cancellation-policies"],
  },

  // ------------------------------------------------------------------ community & safety
  {
    id: "217",
    title: "How we build a foundation of trust",
    category: "Community policy",
    breadcrumb: ["Home", "All topics", "Community policies"],
    summary: "Our community policies explain what's expected of everyone in the Stayly community.",
    sections: [
      { heading: "Our commitment", body: ["We build trust through verified emails, two-way reviews and clear expectations for hosts and guests."] },
      { heading: "Anti-discrimination", body: ["Everyone is welcome. We don't tolerate discrimination based on race, ethnicity, national origin, religion, sexual orientation, gender identity or disability."] },
      { heading: "Enforcement", body: ["Reports are reviewed by our team. Depending on what we find, a listing can be unlisted or an account suspended."] },
    ],
    related: ["reporting", "218"],
  },
  {
    id: "218",
    title: "Safety tips and guidelines",
    category: "Safety",
    breadcrumb: ["Home", "All topics", "Safety"],
    summary: "Resources to help travellers stay safe.",
    sections: [
      { heading: "Before you travel", body: ["Read reviews, communicate through Stayly messages, and never send money outside the platform."] },
      { heading: "During your stay", body: ["Keep your valuables secure, follow the host's house rules and contact local emergency services first if you are in danger."] },
      { heading: "Something wrong?", body: ["Report the listing or the person, or send a Safety concern through the Contact support form on the Help Centre page."] },
    ],
    related: ["reporting", "217"],
  },
  {
    id: "reporting",
    title: "Reporting a listing, a user or a safety concern",
    category: "Safety",
    breadcrumb: ["Home", "All topics", "Safety", "Reporting"],
    summary: "If something doesn't look right, tell us. Reports go to the Stayly admin team.",
    sections: [
      {
        heading: "How to report",
        body: [
          "Listing: use Report this listing on the listing page.",
          "Person: use the report option on their profile, or the Contact support form below.",
          "Anything else: use the Contact support form at the bottom of the Help Centre and choose a reason such as Safety concern.",
        ],
      },
      {
        heading: "What happens next",
        body: ["An admin reviews each report and can dismiss it, mark it resolved, unlist a listing or suspend an account. You'll get a notification with the outcome, and you can follow the status of your requests on the Help Centre page while logged in."],
        note: "For emergencies, contact local emergency services first. Stayly staff can't respond in real time.",
      },
    ],
    related: ["218", "219"],
  },
  {
    id: "219",
    title: "Contact us",
    category: "Get help",
    breadcrumb: ["Home", "Get help"],
    summary: "Send our team a support request from the Help Centre.",
    sections: [
      { heading: "Get in touch", body: ["Use the Contact support form on the Help Centre page (/help#contact). Choose a reason, describe the problem and we'll review it. You can follow the status of your requests there too."] },
    ],
    related: ["reporting", "218"],
  },
];

export const TOP_ARTICLE_IDS = ["cancellation-policies", "messaging", "reviews", "wishlists", "two-factor", "214"];

export const ROLES = ["Guest", "Home host", "Experience host", "Service host", "Travel admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_CONTENT: Record<Role, { guides: { title: string; subtitle: string; id: string }[]; top: string[] }> = {
  Guest: {
    guides: [
      { title: "Booking and cancellation policies", subtitle: "Know what to expect before you book", id: "cancellation-policies" },
      { title: "Messaging hosts", subtitle: "Ask a question before you book", id: "messaging" },
    ],
    top: TOP_ARTICLE_IDS,
  },
  "Home host": {
    guides: [
      { title: "Becoming a Superhost", subtitle: "The badge criteria, evaluated every quarter", id: "superhost" },
      { title: "Sync your calendar", subtitle: "Avoid double bookings with iCal", id: "calendar-sync" },
    ],
    top: ["superhost", "guest-favourite", "calendar-sync", "reviews", "messaging", "cancellation-policies"],
  },
  "Experience host": {
    guides: [
      { title: "About Experiences", subtitle: "A demo preview, not bookable yet", id: "212" },
      { title: "Community policies", subtitle: "What we expect from every host", id: "217" },
    ],
    top: ["212", "217", "218", "219"],
  },
  "Service host": {
    guides: [
      { title: "About Services", subtitle: "A demo preview, not bookable yet", id: "212" },
      { title: "Community policies", subtitle: "What we expect from every host", id: "217" },
    ],
    top: ["212", "217", "218", "219"],
  },
  "Travel admin": {
    guides: [
      { title: "Your account settings", subtitle: "Profile, security and preferences", id: "280" },
      { title: "How payments work in this demo", subtitle: "No real payments are processed", id: "214" },
    ],
    top: ["280", "two-factor", "214", "219"],
  },
};

export function getArticle(id: string) {
  return HELP_ARTICLES.find((a) => a.id === id);
}

export function searchArticles(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return HELP_ARTICLES.filter((a) =>
    `${a.title} ${a.summary} ${a.category} ${a.sections.map((s) => s.heading + " " + (s.body ?? []).join(" ") + " " + (s.note ?? "")).join(" ")}`
      .toLowerCase()
      .includes(q),
  );
}
