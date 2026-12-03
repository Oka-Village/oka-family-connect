# Rating ও Written review — admin check-in ছাড়াই পয়েন্ট

## লক্ষ্য
সব event-এ সদস্য review দিলে Rating count ও Written reviews সাথে সাথে গোনা হবে এবং পয়েন্ট যোগ হবে, host/admin "Attended" check-in লাগবে না।

## কী বদলাবে
- **Rating:** সদস্য event শেষে নিজে "আমি ছিলাম" বলে 1–5★ দিলে পয়েন্ট পাবে (5★ = 4, 4★ = 3 … 1★ = 0)। host check-in লাগবে না।
- **Written review:** rating-এর সাথে লেখা মন্তব্য থাকলে +1 পয়েন্ট, check-in ছাড়াই।
- **অপরিবর্তিত:** Attend (4) ও Complete (4) পয়েন্টে আগের মতোই host check-in + সদস্যের নিজের confirmation লাগবে। RSVP ও Share নিয়ম একই।
- পুরোনো সব event-এর পয়েন্ট নতুন নিয়মে আবার হিসাব হবে, তাই আগের review-গুলো (যেমন "One World Family App Shaping V2."-এ Bappy-র 5★) সাথে সাথে Rating count-এ দেখাবে।

## Technical details
- নতুন migration: `public.rebuild_event_point_actions` replace করে `rating` ও `written_review` action থেকে `attended AND` শর্ত বাদ। review row শুধু `self_attended = true` হলেই rating রাখে (upsert_event_review), তাই নিজের confirmation শর্ত থাকছে।
- একই migration-এ review আছে এমন সব event-এর জন্য `rebuild_event_point_actions` loop চালানো, তারপর `sync_event_contributions()`।
- `src/test/event-points.test.ts`-এ test: check-in ছাড়া 5★ + comment → rating 4 ও written_review 1; attend/complete 0।
- `docs/event-points-guide.md`-এ নিয়ম আপডেট; AGENTS.md-এর Event Points rule আপডেট।
- Finalized monthly statement থাকলে সেগুলো বদলাবে না; শুধু provisional মাস নতুন হিসাব পাবে।
