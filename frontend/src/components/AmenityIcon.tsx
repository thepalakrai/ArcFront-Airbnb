import {
  Accessibility, ArrowUpDown, Bell, Car, Coffee, Dumbbell, Flame, Laptop, Mountain, PawPrint, Snowflake, Trees, Tv,
  Umbrella, Utensils, WashingMachine, Waves, Wifi, Bath, Check, LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  wifi: Wifi, utensils: Utensils, car: Car, snowflake: Snowflake, waves: Waves,
  "washing-machine": WashingMachine, tv: Tv, bath: Bath, dumbbell: Dumbbell, flame: Flame,
  laptop: Laptop, coffee: Coffee, "paw-print": PawPrint, umbrella: Umbrella, mountain: Mountain,
  trees: Trees, bell: Bell, accessibility: Accessibility, "arrow-up-down": ArrowUpDown,
};

export default function AmenityIcon({ name, size = 24 }: { name: string; size?: number }) {
  const Icon = MAP[name] ?? Check;
  return <Icon size={size} strokeWidth={1.5} aria-hidden="true" />;
}
