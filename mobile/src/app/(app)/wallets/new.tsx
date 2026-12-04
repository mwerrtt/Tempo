import { useRouter } from 'expo-router';

import { WalletForm } from '../../../components/finance/WalletForm';
import { Screen } from '../../../components/ui/Screen';

/** Yeni cüzdan: tür, para birimi, harcanabilirlik, açılış bakiyesi (sıfırsa kayıt yok), kart ayarları. */
export default function NewWallet() {
  const router = useRouter();
  return (
    <Screen withHeader testID="wallet-new-screen">
      <WalletForm onCreated={() => router.back()} />
    </Screen>
  );
}
