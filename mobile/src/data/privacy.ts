import type { SupabaseClient } from '@supabase/supabase-js';

/** Kullanıcının bütün verisi, makinece okunur JSON (sunucu yalnızca kendi satırlarını verir). */
export async function exportMyData(client: SupabaseClient): Promise<string> {
  const { data, error } = await client.rpc('export_my_data');
  if (error) throw error;
  return JSON.stringify(data, null, 2);
}

/**
 * Hesabı ve kişisel verileri kalıcı olarak siler. Sunucu son 10 dakikada
 * parolayla açılmış oturum ister; bu yüzden önce parola doğrulanır.
 */
export async function deleteMyAccount(client: SupabaseClient, email: string, password: string): Promise<void> {
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  const { error } = await client.rpc('delete_my_account');
  if (error) throw error;
}
