// Local demo build is permitted, but Cloudflare Pages always requires public config.
if (process.argv.includes('--if-cloudflare') && process.env.CF_PAGES !== '1') process.exit(0);
const url=process.env.VITE_SUPABASE_URL,key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.VITE_SUPABASE_ANON_KEY;
if(!url||!key){console.error('Set VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di Cloudflare sebelum build produksi.');process.exit(1);}
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)){console.error('Gunakan URL proyek Supabase HTTPS standar, tanpa garis miring akhir.');process.exit(1);}
if(key.startsWith('sb_secret_')){console.error('Secret key dilarang di frontend.');process.exit(1);}
if(!key.startsWith('sb_publishable_')){try{if(JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role!=='anon')throw 0}catch{console.error('Hanya publishable key atau legacy anon key untuk frontend.');process.exit(1)}}
console.log('Konfigurasi public build diterima.');
