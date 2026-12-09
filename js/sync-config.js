// sync-config.js: where the central dataset lives. Fill these in after setting up Supabase
// (the steps are in the README, under "Account and syncing"). Leave them empty and the app still
// works fine: you just can't sync between devices yet.
//
// Both values are meant to be public (they only allow the few actions in supabase/setup.sql),
// so it is safe to keep them in this file. NEVER paste a "secret" or "service_role" key here.

const SUPABASE_URL = "";   // looks like  https://abcdefghijkl.supabase.co
const SUPABASE_KEY = "";   // the "publishable" (or older "anon") key from Project Settings > API Keys
