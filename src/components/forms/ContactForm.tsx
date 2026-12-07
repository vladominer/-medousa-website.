"use client";
import { useActionState, useState } from "react";
import { submitContact } from "@/app/actions/inquiries";
import { Field, FormMessage, SpamGuard, Success } from "./Fields";

export function ContactForm({ defaultKind = "contact" }: { defaultKind?: "contact" | "consultation" }) {
  const [state, action, pending] = useActionState(submitContact, null);
  const [kind, setKind] = useState(defaultKind);
  if (state?.ok) return <Success state={state} />;
  return (
    <form action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <SpamGuard />
      <fieldset className="sm:col-span-2">
        <legend className="field-label">Reason for contacting us</legend>
        <div className="grid grid-cols-2 border border-line">
          {([["contact", "General inquiry"], ["consultation", "Schedule a consultation"]] as const).map(([v, l]) => (
            <label key={v} className={`cursor-pointer px-4 py-3 text-center text-sm transition ${kind === v ? "bg-charcoal text-white" : "bg-white"}`}>
              <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <Field name="full_name" label="Full name" required state={state} autoComplete="name" className="sm:col-span-2" />
      <Field name="email" label="Email" type="email" required state={state} autoComplete="email" />
      <Field name="phone" label="Phone" type="tel" required={kind === "consultation"} state={state} autoComplete="tel" />
      <Field name="interest" label="I'm interested in" as="select" options={["Buying", "Selling", "Buying and selling", "Investment property", "New construction", "Other"]} state={state} />
      <Field name="preferred_contact" label="Preferred contact method" as="select" options={["Email", "Phone", "Text message"]} state={state} />
      <Field name="message" label={kind === "consultation" ? "What would you like to discuss? Include times that work for you." : "Message"} as="textarea" required state={state} className="sm:col-span-2" />
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending…" : kind === "consultation" ? "Request Consultation" : "Send Message"}</button>
        <p className="mt-3 text-xs text-ash">
          Please don&apos;t include confidential financial or transaction details until you have reviewed our{" "}
          <a className="underline" href="/legal/agency-disclosure">agency disclosure</a>. See our <a className="underline" href="/legal/privacy">Privacy Policy</a>.
        </p>
      </div>
    </form>
  );
}
