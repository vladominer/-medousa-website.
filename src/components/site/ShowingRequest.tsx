"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { requestShowing } from "@/app/actions/inquiries";
import { Field, FormMessage, SpamGuard, Success } from "../forms/Fields";

const TIMES = ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM"];

export function ShowingRequest({ listingId, address, className = "" }: { listingId: string; address: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(requestShowing, null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [min, setMin] = useState("");
  useEffect(() => setMin(new Date(Date.now() + 864e5).toLocaleDateString("en-CA", { timeZone: "America/Detroit" })), []);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <button type="button" className={`btn-primary w-full ${className}`} onClick={() => setOpen(true)}>Schedule a Private Showing</button>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="showing-title"
        className="m-auto max-h-[92vh] w-[min(680px,94vw)] overflow-y-auto bg-ivory p-0 text-charcoal backdrop:bg-black/60 backdrop:backdrop-blur-sm">
        <div className="flex items-start justify-between gap-6 border-b border-line px-6 py-5 sm:px-8">
          <div>
            <p className="eyebrow">Private showing request</p>
            <h2 id="showing-title" className="mt-1 text-3xl leading-tight">{address}</h2>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-2xl leading-none text-ash hover:text-charcoal">×</button>
        </div>
        <div className="px-6 py-6 sm:px-8">
          {state?.ok ? (
            <Success state={state}>
              <p className="mt-3 text-sm text-ash">This is a request, not a confirmed appointment.</p>
              <button type="button" className="btn-outline mt-6" onClick={() => setOpen(false)}>Close</button>
            </Success>
          ) : (
            <form action={action} className="relative grid gap-5 sm:grid-cols-2" noValidate>
              <SpamGuard />
              <input type="hidden" name="listing" value={listingId} />
              <Field name="full_name" label="Full name" required state={state} autoComplete="name" className="sm:col-span-2" />
              <Field name="email" label="Email address" type="email" required state={state} autoComplete="email" />
              <Field name="phone" label="Phone number" type="tel" required state={state} autoComplete="tel" />
              <Field name="preferred_date" label="Preferred date" type="date" required state={state} min={min} />
              <Field name="preferred_time" label="Preferred time" as="select" options={TIMES} required state={state} />
              <Field name="alt_date" label="Alternative date" type="date" required state={state} min={min} />
              <Field name="alt_time" label="Alternative time" as="select" options={TIMES} required state={state} />
              <Field name="comments" label="Additional comments" as="textarea" required state={state} className="sm:col-span-2"
                placeholder="Questions about the property, who will attend, financing status…" />
              <div className="sm:col-span-2"><FormMessage state={state} /></div>
              <div className="sm:col-span-2">
                <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending request…" : "Request Showing"}</button>
                <p className="mt-3 text-xs leading-relaxed text-ash">
                  Submitting this form sends a request to our team; it does not confirm an appointment. We will contact you to confirm availability.
                  See our <a href="/legal/privacy" className="underline">Privacy Policy</a>.
                </p>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
