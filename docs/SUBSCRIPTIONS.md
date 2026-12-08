# Selling Life OS as a monthly subscription

Anyone can now create an account. After signing up they see a paywall with one monthly plan and a free trial (7 days by default, once per account). They pay through Stripe Checkout, manage their card or cancel in the Stripe Customer Portal, and Stripe tells the app about every change through a webhook. Your own account (`OWNER_EMAIL`) never pays.

The AI sales coach is not part of the subscription: only your account can use it, so subscribers never cost you AI money. The Code page (sales funnel, coach, source viewer) is hidden from subscribers.

## Set it up (about 20 minutes)

Do these in order. Nothing changes for subscribers until step 5.

1. **Database.** In Supabase, SQL Editor, New query: paste `supabase/migrations/2026-12-09_subscriptions.sql` and Run. It adds `billing`, a shared `market_cache` for stock prices, a `price_lookups` counter, and makes AI usage server-only. It drops the old per-user `price_cache` (prices are fetched again on the next visit).
2. **Supabase secret key.** Supabase, Project Settings, API Keys, create a secret key (`sb_secret_…`). Add it in Vercel as `SUPABASE_SECRET_KEY` (server only, never `VITE_` or `NEXT_PUBLIC_`).
3. **Sign-ups.** Supabase, Authentication, Sign In / Providers: make sure "Allow new users to sign up" is on. Keep "Confirm email" on. Under URL Configuration set the Site URL to your live address so the confirmation link comes back to the app. Supabase's built-in email sender is limited to a few emails an hour; before launching, connect your own SMTP (for example Resend) under Authentication, Emails.
4. **Stripe.** Start in a Stripe sandbox, then repeat in live mode.
   - Product catalog, Add product: "Life OS", recurring, monthly, your price (I suggested $9 a month; it is your call). Copy the price id (`price_…`) into Vercel as `STRIPE_PRICE_ID`.
   - Developers, API keys: create a restricted key with write access to Customers, Checkout Sessions, Customer portal and Subscriptions, and read access to Prices, Charges, Invoices and Invoice payments. Add it as `STRIPE_SECRET_KEY`.
   - Settings, Billing, Customer portal: turn it on, allow cancelling and updating payment methods.
   - Developers, Webhooks, Add destination: URL `https://YOUR-SITE/api/stripe-webhook`, events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `charge.dispute.created`, `charge.refunded`, `radar.early_fraud_warning.created`. Copy its signing secret (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`.
   - Optional: `STRIPE_TRIAL_DAYS` (default 7) and `APP_URL` (your site's address).
5. **Make sure `OWNER_EMAIL` is still set** to your sign-in email, then redeploy. Under Manage data, the "Subscriptions (owner only)" section shows a green dot for each key.
6. **Test** with a second email: sign up, confirm, Start free trial, pay with card `4242 4242 4242 4242`, any future date and CVC. You land back in the app unlocked. Manage data, Manage billing, cancel: access stays until the period ends.

Disputes, refunds and early fraud warnings are logged by the webhook (Vercel logs) and the subscription is re-synced; act on them in the Stripe Dashboard.

Sales tax: if you sell to US states or EU customers, look at Stripe Tax (https://docs.stripe.com/billing/taxes/collect-taxes) before going live. It is not turned on here.

## Stock price limits

Prices come from Twelve Data's free plan: 800 lookups a day for the whole app. Prices are now cached once per ticker for everyone, and each subscriber is limited (defaults, all guesses): 10 tickers with live prices, 120 lookups a day, and the whole app stops at 760 a day and shows the last known prices marked "delayed". Your account has no per-user limit. These hold a handful of active users; past roughly 10 to 20 daily users you will need a paid Twelve Data plan, then raise `PRICE_MAX_TICKERS`, `PRICE_USER_DAILY_LOOKUPS` and `PRICE_APP_DAILY_LOOKUPS`.

## Known gaps

- The paywall is enforced on the server for stock prices and in the app for everything else. Someone without a plan could still save their own holdings and income directly through Supabase's API, which costs you nothing.
- There is no landing page yet: the sign-in screen is the front door. `#signup` at the end of the address opens straight on "Create account".
