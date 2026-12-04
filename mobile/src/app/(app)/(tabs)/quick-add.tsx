import { Redirect } from 'expo-router';

/**
 * Sekme çubuğundaki + yalnızca hızlı ekleme ekranını açar (sekmeler düzeni
 * dokunuşu yakalayıp `/add`i iter). Bu rota doğrudan açılırsa oraya yönlendirir.
 */
export default function QuickAddTab() {
  return <Redirect href="/add" />;
}
