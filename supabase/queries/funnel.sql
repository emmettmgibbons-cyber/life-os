-- Landing page funnel. Paste into Supabase > SQL Editor and press Run.
-- Change the interval to look at a different window.

-- 1. Funnel: unique visitors at each step, last 30 days
with ev as (
  select * from public.analytics_events where created_at > now() - interval '30 days'
)
select step, visitors,
       round(100.0 * visitors / nullif(first_value(visitors) over (order by ord), 0), 1) as pct_of_views
from (
  select 1 as ord, 'Viewed landing page' as step, count(distinct visitor_id) as visitors from ev where name = 'landing_view'
  union all select 2, 'Clicked a join button', count(distinct visitor_id) from ev where name = 'cta_click'
  union all select 3, 'Joined the waitlist', count(distinct visitor_id) from ev where name = 'waitlist_join'
  union all select 4, 'Signed up', count(distinct visitor_id) from ev where name = 'signup'
  union all select 5, 'Started checkout', count(distinct visitor_id) from ev where name = 'checkout_started'
  union all select 6, 'Paid', count(distinct visitor_id) from ev where name = 'paid'
) f
order by ord;

-- 2. Where waitlist signups came from
-- select coalesce(utm_source, nullif(referrer, ''), 'direct') as source, count(*) as joined
-- from public.waitlist group by 1 order by 2 desc;

-- 3. What people said they would pay
-- select coalesce(would_pay, 'no answer') as would_pay, count(*) from public.waitlist group by 1 order by 2 desc;

-- 4. Everyone on the waitlist, newest first
-- select email, builds, would_pay, utm_source, created_at from public.waitlist order by created_at desc;
