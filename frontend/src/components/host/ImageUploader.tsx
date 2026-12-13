"use client";

import { AlertCircle, ArrowLeft, ArrowRight, ImageOff, Link2, Loader2, RotateCw, Star, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";

export const MAX_PHOTOS = 20;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

interface Job { id: number; file: File; status: "uploading" | "error"; error?: string }

function Thumb({ src }: { src: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span className="flex h-full w-full items-center justify-center bg-wash text-ink-soft"><ImageOff size={24} aria-label="Image failed to load" /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBad(true)} />;
}

export default function ImageUploader({
  urls, captions, onChange, error,
}: {
  urls: string[];
  captions: string[];
  onChange: (urls: string[], captions: string[]) => void;
  error?: string;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [urlText, setUrlText] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const latest = useRef({ urls, captions, onChange });
  latest.current = { urls, captions, onChange };
  const seq = useRef(0);
  const running = useRef(false);
  const queue = useRef<Job[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const padCaptions = (u: string[], c: string[]) => u.map((_, i) => c[i] ?? "");

  const append = (url: string) => {
    const { urls: u, captions: c, onChange: cb } = latest.current;
    const nu = [...u, url];
    latest.current = { ...latest.current, urls: nu, captions: [...padCaptions(u, c), ""] };
    cb(nu, latest.current.captions);
  };

  const pump = async () => {
    if (running.current) return;
    running.current = true;
    while (queue.current.length) {
      const job = queue.current.shift() as Job;
      setJobs((p) => p.map((j) => (j.id === job.id ? { ...j, status: "uploading", error: undefined } : j)));
      try {
        const { url } = await api.uploadImage(job.file);
        append(url);
        setJobs((p) => p.filter((j) => j.id !== job.id));
      } catch (e) {
        setJobs((p) => p.map((j) => (j.id === job.id ? { ...j, status: "error", error: errorMessage(e, "Upload failed") } : j)));
      }
    }
    running.current = false;
  };

  const addFiles = (list: FileList | File[]) => {
    const files = Array.from(list);
    const msgs: string[] = [];
    let room = MAX_PHOTOS - latest.current.urls.length - jobs.length;
    for (const f of files) {
      if (!TYPES.includes(f.type)) { msgs.push(`${f.name}: only JPEG, PNG or WebP images are allowed.`); continue; }
      if (f.size > MAX_BYTES) { msgs.push(`${f.name}: larger than 5 MB.`); continue; }
      if (room <= 0) { msgs.push(`${f.name}: you can add up to ${MAX_PHOTOS} photos.`); continue; }
      room--;
      const job: Job = { id: ++seq.current, file: f, status: "uploading" };
      setJobs((p) => [...p, job]);
      queue.current.push(job);
    }
    setProblems(msgs);
    void pump();
    if (inputRef.current) inputRef.current.value = "";
  };

  const retry = (job: Job) => {
    queue.current.push(job);
    void pump();
  };
  const dismiss = (id: number) => setJobs((p) => p.filter((j) => j.id !== id));

  const addUrl = () => {
    const v = urlText.trim();
    if (!v) return;
    if (!/^https?:\/\/[^\s]+$/i.test(v) || v.length > 500) return setUrlError("Enter a full http(s) link under 500 characters.");
    if (urls.length + jobs.length >= MAX_PHOTOS) return setUrlError(`You can add up to ${MAX_PHOTOS} photos.`);
    setUrlError(null);
    setUrlText("");
    append(v);
  };

  // ---- editing the existing list
  const caps = padCaptions(urls, captions);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= urls.length) return;
    const u = [...urls], c = [...caps];
    [u[from], u[to]] = [u[to], u[from]];
    [c[from], c[to]] = [c[to], c[from]];
    onChange(u, c);
  };
  const remove = (i: number) => onChange(urls.filter((_, k) => k !== i), caps.filter((_, k) => k !== i));
  const setCaption = (i: number, v: string) => onChange(urls, caps.map((c, k) => (k === i ? v : c)));

  const icon = "rounded-full bg-white p-1.5 text-ink shadow-card hover:bg-wash disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";

  return (
    <div>
      <div
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${dragOver ? "border-ink bg-wash" : "border-line"}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
      >
        <Upload size={28} className="mx-auto text-ink-soft" aria-hidden />
        <p className="mt-3 font-semibold">Drag photos here or choose files</p>
        <p className="mt-1 text-sm text-ink-soft">JPEG, PNG or WebP, up to 5 MB each. The first photo is your cover.</p>
        <label className="btn-outline mt-4 cursor-pointer focus-within:ring-2 focus-within:ring-ink">
          Choose photos
          <input ref={inputRef} type="file" multiple accept={TYPES.join(",")} className="sr-only" onChange={(e) => e.target.files && addFiles(e.target.files)} />
        </label>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 text-sm text-brand-dark">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}

      {jobs.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Uploads">
          {jobs.map((j) => (
            <li key={j.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate font-medium">{j.file.name}</span>
                {j.status === "uploading" ? (
                  <span className="flex shrink-0 items-center gap-1.5 text-ink-soft"><Loader2 size={14} className="animate-spin" aria-hidden /> Uploading…</span>
                ) : (
                  <span className="flex shrink-0 items-center gap-2">
                    <button type="button" className="inline-flex items-center gap-1 font-semibold underline" onClick={() => retry(j)}><RotateCw size={13} aria-hidden /> Retry</button>
                    <button type="button" aria-label={`Dismiss ${j.file.name}`} onClick={() => dismiss(j.id)} className="rounded-full p-1 hover:bg-wash"><X size={14} /></button>
                  </span>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-wash" role="progressbar" aria-label={`Uploading ${j.file.name}`} aria-valuetext={j.status === "error" ? "Failed" : "In progress"}>
                <div className={`h-full rounded-full ${j.status === "error" ? "w-full bg-brand-dark" : "w-1/2 animate-pulse bg-brand"}`} />
              </div>
              {j.error && <p className="mt-2 flex items-center gap-1.5 text-brand-dark"><AlertCircle size={14} aria-hidden /> {j.error}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">
        <label htmlFor="photo-url" className="text-sm font-semibold">Add by URL</label>
        <div className="mt-2 flex gap-2">
          <input
            id="photo-url"
            type="url"
            className="input !py-2.5"
            placeholder="https://example.com/photo.jpg"
            value={urlText}
            onChange={(e) => { setUrlText(e.target.value); setUrlError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }}
            aria-invalid={!!urlError}
          />
          <button type="button" className="btn-outline shrink-0" onClick={addUrl}><Link2 size={15} className="mr-1.5" /> Add</button>
        </div>
        {urlError && <p role="alert" className="mt-1 text-sm text-brand-dark">{urlError}</p>}
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-brand-dark">{error}</p>}

      {urls.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Listing photos">
          {urls.map((u, i) => (
            <li key={`${u}-${i}`} className="overflow-hidden rounded-xl border border-line">
              <div className="relative aspect-[4/3] bg-wash">
                <Thumb src={u} />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-card">Cover photo</span>}
                <div className="absolute right-2 top-2 flex gap-1.5">
                  <button type="button" className={icon} onClick={() => remove(i)} aria-label={`Remove photo ${i + 1}`}><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="space-y-2 p-3">
                <div className="flex items-center gap-1.5">
                  <button type="button" className={icon + " border border-line"} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}><ArrowLeft size={14} /></button>
                  <button type="button" className={icon + " border border-line"} onClick={() => move(i, i + 1)} disabled={i === urls.length - 1} aria-label={`Move photo ${i + 1} later`}><ArrowRight size={14} /></button>
                  {i > 0 && (
                    <button type="button" className="ml-auto inline-flex items-center gap-1 text-xs font-semibold underline" onClick={() => move(i, 0)}>
                      <Star size={12} aria-hidden /> Make cover
                    </button>
                  )}
                </div>
                <label className="sr-only" htmlFor={`cap-${i}`}>Caption for photo {i + 1}</label>
                <input id={`cap-${i}`} className="input !py-2 !text-sm" maxLength={80} placeholder="Add a caption (optional)" value={caps[i]} onChange={(e) => setCaption(i, e.target.value)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-ink-soft">{urls.length} of {MAX_PHOTOS} photos. Uploaded files are stored on the Stayly API and served from its /media path.</p>
    </div>
  );
}
