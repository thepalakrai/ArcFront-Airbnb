import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Star } from "lucide-react";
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

      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {EXPERIENCES.map((e) => (
          <Link key={e.title} href={`/?location=${encodeURIComponent(e.city)}`} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://images.unsplash.com/${e.image}?auto=format&fit=crop&w=900&h=700&q=80&sat=30&con=12&exp=3`}
                alt={e.title} loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow">
                <Star size={12} className="fill-ink" /> {e.rating.toFixed(2)}
              </span>
              <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold shadow transition group-hover:bg-ink group-hover:text-white">
                Stays in {e.city} <ArrowUpRight size={13} />
              </span>
            </div>
            <h2 className="mt-3 text-[17px] font-semibold">{e.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{e.blurb}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex items-center gap-1"><MapPin size={14} /> {e.city}</span>
              <span className="flex items-center gap-1"><Clock size={14} /> {e.duration}</span>
              <span className="font-semibold">{inr(e.price)} <span className="font-normal text-ink-soft">/ person</span></span>
            </div>
            <p className="mt-1 text-sm text-ink-soft">Hosted by {e.host}</p>
          </Link>
        ))}
      </div>

      <div className="mt-14 rounded-2xl bg-wash p-8 text-center">
        <h2 className="text-xl font-semibold">Host an experience of your own</h2>
        <p className="mt-2 text-ink-soft">Share what you love about your city with travellers staying nearby.</p>
        <Link href="/host" className="btn-dark mt-5">Start hosting</Link>
      </div>
    </main>
  );
}
