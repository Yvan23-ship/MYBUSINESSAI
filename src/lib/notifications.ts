import { supabase } from "./supabase";

const requireSupabase = () => {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
};

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export async function fetchNotifications(): Promise<NotificationRow[]> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await client
    .from("notifications")
    .select("id, kind, title, body, read_at, created_at")
    .eq("user_id", authData.user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, kind: row.kind, title: row.title, body: row.body, readAt: row.read_at, createdAt: row.created_at,
  }));
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  if (!supabase) return 0;
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return 0;

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", authData.user.id)
    .is("read_at", null);
  if (error) return 0;
  return count ?? 0;
}

export async function markAllNotificationsRead(): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return;
  await client
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", authData.user.id)
    .is("read_at", null);
}
