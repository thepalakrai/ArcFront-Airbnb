import Link from "next/link";
import { Star } from "lucide-react";
import { inr } from "@/lib/format";

const SERVICES = [
  { title: "Private chef at your stay", city: "Goa", price: 4200, rating: 4.94, image: "photo-1556911220-bff31c812dba", blurb: "A local chef cooks a fresh multi-course meal in your kitchen." },
  { title: "In-stay massage", city: "Udaipur", price: 2800, rating: 4.89, image: "photo-1540555700478-4be289fbecef", blurb: "Relaxing full-body massage from a trusted local therapist." },
  { title: "Airport transfer", city: "Mumbai", price: 1800, rating: 4.91, image: "photo-1503376780353-7e6692767b70", blurb: "Door-to-door pickup in a clean, air-conditioned car." },
  { title: "Photography session", city: "Jaipur", price: 3500, rating: 4.97, image: "photo-1516035069371-29a1b244cc32", blurb: "A local photographer captures your trip in the best light." },
  { title: "Deep cleaning", city: "Bengaluru", price: 1200, rating: 4.86, image: "photo-1581578731548-c64695cc6952", blurb: "A spotless reset midway through a longer stay." },
  { title: "Grocery stocking", city: "Manali", price: 900, rating: 4.88, image: "photo-1484154218962-a197022b5858", blurb: "Arrive to a fridge filled with the essentials you asked for." },
  { title: "Guided city bike tour", city: "Bengaluru", price: 1100, rating: 4.9, image: "photo-1486406146926-c627a92ad1ab", blurb: "Ride the quiet lanes and hidden corners with a local guide." },
  { title: "Laundry and pressing", city: "Mumbai", price: 600, rating: 4.85, image: "photo-1586023492125-27b2c045efd7", blurb: "Freshly washed and folded clothes, ready when you are." },
  { title: "Evening babysitting", city: "Udaipur", price: 1500, rating: 4.93, image: "photo-1519681393784-d120267933ba", blurb: "Trusted local care so you can enjoy a night out." },
  { title: "Yoga at your stay", city: "Rishikesh", price: 1300, rating: 4.96, image: "photo-1520250497591-112f2f40a3f4", blurb: "A private, beginner-friendly session in the comfort of your space." },
  { title: "Market-to-table dinner", city: "Kochi", price: 3800, rating: 4.98, image: "photo-1600489000022-c2086d79f9d4", blurb: "Shop the morning market, then dine on what you picked together." },
  { title: "Airport lounge transfer", city: "Delhi", price: 2200, rating: 4.9, image: "photo-1587474260584-136574528ed5", blurb: "A calm, comfortable ride with luggage help from door to door." },
];

export default function ServicesPage() {
  return (
    <main className="page-x pb-16 pt-10">
      <div className="max-w-2xl">
        <span className="rounded-full bg-wash px-4 py-1.5 text-sm font-semibold">Stayly Services</span>
        <h1 className="mt-5 text-[32px] font-semibold leading-tight sm:text-[40px]">Everything you need, right at your stay.</h1>
        <p className="mt-3 text-lg text-ink-soft">Book local help for your trip — from chefs and transfers to photography and cleaning.</p>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {SERVICES.map((s) => (
          <Link key={s.title} href={`/?location=${encodeURIComponent(s.city)}`} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://images.unsplash.com/${s.image}?auto=format&fit=crop&w=600&h=450&q=80&sat=30&con=12&exp=3`}
                alt={s.title} loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold shadow">
                <Star size={11} className="fill-ink" /> {s.rating.toFixed(2)}
              </span>
            </div>
            <h2 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{s.title}</h2>
            <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{s.blurb}</p>
            <p className="mt-1.5 text-xs"><b className="font-semibold">{inr(s.price)}</b> <span className="text-ink-soft">/ booking</span></p>
            <p className="mt-0.5 text-xs text-ink-soft">Available in {s.city}</p>
          </Link>
        ))}
      </div>

      <div className="mt-14 rounded-2xl bg-wash p-8 text-center">
        <h2 className="text-xl font-semibold">Offer your service on Stayly</h2>
        <p className="mt-2 text-ink-soft">Chefs, cleaners, photographers and more — reach travellers staying nearby.</p>
        <Link href="/host" className="btn-dark mt-5">Start hosting</Link>
      </div>
    </main>
  );
}
