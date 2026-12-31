// The public keys for the live app. They are meant to be inside the app, so it's fine that they're in the code.
// NEVER put these here: a Supabase secret or service_role key, a RevenueCat secret key, an eBay secret, any password.
export const KEYS = {
  supabaseUrl: 'https://ofxxgipvxhxkiaeufqwv.supabase.co',
  supabaseAnonKey: 'sb_publishable_0_bEmT9nnopJPxGZIx4z5w_26Q5BI9g',
  revenueCatIosKey: '',
  privacyUrl: '',
  ebayOn: false,
};
