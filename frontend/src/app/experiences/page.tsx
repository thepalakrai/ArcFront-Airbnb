import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Star } from "lucide-react";
import ExperienceCarousel, { type ExperienceCardData } from "@/components/ExperienceCarousel";
import { inr } from "@/lib/format";

const EXPERIENCES = [
  {
    title: "Sunrise kayaking on the Mandovi",
    city: "Goa", host: "Ananya", duration: "3 hours", price: 2400, rating: 4.96,
    image: "photo-1544551763-46a013bb70d5",
    blurb: "Paddle through calm backwaters as the fishing boats head out, then finish with a local breakfast.",
  },
  {
    title: "Pottery and blue-work workshop",
    city: "Jaipur", host: "Aarav", duration: "2 hours", price: 1800, rating: 4.91,
    image: "photo-1552465011-b4e21bf6e79a",
    blurb: "Shape your own clay pot with a local artisan and learn the stories behind Jaipur's famous blue pottery.",
  },
  {
    title: "Himalayan forest trek",
    city: "Manali", host: "Priya", duration: "Full day", price: 3200, rating: 4.98,
    image: "photo-1500534623283-312aade485b7",
    blurb: "Walk through pine forests and alpine meadows with a local guide, with a hot meal at the summit.",
  },
  {
    title: "Backwaters by traditional boat",
    city: "Alleppey", host: "Ananya", duration: "4 hours", price: 3600, rating: 4.94,
    image: "photo-1476514525535-07fb3b4ae5f1",
    blurb: "Drift past villages and paddy fields on a wooden boat, with coconut water and Kerala snacks on board.",
  },
  {
    title: "Starlit desert camp",
    city: "Jaisalmer", host: "Aarav", duration: "Overnight", price: 5400, rating: 4.97,
    image: "photo-1509316785289-025f5b846b35",
    blurb: "Camel rides at golden hour, folk music around the fire and a night under the Thar desert sky.",
  },
  {
    title: "Tea garden and plantation walk",
    city: "Munnar", host: "Priya", duration: "Half day", price: 2100, rating: 4.89,
    image: "photo-1502082553048-f009c37129b9",
    blurb: "Stroll through rolling tea estates, meet the pickers and taste freshly brewed cups at the plantation.",
  },
  {
    title: "Cook with a local family",
    city: "Kochi", host: "Priya", duration: "2 hours", price: 1600, rating: 4.93,
    image: "photo-1556911220-bff31c812dba",
    blurb: "Shop for spices at the market, then cook a Kerala meal together in a family home.",
  },
  {
    title: "Sunset sail and stargazing",
    city: "Udaipur", host: "Ananya", duration: "3 hours", price: 2600, rating: 4.95,
    image: "photo-1500534314209-a25ddb2bd429",
    blurb: "Sail across the lake at golden hour and watch the city lights come up over the water.",
  },
  {
    title: "Coffee plantation trail",
    city: "Coorg", host: "Aarav", duration: "Half day", price: 1900, rating: 4.9,
    image: "photo-1441974231531-c6227db76b6e",
    blurb: "Walk the shaded estates, learn how the beans are roasted and sip a fresh filter coffee.",
  },
  {
    title: "Fort and old city walk",
    city: "Jaisalmer", host: "Priya", duration: "2 hours", price: 1400, rating: 4.88,
    image: "photo-1477587458883-47145ed94245",
    blurb: "Wander the sandstone lanes with a local storyteller and catch the sunset from the fort walls.",
  },
  {
    title: "Waterfall trek",
    city: "Meghalaya", host: "Ananya", duration: "Full day", price: 2900, rating: 4.96,
    image: "photo-1448375240586-882707db888b",
    blurb: "Follow the forest trail to a hidden falls and swim in the clear natural pool below.",
  },
  {
    title: "Night market food crawl",
    city: "Jaipur", host: "Aarav", duration: "3 hours", price: 1700, rating: 4.92,
    image: "photo-1493809842364-78817add7ffb",
    blurb: "Taste your way through the stalls with a local foodie — from kachori to sweet lassi.",
  },
];

