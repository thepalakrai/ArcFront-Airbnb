import { mediaUrl } from "@/lib/api";

export default function Avatar({ name, url, size = 48 }: { name: string; url?: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (!url) {
    return (
      <span
        style={{ ...style, fontSize: size * 0.4 }}
        className="flex shrink-0 items-center justify-center rounded-full bg-wash font-semibold text-ink-soft"
        aria-hidden="true"
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={mediaUrl(url)} alt="" style={style} className="shrink-0 rounded-full bg-wash object-cover" />;
}
