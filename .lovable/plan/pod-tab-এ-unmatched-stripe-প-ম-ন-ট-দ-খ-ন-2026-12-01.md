# Pod tab-এ Unmatched Stripe পেমেন্ট দেখানো

## লক্ষ্য
Admin-এর Pod tab-এ Stripe-এর যেসব Pod পেমেন্ট কোনো মেম্বারের সাথে মেলেনি (যেমন ১৪ নভেম্বরের ২টি $175), সেগুলো "Unmatched" লেবেলে দেখাবে। তাতে Pod tab-এর মোট Stripe-এর সাথে মিলবে। কোনো পেমেন্ট কারো নামে বসানো হবে না।

## ধাপ
1. Stripe থেকে Pod পেমেন্টগুলো পড়ে ডাটাবেজের payments-এর সাথে মেলানো (শুধু admin, server-এ)।
2. যেগুলো ডাটাবেজে নেই, সেগুলো আলাদা "Unmatched" সারি হিসেবে তালিকায় দেখানো: তারিখ, পরিমাণ, Stripe product নাম, মেম্বারের জায়গায় "Unmatched"।
3. Pod tab-এর উপরে মোট: Matched + Unmatched = Stripe মোট।
4. Eligible revenue / facilitator pool / My Earnings — কোনো হিসাব বদলাবে না; শুধু দেখানো হবে।
5. Browser-এ admin হিসেবে চেক: ৫টি পেমেন্ট দেখাবে (২টি Unmatched)।

## Technical details
- নতুন admin-only server function (staff role যাচাই) যা Stripe charges/checkout sessions পড়ে, product নাম "Pod" থাকা পেমেন্ট filter করে, payment_intent দিয়ে payments টেবিলের সাথে মেলায়।
- ফলাফল ৫ মিনিট cache, রিকনসিলিয়েশনের বিদ্যমান throttle নিয়ম মেনে।
- ডাটাবেজে কোনো row লেখা হবে না; reconcile.ts-এর "never assign by guess" নিয়ম অপরিবর্তিত।
- open-accounting-pod.tsx-এ Unmatched সারি ও লেবেল যোগ।
