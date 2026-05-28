import { getSupabase } from "./supabase";
import type { Question, QuestionType } from "./types";

export async function loadLibrary(clientId: string): Promise<Question[]> {
  if (!clientId) return [];
  const { data, error } = await getSupabase()
    .from("questions")
    .select("*")
    .eq("owner_client_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Question[];
}

export async function saveQuestion(input: {
  clientId: string;
  text: string;
  type: QuestionType;
  options: string[];
}): Promise<Question> {
  const { data, error } = await getSupabase()
    .from("questions")
    .insert({
      text: input.text,
      type: input.type,
      options: input.options,
      is_default: false,
      owner_client_id: input.clientId,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Question;
}

export async function deleteSaved(questionId: string): Promise<void> {
  const { error } = await getSupabase()
    .from("questions")
    .delete()
    .eq("id", questionId);
  if (error) throw error;
}
