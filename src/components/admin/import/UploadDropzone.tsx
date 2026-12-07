"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function UploadDropzone() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) return setError("Choose a .csv or .xlsx file.");
    if (file.size > 10 * 1024 * 1024) return setError("The file is larger than 10 MB.");
    setBusy(`Uploading and analyzing ${file.name}…`);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await fetch("/api/admin/import/upload", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({ error: "Unexpected server response." }));
      if (!r.ok || j.error) throw new Error(j.error ?? "Upload failed.");
      router.push(`/admin/import/${j.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}
        className={`flex min-h-64 flex-col items-center justify-center border-2 border-dashed px-6 py-12 text-center transition ${drag ? "border-burgundy bg-burgundy-soft" : "border-line bg-ivory"}`}
      >
        {busy ? (
          <div role="status" className="flex flex-col items-center gap-4">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-burgundy" />
            <p className="text-sm">{busy}</p>
          </div>
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="h-10 w-10 text-burgundy" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
            <p className="mt-4 font-serif text-2xl">Drag & drop your weekly spreadsheet</p>
            <p className="mt-1 text-sm text-ash">CSV or Excel (.xlsx), up to 10 MB</p>
            <button type="button" onClick={() => input.current?.click()} className="btn-primary mt-6">Choose file from computer</button>
            <input ref={input} type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only"
              aria-label="Choose spreadsheet" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-3 bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark">{error}</p>}
    </div>
  );
}
