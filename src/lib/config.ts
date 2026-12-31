import { KEYS } from './keys';
// Everything works without these. Fill them in to switch on payments, racing and the online lists.
// The live ones are in keys.ts. A .env file (copy .env.example) can replace them while testing. These keys are safe to ship in an app.
// Never put a Supabase "service_role" key or a RevenueCat secret key here.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || KEYS.supabaseUrl;
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || KEYS.supabaseAnonKey;
export const REVENUECAT_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || KEYS.revenueCatIosKey;
export const EBAY_ON = process.env.EXPO_PUBLIC_EBAY_ON === 'true' || KEYS.ebayOn;
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || KEYS.privacyUrl;
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
