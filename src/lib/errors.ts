// Pull a readable message out of whatever a try/catch produced.
// Supabase errors aren't Error instances — they're plain objects with
// `message`/`code`/`details`/`hint` — so the default String(e) renders
// uselessly as "[object Object]".
export function errorMessage(e: unknown): string {
  if (!e) return "Something went wrong.";
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  if (typeof e === "object") {
    const obj = e as Record<string, unknown>;
    const parts = [obj.message, obj.details, obj.hint].filter(
      (v): v is string => typeof v === "string" && v.length > 0
    );
    if (parts.length > 0) return parts.join(" — ");
  }
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}
