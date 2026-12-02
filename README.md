# ফ্রি ই-কমার্স ওয়েবসাইট — সেটআপ গাইড (আনুমানিক ২০ মিনিট)

**স্ট্যাক:** Supabase (ডাটাবেস + লগইন + ছবি) + Cloudflare Pages (হোস্টিং ও ফ্রি ডোমেইন)। সব ফ্রি।

## ধাপ ১: Supabase সেটআপ
1. https://supabase.com এ ফ্রি অ্যাকাউন্ট খুলুন → **New project** (নাম ও ডাটাবেস পাসওয়ার্ড দিন, রিজিয়ন Singapore নিন)।
2. বাঁ মেনু **SQL Editor → New query** → `supabase-setup.sql` ফাইলের পুরো লেখা পেস্ট করে **Run** চাপুন। "Success" দেখাবে।
3. **Authentication → Users → Add user → Create new user**: আপনার ইমেইল ও শক্ত পাসওয়ার্ড দিন, **Auto Confirm User** টিক দিন।
4. **Authentication → Sign In / Providers** (বা Settings) এ গিয়ে **"Allow new users to sign up"** বন্ধ (OFF) করুন। এতে কেউ নতুন অ্যাকাউন্টও খুলতে পারবে না।
5. আবার SQL Editor এ এই লাইনটা (নিজের ইমেইল বসিয়ে) চালান। এটাই আপনাকে অ্যাডমিন বানায়:
   ```sql
   insert into admins (user_id) select id from auth.users where email = 'আপনার@ইমেইল.com';
   ```
6. **Project Settings → API** থেকে **Project URL** ও **anon public key** কপি করুন।

## ধাপ ২: config.js ঠিক করুন
`config.js` খুলে `SUPABASE_URL` ও `SUPABASE_ANON_KEY` বসান। `SHOP_NAME` ও `WHATSAPP` নম্বরও বদলান।
(anon key পাবলিক থাকলে সমস্যা নেই, সিকিউরিটি ডাটাবেসের নিয়মে আছে। কিন্তু **service_role key** কখনো এখানে দেবেন না।)

## ধাপ ৩: অনলাইনে দিন (Cloudflare Pages, ফ্রি)
1. https://dash.cloudflare.com এ ফ্রি অ্যাকাউন্ট → **Workers & Pages → Create → Pages → Upload assets**।
2. প্রজেক্টের নাম দিন (যেমন `myshop`), এই ফোল্ডারের সব ফাইল আপলোড করুন → **Deploy**।
3. সাইট পাবেন `https://myshop.pages.dev` ঠিকানায়। অ্যাডমিন প্যানেল: `https://myshop.pages.dev/admin.html`
   (বিকল্প: Netlify Drop বা Vercel, একই ভাবে হয়।)

## ধাপ ৪: গুগলে আনা
1. `robots.txt` ও `sitemap.xml` এ `YOUR-SITE.pages.dev` এর জায়গায় আপনার আসল ঠিকানা বসান, `index.html` এর `<title>` ও description নিজের শপের নামে বদলান, তারপর আবার আপলোড করুন।
2. https://search.google.com/search-console এ সাইট যোগ করে sitemap জমা দিন। গুগলে আসতে কয়েক দিন থেকে কয়েক সপ্তাহ লাগে।

## প্রতিদিনের কাজ
`/admin.html` এ ইমেইল-পাসওয়ার্ড দিয়ে ঢুকুন → প্রোডাক্ট যোগ/এডিট/ডিলিট, ছবি আপলোড, অর্ডারের স্ট্যাটাস বদলানো, কাস্টমারের লিস্ট দেখা।

## জেনে রাখুন
- ডেলিভারি চার্জ (ঢাকায় ৭০, বাইরে ১২০) বদলাতে `supabase-setup.sql` এর `ship :=` লাইন দেখুন। বদলালে ফাংশনটা আবার Run করুন, আর `app.js` এর `shipFee` ও বদলান।
- অর্ডার দিলে স্টক নিজে কমে। অর্ডার বাতিল করলে স্টক হাতে বাড়াতে হবে।
- ফ্রি Supabase প্রজেক্ট ৭ দিন কেউ না ঢুকলে পজ হয়ে যেতে পারে। নিয়মিত ভিজিট থাকলে সমস্যা নেই, না হলে ড্যাশবোর্ড থেকে Restore করা যায়।
- নিজের `.com` ডোমেইন পরে কিনে Cloudflare Pages এ **Custom domains** থেকে যোগ করতে পারবেন।
- অনলাইন পেমেন্ট (bKash ইত্যাদি) এখন নেই, শুধু ক্যাশ অন ডেলিভারি। পরে যোগ করা যাবে।
