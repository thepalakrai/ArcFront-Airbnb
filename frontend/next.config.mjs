const apiHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000");
  } catch {
    return new URL("http://localhost:8000");
  }
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // explicit allow-list (a "**" wildcard would let anyone use the image optimizer as an open proxy)
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      { protocol: apiHost.protocol.replace(":", ""), hostname: apiHost.hostname, port: apiHost.port, pathname: "/media/**" },
    ],
  },
};

export default nextConfig;
