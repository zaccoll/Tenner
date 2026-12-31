// The public keys for the live app. They are meant to be inside the app, so it's fine that they're in the code.
// NEVER put these here: a Supabase secret or service_role key, a RevenueCat secret key, an eBay secret, any password.
export const KEYS = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  revenueCatIosKey: '',
  privacyUrl: '',
  ebayOn: false,
};
