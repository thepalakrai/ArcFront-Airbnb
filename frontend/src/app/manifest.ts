import type { MetadataRoute } from "next";

// PWA manifest: lets the site be installed to a phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stayly",
    short_name: "Stayly",
    description: "Find unique stays across India.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#FF385C",
    icons: [{ src: "/icons/stayly.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
