// Works out the server's settings, so the only thing to add by hand is EBAY_CLIENT_SECRET.
import { createHmac } from 'node:crypto';
type Get = (k: string) => string | undefined;
// From the eBay developer site. These two are public: eBay shows them in its sign-in address. The secret never goes here.
export const EBAY_IDS = { clientId: '', ruName: '' };
// eBay asks for a word of your choosing to check you own the address. It doesn't protect anything, so it can be in the code.
export const EBAY_WORD = 'tenner_account_deletion_check_2027_uk';

const need = (k: string, v?: string) => { if (!v) throw new Error(`${k} is not set`); return v; };
export const ebayApp = (get: Get) => ({ id: need('EBAY_CLIENT_ID', get('EBAY_CLIENT_ID') || EBAY_IDS.clientId), secret: need('EBAY_CLIENT_SECRET', get('EBAY_CLIENT_SECRET')), ruName: need('EBAY_RUNAME', get('EBAY_RUNAME') || EBAY_IDS.ruName), sandbox: get('EBAY_SANDBOX') === 'true' });
export const ebayWord = (get: Get) => get('EBAY_VERIFICATION_TOKEN') || EBAY_WORD;
export const ebayAddress = (get: Get) => get('EBAY_ENDPOINT') || `${need('SUPABASE_URL', get('SUPABASE_URL'))}/functions/v1/ebay-public`;
/** The key that scrambles eBay logins. It's made from the server's own secret, so it's never in the database. */
export const lockKey = (get: Get) => get('EBAY_TOKEN_KEY') || createHmac('sha256', need('SUPABASE_SERVICE_ROLE_KEY', get('SUPABASE_SERVICE_ROLE_KEY'))).update('tenner ebay logins v1').digest('base64');
