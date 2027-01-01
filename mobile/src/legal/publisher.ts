/**
 * Yayıncı (veri sorumlusu) bilgileri. Uydurulmaz: derleme ortamından gelir ve
 * eksikse mağaza derlemesi `npm run release:check` ile durdurulur.
 */
export const publisher = {
  name: process.env.EXPO_PUBLIC_PUBLISHER_NAME?.trim() || null,
  address: process.env.EXPO_PUBLIC_PUBLISHER_ADDRESS?.trim() || null,
  email: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || null,
  /** Sunucunun bulunduğu yer, ör. "Almanya (Frankfurt)". */
  dataLocation: process.env.EXPO_PUBLIC_DATA_LOCATION?.trim() || null,
};

export const publisherComplete = Object.values(publisher).every(Boolean);