const NEXT_WEEKEND: ExperienceCardData[] = [
  { title: "The Hipster Chandigarh Architecture Experience", city: "Chandigarh", time: "Fri · 8:30 am", price: 7650, rating: 4.98, image: "photo-1486406146926-c627a92ad1ab" },
  { title: "Paint city tales over chai", city: "Chandigarh", time: "Fri · 11 am", price: 800, rating: 4.95, image: "photo-1493809842364-78817add7ffb" },
  { title: "Hands-On Eco Printing Workshop in Chandigarh", city: "Chandigarh", time: "Fri · 11 am", price: 5000, rating: 4.97, image: "photo-1552465011-b4e21bf6e79a" },
  { title: "Unwind in orchard, hike to meadow & village life", city: "Manali", time: "Fri · 9 am", price: 1499, rating: 4.96, image: "photo-1500534623283-312aade485b7" },
  { title: "Stories from British Shimla – A Heritage Walk", city: "Shimla", time: "Fri · 9 am", price: 1650, rating: 4.9, image: "photo-1477587458883-47145ed94245" },
  { title: "Uncover Shimla's colonial secrets with a historian", city: "Shimla", time: "Fri · 9:30 am", price: 2500, rating: 4.94, image: "photo-1524230572899-a752b3835840" },
  { title: "Guided Shimla's Colonial Walk Tour", city: "Shimla", time: "Fri · 10 am", price: 2800, rating: 4.92, image: "photo-1501785888041-af3ef285b470" },
];

const ORIGINALS: ExperienceCardData[] = [
  { title: "Sharing or Private Boat Tour – Miami Beach", city: "Goa", price: 12000, rating: 4.99, image: "photo-1507525428034-b723cf961d3e" },
  { title: "Carve marble with a third-generation sculptor", city: "Jaipur", price: 8500, rating: 4.97, image: "photo-1512917774080-9991f1c4c750" },
  { title: "Bring a treat to Cook Club Holiday Market", city: "Kochi", price: 6500, rating: 4.96, image: "photo-1556911220-bff31c812dba" },
  { title: "Sip, Vibe & Design A Vintage Tshirt Workshop", city: "Bengaluru", price: 4200, rating: 4.95, image: "photo-1499793983690-e29da59ef1c2" },
  { title: "Craft a Georgia peach with a pro grower", city: "Manali", price: 3800, rating: 4.93, image: "photo-1500382017468-9049fed747ef" },
  { title: "Discover matcha and tea ceremony with a tea expert", city: "Munnar", price: 5200, rating: 4.98, image: "photo-1502082553048-f009c37129b9" },
  { title: "Taste Lowcountry flavors at a boozy brunch", city: "Goa", price: 7400, rating: 4.94, image: "photo-1544551763-46a013bb70d5" },
];

export default function ExperiencesPage() {
  return (
    <main className="page-x pb-16 pt-10">
      <div className="max-w-2xl">
        <span className="rounded-full bg-wash px-4 py-1.5 text-sm font-semibold">Stayly Experiences</span>
        <h1 className="mt-5 text-[32px] font-semibold leading-tight sm:text-[40px]">
          Go beyond the stay. Live the place.
        </h1>
        <p className="mt-3 text-lg text-ink-soft">
          Small-group activities hosted by locals — from sunrise kayaking to starlit desert camps.
        </p>
      </div>

      <div className="mt-12">
        <ExperienceCarousel title="Experiences next weekend" items={NEXT_WEEKEND} />
        <ExperienceCarousel
          title="Airbnb Originals"
          subtitle="Hosted by the world's most interesting people"
          items={ORIGINALS}
          variant="originals"
        />
      </div>

      <section id="all-experiences" className="scroll-mt-28">
        <h2 className="mb-4 text-[20px] font-semibold tracking-tight sm:text-[22px]">All experiences</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {EXPERIENCES.map((e) => (
          <Link key={e.title} href={`/?location=${encodeURIComponent(e.city)}`} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://images.unsplash.com/${e.image}?auto=format&fit=crop&w=600&h=450&q=80&sat=30&con=12&exp=3`}
                alt={e.title} loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold shadow">
                <Star size={11} className="fill-ink" /> {e.rating.toFixed(2)}
              </span>
              <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[11px] font-semibold shadow transition group-hover:bg-ink group-hover:text-white">
                Stays in {e.city} <ArrowUpRight size={12} />
              </span>
            </div>
            <h2 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{e.title}</h2>
            <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{e.blurb}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="flex items-center gap-1"><MapPin size={12} /> {e.city}</span>
              <span className="flex items-center gap-1"><Clock size={12} /> {e.duration}</span>
            </div>
            <p className="mt-1 text-xs"><b className="font-semibold">{inr(e.price)}</b> <span className="text-ink-soft">/ person</span></p>
            <p className="mt-0.5 text-xs text-ink-soft">Hosted by {e.host}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-14 rounded-2xl bg-wash p-8 text-center">
        <h2 className="text-xl font-semibold">Host an experience of your own</h2>
        <p className="mt-2 text-ink-soft">Share what you love about your city with travellers staying nearby.</p>
        <Link href="/host" className="btn-dark mt-5">Start hosting</Link>
      </div>
    </main>
  );
}
