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
];

export default function ServicesPage() {
  return (
    <main className="page-x pb-16 pt-10">
      <div className="max-w-2xl">
        <span className="rounded-full bg-wash px-4 py-1.5 text-sm font-semibold">Stayly Services</span>
        <h1 className="mt-5 text-[32px] font-semibold leading-tight sm:text-[40px]">Everything you need, right at your stay.</h1>
        <p className="mt-3 text-lg text-ink-soft">Book local help for your trip — from chefs and transfers to photography and cleaning.</p>
      </div>

      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((s) => (
          <Link key={s.title} href={`/?location=${encodeURIComponent(s.city)}`} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://images.unsplash.com/${s.image}?auto=format&fit=crop&w=900&h=700&q=80&sat=30&con=12&exp=3`}
                alt={s.title} loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow">
                <Star size={12} className="fill-ink" /> {s.rating.toFixed(2)}
              </span>
            </div>
            <h2 className="mt-3 text-[17px] font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{s.blurb}</p>
            <p className="mt-2 text-sm"><b className="font-semibold">{inr(s.price)}</b> <span className="text-ink-soft">/ booking</span></p>
            <p className="mt-1 text-sm text-ink-soft">Available in {s.city}</p>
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
