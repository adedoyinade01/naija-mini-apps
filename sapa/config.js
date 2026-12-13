// Detty Forecast settings (the app used to be called Sapa Forecast).
// The backend is optional: paste your Supabase Project URL and publishable key (starts with sb_publishable_)
// after running supabase/schema.sql. That switches on saved plans, the live ticker, "You vs Lagos" and the
// admin dashboard at dettyforecast.pages.dev/admin/. Leave them blank and the app works the same, just offline.
// Never put the secret or service_role key here: this file is public.
window.SAPA_CONFIG = {
  supabaseUrl: 'https://sicjvynyxyaeftburqar.supabase.co',
  supabaseKey: 'sb_publishable_MTNw8nDZsEz2NfRnJNnTnA_b6LyHYJK',

  // The public link. Share links, cards and previews always use it, and the old GitHub address forwards here,
  // so nobody sees the GitHub username.
  siteUrl: 'https://dettyforecast.pages.dev/',
  displayUrl: 'dettyforecast.pages.dev',
  handle: '@Aded0yin_',
  creator: 'Adedoyin',
  creatorUrl: 'https://x.com/Aded0yin_',
  homeUrl: '', // a "more apps" link at the bottom; empty keeps the GitHub page out of sight

  // Your own domains, if you ever add one (the site detection in the stats counts them as "custom").
  mirrors: []
};
