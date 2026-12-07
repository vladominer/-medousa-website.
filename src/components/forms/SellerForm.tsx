"use client";
import { useActionState, useState } from "react";
import { submitSellerInquiry } from "@/app/actions/inquiries";
import { PROPERTY_TYPES } from "@/lib/constants";
import { Field, FormMessage, SpamGuard, Success } from "./Fields";

export function SellerForm() {
  const [state, action, pending] = useActionState(submitSellerInquiry, null);
  const [kind, setKind] = useState<"consultation" | "valuation">("consultation");
  if (state?.ok) return <Success state={state} />;
  return (
    <form action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <SpamGuard />
      <fieldset className="sm:col-span-2">
        <legend className="field-label">I&apos;d like</legend>
        <div className="grid grid-cols-2 border border-line">
          {([["consultation", "A seller consultation"], ["valuation", "A property valuation"]] as const).map(([v, l]) => (
            <label key={v} className={`cursor-pointer px-4 py-3 text-center text-sm transition ${kind === v ? "bg-charcoal text-white" : "bg-white"}`}>
              <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <Field name="full_name" label="Full name" required state={state} autoComplete="name" className="sm:col-span-2" />
      <Field name="email" label="Email" type="email" required state={state} autoComplete="email" />
      <Field name="phone" label="Phone" type="tel" required state={state} autoComplete="tel" />
      <Field name="property_address" label="Property address" required state={state} autoComplete="street-address" className="sm:col-span-2" />
      <Field name="property_type" label="Property type" as="select" options={[...PROPERTY_TYPES]} state={state} />
      <Field name="timeline" label="Estimated selling timeline" as="select" options={["As soon as possible", "1–3 months", "3–6 months", "6–12 months", "More than a year", "Just exploring"]} state={state} />
      <Field name="comments" label="Additional comments" as="textarea" state={state} className="sm:col-span-2" />
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending…" : kind === "valuation" ? "Request a Valuation" : "Request a Consultation"}</button>
        {kind === "valuation" && (
          <p className="mt-3 text-xs leading-relaxed text-ash">
            A valuation discussion is a broker&apos;s opinion of market positioning prepared after reviewing your property. It is not a professional appraisal.
          </p>
        )}
      </div>
    </form>
  );
}
