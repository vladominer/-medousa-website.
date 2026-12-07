"use client";
import { useEffect, useState } from "react";
import type { FormState } from "@/lib/forms";

/** Hidden anti-spam fields: a honeypot and the time the form was rendered. */
export function SpamGuard() {
  const [t, setT] = useState("");
  useEffect(() => setT(String(Date.now())), []);
  return (
    <>
      <input type="hidden" name="_t" value={t} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
    </>
  );
}

export function Field({
  name, label, state, required, type = "text", as, options, className = "", ...rest
}: {
  name: string; label: string; state: FormState; required?: boolean; type?: string; as?: "textarea" | "select";
  options?: string[]; className?: string;
} & Record<string, unknown>) {
  const err = state?.errors?.[name];
  const id = `f-${name}`;
  const common = { id, name, required, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined, className: "field", ...rest };
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}{required && <span className="text-burgundy"> *</span>}</label>
      {as === "textarea" ? (
        <textarea rows={4} {...(common as object)} />
      ) : as === "select" ? (
        <select defaultValue="" {...(common as object)}>
          <option value="">Select…</option>
          {options?.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input type={type} {...(common as object)} />
      )}
      {err && <p id={`${id}-err`} className="mt-1.5 text-xs text-burgundy">{err}</p>}
    </div>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state || state.ok) return null;
  return <p role="alert" className="border-l-2 border-burgundy bg-burgundy-soft px-4 py-3 text-sm text-burgundy-dark">{state.message}</p>;
}

export function Success({ state, children }: { state: FormState; children?: React.ReactNode }) {
  return (
    <div role="status" className="border border-line bg-white p-8 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-burgundy-soft text-burgundy">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </div>
      <p className="mx-auto mt-5 max-w-md font-serif text-2xl leading-snug">{state?.message}</p>
      {children}
    </div>
  );
}
