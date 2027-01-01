"use client";

import { startTransition, useActionState } from "react";
import { submitReview } from "./actions";

export function ReviewForm({ handle }: { handle: string }) {
  const [state, action, pending] = useActionState(
    submitReview.bind(null, handle),
    null,
  );

  if (state?.ok)
    return (
      <p
        role="status"
        className="card mx-auto mt-6 max-w-2xl text-center font-bold"
      >
        {state.message}
      </p>
    );

  return (
    <form
      // Not the action prop: React would clear the fields after an error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="card mx-auto mt-6 max-w-2xl space-y-4"
    >
      <h3 className="font-display text-2xl uppercase">Write a review</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="field-label">Name</span>
          <input
            name="name"
            autoComplete="name"
            required
            maxLength={60}
            className="field"
          />
        </label>
        <label className="block">
          <span className="field-label">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className="field"
          />
        </label>
      </div>
      <p className="text-sm">
        Use the email you ordered with. We never show it.
      </p>
      <label className="block">
        <span className="field-label">Rating</span>
        <select name="rating" required defaultValue="5" className="field">
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n}/5)
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="field-label">Review (optional)</span>
        <textarea name="comment" maxLength={1000} rows={3} className="field" />
      </label>
      {state ? (
        <p role="alert" className="text-sm font-bold">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn w-full">
        {pending ? "Sending…" : "Send review"}
      </button>
    </form>
  );
}
