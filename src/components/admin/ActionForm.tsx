"use client";
import { useActionState } from "react";
import type { ActionResult } from "@/app/admin/actions";

/** Wraps a server action form and shows its success / error message. */
export function ActionForm({
  action, children, submit = "Save", className = "", encType,
}: {
  action: (s: ActionResult, fd: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  encType?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className} encType={encType}>
      {children}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : submit}</button>
        {state && (
          <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-[#1d5a2b]" : "text-burgundy"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
