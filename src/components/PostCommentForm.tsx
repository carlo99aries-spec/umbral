"use client";

import { useActionState } from "react";
import { createPostCommentAction, type ActionState } from "@/lib/actions";

const initial: ActionState = {};

export function PostCommentForm({ postId }: { postId: string }) {
  const [state, formAction, pending] = useActionState(createPostCommentAction, initial);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      <textarea
        name="body"
        rows={2}
        maxLength={500}
        required
        placeholder="Escribe un comentario…"
        className="field resize-none text-sm"
      />
      {state.error && (
        <p role="alert" className="text-xs font-semibold text-[#8a4552]">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="text-xs font-semibold text-[#2f6b57]">
          {state.success}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-ghost px-4 py-2 text-xs">
        {pending ? "Publicando…" : "Comentar"}
      </button>
    </form>
  );
}
