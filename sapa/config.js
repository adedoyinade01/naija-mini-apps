// Sapa Forecast settings.
// The backend is optional: paste your Supabase Project URL and publishable key (starts with sb_publishable_)
// after running supabase/schema.sql. That switches on saved plans, the live ticker, "You vs Lagos" and the
// admin dashboard at /sapa/admin/. Leave them blank and the app works the same, just offline.
// Never put the secret or service_role key here: this file is public.
window.SAPA_CONFIG = {
  supabaseUrl: 'https://sicjvynyxyaeftburqar.supabase.co',
  supabaseKey: 'sb_publishable_MTNw8nDZsEz2NfRnJNnTnA_b6LyHYJK',

  siteUrl: 'https://adedoyinade01.github.io/naija-mini-apps/sapa/',
  displayUrl: 'adedoyinade01.github.io/naija-mini-apps/sapa',
  handle: '@Aded0yin_',
  creator: 'Adedoyin',
  creatorUrl: 'https://x.com/Aded0yin_',
  homeUrl: 'https://adedoyinade01.github.io/naija-mini-apps/',

  // Share links point to whichever address someone opened the app on: github.io, the Cloudflare mirror
  // (sapa.<subdomain>.workers.dev), a *.netlify.app or *.pages.dev mirror, or any custom domain listed here.
  // That way the link works on their network too.
  mirrors: []
};
