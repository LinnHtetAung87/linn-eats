'use strict';
/* Linn Eats frontend. Talks to /api/delivery; when the API reports
   configured:false (no DATABASE_URL yet) or is unreachable, everything runs
   on the bundled seed data below + localStorage, so the UI is fully
   demoable. All user/DB text is rendered with textContent / DOM nodes. */

/* ================= i18n (EN / မြန်မာ) ================= */
const I18N = {
  en: {
    heroTitle: 'Hungry? Food at your door, fast.',
    heroSub: 'Order from local favourites — use WELCOME10 for 10% off or FREEDEL for free delivery.',
    searchPh: 'Search restaurants or dishes…', cuisine: 'Cuisine', maxFee: 'Max delivery fee',
    minRating: 'Min rating', vegOptions: 'Has veg options', favOnly: 'Favourites only',
    restaurants: 'Restaurants near you', noResults: 'No restaurants match your search.',
    back: 'Back', chatRestaurant: 'Chat with restaurant', menu: 'Menu', reviews: 'Reviews',
    writeReview: 'Write a review', yourName: 'Your name', rating: 'Rating',
    reviewPh: 'How was the food?', postReview: 'Post review',
    yourCart: 'Your cart', cartEmpty: 'Your cart is empty — add something tasty from the home page.',
    clearCart: 'Clear cart', promo: 'Promo code', apply: 'Apply', distance: 'Delivery distance',
    subtotal: 'Subtotal', discount: 'Discount', deliveryFee: 'Delivery fee', total: 'Total',
    pointsEarn: "Loyalty points you'll earn", checkout: 'Checkout', fullName: 'Full name',
    phone: 'Phone number', address: 'Delivery address', payment: 'Payment',
    payCard: 'Demo card', payCash: 'Cash on delivery', payStripe: 'Stripe test checkout', schedule: 'Schedule for later',
    placeOrder: 'Place order', tracking: 'Order tracking', stPlaced: 'Placed',
    stPreparing: 'Preparing', stOnWay: 'On the way', stDelivered: 'Delivered',
    chatRider: 'Chat with rider', simulate: 'Simulate next step ▶',
    noActiveOrder: 'No active order yet.', orderHistory: 'Order history', noOrders: 'No past orders.',
    more: 'More', loyalty: 'Loyalty points', loyaltyHint: 'Earn 1 point per £1 spent on every order.',
    admin: 'Admin panel', riderView: 'Rider view', favourites: 'Favourites',
    noFavs: 'No favourites yet — tap ♡ on a restaurant.', notifications: 'Notifications',
    noNotifs: 'No notifications.', adminPassPh: 'Admin password', unlock: 'Unlock',
    refresh: 'Refresh', analytics: 'Analytics', salesByDay: 'Sales by day (14 days)',
    salesByRest: 'Sales by restaurant', orders: 'Orders', restaurantCrud: 'Add / edit restaurant',
    restNamePh: 'Name', mins: 'Mins', fee: 'Fee £', description: 'Description',
    isOpen: 'Open for orders', saveRestaurant: 'Save restaurant', clearForm: 'Clear form',
    allRestaurants: 'All restaurants', menuCrud: 'Add / edit menu item', restaurant: 'Restaurant',
    itemNamePh: 'Item name', price: 'Price £', vegetarian: 'Vegetarian', available: 'Available',
    saveItem: 'Save item', allMenuItems: 'All menu items', riderNamePh: 'Your rider name',
    loadOrders: 'Load orders', noRiderOrders: 'No ready / on-the-way orders right now.',
    chatPh: 'Type a message…', send: 'Send', chat: 'Chat', customer: 'Customer', you: 'You',
    home: 'Home', cart: 'Cart',
    footerNote: 'Made with ❤️',
    account: 'Account', login: 'Log in', register: 'Register', logout: 'Log out',
    password: 'Password', saveProfile: 'Save profile', myOrders: 'My orders',
    accountHint: 'Log in to save your profile, see your orders and keep loyalty points on the server. Guest checkout still works.',
    ownerPanel: 'Restaurant owner panel',
    ownerHint: 'Demo owner logins (password owner123):',
    deliveryLocation: 'Delivery location',
    locationHint: 'Tap the map to drop your pin, or enter a London postcode area (e.g. SE10, E15, SW4).',
    usePostcode: 'Use postcode',
    notificationQueues: 'Email / SMS queues',
    queuesNote: 'Queued only — no mail/SMS provider configured yet, so nothing has been sent.',
    apiLog: 'API Log',
    apiLogHint: 'Frontend: every API call from this browser (latest 200). Server: every API call stored in the database (latest 200, admin password required). Passwords and tokens are redacted in both.',
    frontendLog: 'Frontend', serverLog: 'Server',
    loadServerLog: 'Load server log',
    serverLogPasswordHint: 'Enter the admin password to load the server log.',
    serverLogStoredHint: 'Using the stored admin password. Press Load to refresh the server log.',
    serverLogLoaded: 'Server log loaded.',
    apiLogSearchPh: 'Search action, status or JSON…', all: 'All', errors: 'Errors', ok: 'OK',
    copy: 'Copy', copied: 'Copied', exportJson: 'Export JSON', clearLog: 'Clear log',
    noApiLogs: 'No API calls match.', request: 'Request', response: 'Response', entries: 'entries',
    emailForConfirmation: 'Email for order confirmation (optional)',
    stripeNoteOn: 'Stripe test mode is on — you will be redirected to Stripe Checkout. Test card 4242 4242 4242 4242, no real money.',
    stripeNoteOff: 'Stripe is not configured yet — choosing it falls back to demo payment, no real money.',
    stripeRedirect: 'Redirecting to Stripe Checkout…',
    stripeSuccess: 'Stripe test payment confirmed 🎉',
    stripeCancelled: 'Stripe checkout cancelled — order cancelled, no payment taken.',
    stripeVerifyFailed: 'Could not verify Stripe payment yet — check order status in a moment.',
    paymentStatus: 'Payment', emailStatus: 'Email',
    payPending: 'awaiting payment', payPaid: 'paid (Stripe test)',
    payDemoPaid: 'demo paid', payCashStatus: 'cash on delivery',
    payCancelled: 'payment cancelled', payFailed: 'payment failed',
    emailSent: 'confirmation sent', emailQueued: 'confirmation queued',
    emailNone: 'no email', queuesNoteOn: 'Resend is configured — confirmation emails are sent for real (rows marked sent). SMS is still queue-only.',
    popular: 'Popular dishes', popularHint: 'Best sellers from real orders — tap to open the restaurant.',
    allergens: 'Allergens', calories: 'kcal', cancelOrder: 'Cancel order',
    tipRider: 'Tip rider (demo)', tipHint: 'Demo tip only — no real money moves.',
    promoCrud: 'Promo codes', savePromo: 'Save promo', promoPercent: '% off',
    promoFreeDel: 'Free delivery', promoActive: 'Active', allergensPh: 'Allergens e.g. gluten, milk, egg',
    caloriesPh: 'Calories (kcal)', sold: 'sold',
    mealPlanner: 'Meal planner (demo)', mealPlannerHint: 'Combos within your budget from current menus. Demo estimate — no order is placed.',
    budget: 'Budget £', people: 'People', vegOnlyShort: 'Veg only', planMeals: 'Plan meals',
    etaTitle: 'Delivery ETA estimate (demo)', distanceKm: 'Distance km', items: 'Items', peakTime: 'Peak time', estimate: 'Estimate',
    exportCsv: 'Export orders CSV (admin, no customer details)', noMealPlan: 'No combo fits that budget — try a bigger budget.',
    perPerson: 'per person', inclDelivery: 'incl. delivery', prep: 'prep', travel: 'travel',
    groupSplit: 'Group bill split (demo)', splitBill: 'Split bill', orderBy: 'Order-by planner (demo)',
    desiredTime: 'Want it at', planOrderBy: 'Plan order time', each: 'each',
    restaurantOpenAdmin: 'Open / close restaurant (admin)', restaurantId: 'Restaurant id',
    isOpen: 'Open for orders', saveOpenState: 'Save open/closed',
    dietary: 'Dietary dish search (demo)', avoidAllergens: 'Avoid allergens', maxCalories: 'Max kcal',
    searchDishes: 'Search dishes', ranking: 'Restaurant ranking (demo)', rankBtn: 'Rank restaurants',
    loyaltyValue: 'Loyalty value (demo)', points: 'Points', checkValue: 'Check value',
    noDishes: 'No dishes match — allergen/calorie data may be missing; check with the restaurant.',
  },
  my: {
    heroTitle: 'ဗိုက်ဆာနေလား? အစားအစာ အိမ်အရောက် မြန်မြန်ပို့ပေးမယ်။',
    heroSub: 'အနီးအနားက ဆိုင်တွေက မှာပါ — WELCOME10 နဲ့ ၁၀% လျှော့၊ FREEDEL နဲ့ ပို့ခ အခမဲ့။',
    searchPh: 'ဆိုင် သို့မဟုတ် ဟင်းလျာ ရှာပါ…', cuisine: 'အစားအစာ အမျိုးအစား', maxFee: 'အများဆုံး ပို့ခ',
    minRating: 'အနည်းဆုံး အဆင့်', vegOptions: 'သက်သတ်လွတ် ရှိသည်', favOnly: 'အကြိုက်ဆုံးများသာ',
    restaurants: 'အနီးအနားက ဆိုင်များ', noResults: 'ကိုက်ညီတဲ့ ဆိုင် မရှိပါ။',
    back: 'နောက်သို့', chatRestaurant: 'ဆိုင်နှင့် စကားပြောရန်', menu: 'မီနူး', reviews: 'သုံးသပ်ချက်များ',
    writeReview: 'သုံးသပ်ချက် ရေးရန်', yourName: 'သင့်နာမည်', rating: 'အဆင့်',
    reviewPh: 'အစားအစာ ဘယ်လိုနေလဲ?', postReview: 'တင်ရန်',
    yourCart: 'သင့်ခြင်းတောင်း', cartEmpty: 'ခြင်းတောင်း ဗလာဖြစ်နေပါတယ် — ပင်မစာမျက်နှာက ထည့်ပါ။',
    clearCart: 'ခြင်းရှင်းရန်', promo: 'ပရိုမိုကုဒ်', apply: 'သုံးရန်', distance: 'ပို့ဆောင်မည့် အကွာအဝေး',
    subtotal: 'စုစုပေါင်း (ပို့ခမပါ)', discount: 'လျှော့စျေး', deliveryFee: 'ပို့ခ', total: 'စုစုပေါင်း',
    pointsEarn: 'ရမည့် အမှတ်များ', checkout: 'ငွေရှင်းရန်', fullName: 'အမည်အပြည့်အစုံ',
    phone: 'ဖုန်းနံပါတ်', address: 'ပို့ဆောင်မည့် လိပ်စာ', payment: 'ငွေပေးချေမှု',
    payCard: 'ဒီမို ကတ်', payCash: 'အိမ်ရောက်မှ ငွေသား', payStripe: 'Stripe test checkout', schedule: 'နောက်မှ ပို့ရန် စီစဉ်မည်',
    placeOrder: 'မှာယူရန်', tracking: 'မှာယူမှု ခြေရာခံရန်', stPlaced: 'မှာပြီး',
    stPreparing: 'ပြင်ဆင်နေသည်', stOnWay: 'လမ်းပေါ်မှာ', stDelivered: 'ရောက်ပြီး',
    chatRider: 'ပို့သူနှင့် စကားပြောရန်', simulate: 'နောက်တစ်ဆင့် စမ်းရန် ▶',
    noActiveOrder: 'လက်ရှိ မှာယူမှု မရှိသေးပါ။', orderHistory: 'မှာယူမှု မှတ်တမ်း', noOrders: 'အရင် မှာယူမှု မရှိပါ။',
    more: 'နောက်ထပ်', loyalty: 'အမှတ်များ', loyaltyHint: '£1 သုံးတိုင်း အမှတ် ၁ မှတ် ရပါမယ်။',
    admin: 'စီမံခန့်ခွဲမှု', riderView: 'ပို့သူ မြင်ကွင်း', favourites: 'အကြိုက်ဆုံးများ',
    noFavs: 'အကြိုက်ဆုံး မရှိသေးပါ — ဆိုင်မှာ ♡ နှိပ်ပါ။', notifications: 'အသိပေးချက်များ',
    noNotifs: 'အသိပေးချက် မရှိပါ။', adminPassPh: 'စီမံသူ စကားဝှက်', unlock: 'ဖွင့်ရန်',
    refresh: 'ပြန်ဖွင့်ရန်', analytics: 'စာရင်းအင်း', salesByDay: 'နေ့အလိုက် ရောင်းအား (၁၄ ရက်)',
    salesByRest: 'ဆိုင်အလိုက် ရောင်းအား', orders: 'မှာယူမှုများ', restaurantCrud: 'ဆိုင် ထည့်/ပြင်',
    restNamePh: 'အမည်', mins: 'မိနစ်', fee: 'ပို့ခ £', description: 'ဖော်ပြချက်',
    isOpen: 'မှာယူနိုင်သည်', saveRestaurant: 'ဆိုင် သိမ်းရန်', clearForm: 'ဖောင် ရှင်းရန်',
    allRestaurants: 'ဆိုင်အားလုံး', menuCrud: 'မီနူးပစ္စည်း ထည့်/ပြင်', restaurant: 'ဆိုင်',
    itemNamePh: 'ပစ္စည်းအမည်', price: 'စျေးနှုန်း £', vegetarian: 'သက်သတ်လွတ်', available: 'ရနိုင်သည်',
    saveItem: 'ပစ္စည်း သိမ်းရန်', allMenuItems: 'မီနူးပစ္စည်းအားလုံး', riderNamePh: 'ပို့သူ အမည်',
    loadOrders: 'မှာယူမှုများ ဖွင့်ရန်', noRiderOrders: 'အဆင်သင့်/လမ်းပေါ်က မှာယူမှု မရှိပါ။',
    chatPh: 'စာရိုက်ပါ…', send: 'ပို့ရန်', chat: 'စကားပြောရန်', customer: 'ဝယ်သူ', you: 'သင်',
    home: 'ပင်မ', cart: 'ခြင်းတောင်း',
    footerNote: '❤️ နဲ့ လုပ်ထားပါတယ်',
    account: 'အကောင့်', login: 'ဝင်ရန်', register: 'စာရင်းသွင်းရန်', logout: 'ထွက်ရန်',
    password: 'စကားဝှက်', saveProfile: 'ကိုယ်ရေးအချက်အလက် သိမ်းရန်', myOrders: 'ကျွန်ုပ်၏ မှာယူမှုများ',
    accountHint: 'ကိုယ်ရေးအချက်အလက်၊ မှာယူမှုများနှင့် အမှတ်များကို ဆာဗာတွင် သိမ်းရန် ဝင်ပါ။ ဧည့်သည်အဖြစ် မှာယူခြင်းလည်း ရပါတယ်။',
    ownerPanel: 'ဆိုင်ရှင် panel',
    ownerHint: 'ဒီမို ဆိုင်ရှင် login များ (password owner123):',
    deliveryLocation: 'ပို့ဆောင်မည့် တည်နေရာ',
    locationHint: 'မြေပုံပေါ် နှိပ်ပြီး pin ချပါ၊ သို့မဟုတ် London postcode ထည့်ပါ (ဥပမာ SE10, E15, SW4)။',
    usePostcode: 'Postcode သုံးရန်',
    notificationQueues: 'Email / SMS queue များ',
    queuesNote: 'Queue ထဲမှာပဲ ရှိပါတယ် — mail/SMS provider မချိတ်ရသေးလို့ ဘာမှ မပို့ရသေးပါ။',
    apiLog: 'API မှတ်တမ်း',
    apiLogHint: 'Frontend: ဒီ browser က API call တိုင်း (နောက်ဆုံး ၂၀၀)။ Server: database ထဲ သိမ်းထားတဲ့ API call တိုင်း (နောက်ဆုံး ၂၀၀၊ admin password လိုပါတယ်)။ နှစ်ခုလုံးမှာ password နဲ့ token တွေကို ဖျောက်ထားပါတယ်။',
    frontendLog: 'Frontend', serverLog: 'Server',
    loadServerLog: 'Server မှတ်တမ်း ဖွင့်ရန်',
    serverLogPasswordHint: 'Server မှတ်တမ်း ကြည့်ရန် admin password ထည့်ပါ။',
    serverLogStoredHint: 'သိမ်းထားတဲ့ admin password ကို သုံးပါမယ်။ Server မှတ်တမ်း ပြန်ဖွင့်ရန် Load ကို နှိပ်ပါ။',
    serverLogLoaded: 'Server မှတ်တမ်း ဖွင့်ပြီးပါပြီ။',
    apiLogSearchPh: 'Action၊ status သို့မဟုတ် JSON ရှာပါ…', all: 'အားလုံး', errors: 'အမှားများ', ok: 'OK',
    copy: 'ကူးရန်', copied: 'ကူးပြီးပါပြီ', exportJson: 'JSON ထုတ်ရန်', clearLog: 'မှတ်တမ်း ရှင်းရန်',
    noApiLogs: 'ကိုက်ညီတဲ့ API call မရှိပါ။', request: 'Request', response: 'Response', entries: 'ခု',
    emailForConfirmation: 'မှာယူမှု အတည်ပြု email (မထည့်လည်းရသည်)',
    stripeNoteOn: 'Stripe test mode ဖွင့်ထားပါတယ် — Stripe Checkout သို့ သွားပါမယ်။ Test card 4242 4242 4242 4242၊ တကယ့်ငွေ မဟုတ်ပါ။',
    stripeNoteOff: 'Stripe မချိတ်ရသေးပါ — ရွေးရင် ဒီမို ငွေပေးချေမှုသို့ ပြန်သွားပါမယ်၊ တကယ့်ငွေ မဟုတ်ပါ။',
    stripeRedirect: 'Stripe Checkout သို့ သွားနေပါတယ်…',
    stripeSuccess: 'Stripe test ငွေပေးချေမှု အတည်ပြုပြီးပါပြီ 🎉',
    stripeCancelled: 'Stripe checkout ပယ်ဖျက်ပြီးပါပြီ — မှာယူမှု ပယ်ဖျက်၊ ငွေ မယူထားပါ။',
    stripeVerifyFailed: 'Stripe ငွေပေးချေမှုကို အတည်မပြုနိုင်သေးပါ — ခဏနေမှ မှာယူမှု အခြေအနေ ပြန်စစ်ပါ။',
    paymentStatus: 'ငွေပေးချေမှု', emailStatus: 'Email',
    payPending: 'ငွေပေးရန် စောင့်နေသည်', payPaid: 'ပေးပြီး (Stripe test)',
    payDemoPaid: 'ဒီမို ပေးပြီး', payCashStatus: 'အိမ်ရောက်မှ ငွေသား',
    payCancelled: 'ငွေပေးချေမှု ပယ်ဖျက်', payFailed: 'ငွေပေးချေမှု မအောင်မြင်',
    emailSent: 'အတည်ပြု email ပို့ပြီး', emailQueued: 'အတည်ပြု email queue ထဲမှာ',
    emailNone: 'email မရှိ', queuesNoteOn: 'Resend ချိတ်ထားပါတယ် — အတည်ပြု email တွေ တကယ် ပို့ပါတယ် (sent လို့ ပြထားတဲ့ row များ)။ SMS ကတော့ queue ပဲ ရှိသေးပါတယ်။',
    popular: 'လူကြိုက်များသော ဟင်းလျာများ', popularHint: 'တကယ့် မှာယူမှုများမှ အရောင်းရဆုံးများ — ဆိုင်ဖွင့်ရန် နှိပ်ပါ။',
    allergens: 'ဓာတ်မတည့်ပစ္စည်းများ', calories: 'kcal', cancelOrder: 'မှာယူမှု ပယ်ဖျက်ရန်',
    tipRider: 'ပို့သူကို tip ပေးရန် (ဒီမို)', tipHint: 'ဒီမို tip သာ — တကယ့်ငွေ မရွေ့ပါ။',
    promoCrud: 'ပရိုမိုကုဒ်များ', savePromo: 'ပရိုမို သိမ်းရန်', promoPercent: '% လျှော့',
    promoFreeDel: 'ပို့ခ အခမဲ့', promoActive: 'အသုံးပြုနိုင်', allergensPh: 'ဓာတ်မတည့်ပစ္စည်း ဥပမာ gluten, milk, egg',
    caloriesPh: 'ကယ်လိုရီ (kcal)', sold: 'ရောင်းပြီး',
    mealPlanner: 'အစားအစာ စီစဉ်မှု (demo)', mealPlannerHint: 'လက်ရှိ မီနူးများမှ ဘတ်ဂျက်အတွင်း combo များ။ Demo ခန့်မှန်းချက် — မှာယူမှု မလုပ်ပါ။',
    budget: 'ဘတ်ဂျက် £', people: 'လူဦးရေ', vegOnlyShort: 'သက်သတ်လွတ်သာ', planMeals: 'စီစဉ်ရန်',
    etaTitle: 'ပို့ဆောင်ချိန် ခန့်မှန်းချက် (demo)', distanceKm: 'အကွာအဝေး km', items: 'ပစ္စည်းများ', peakTime: 'အလုပ်များချိန်', estimate: 'ခန့်မှန်းရန်',
    exportCsv: 'Orders CSV ထုတ်ရန် (admin, ဝယ်သူအချက်အလက် မပါ)', noMealPlan: 'ထိုဘတ်ဂျက်နှင့် ကိုက်ညီသော combo မရှိပါ — ဘတ်ဂျက် တိုးကြည့်ပါ။',
    perPerson: 'တစ်ဦးလျှင်', inclDelivery: 'ပို့ခအပါ', prep: 'ပြင်ဆင်', travel: 'ခရီး',
    groupSplit: 'အဖွဲ့လိုက် ငွေခွဲရန် (demo)', splitBill: 'ငွေခွဲရန်', orderBy: 'မှာရမည့်အချိန် စီစဉ်မှု (demo)',
    desiredTime: 'လိုချင်သောအချိန်', planOrderBy: 'အချိန် စီစဉ်ရန်', each: 'တစ်ဦးစီ',
    restaurantOpenAdmin: 'ဆိုင် ဖွင့် / ပိတ် (admin)', restaurantId: 'ဆိုင် id',
    isOpen: 'မှာယူရန် ဖွင့်ထားသည်', saveOpenState: 'ဖွင့်/ပိတ် သိမ်းရန်',
    dietary: 'အစားအသောက် ကန့်သတ်ချက် ရှာရန် (demo)', avoidAllergens: 'ရှောင်ရမည့် allergen', maxCalories: 'အများဆုံး kcal',
    searchDishes: 'ဟင်းလျာ ရှာရန်', ranking: 'ဆိုင် အဆင့်သတ်မှတ်ချက် (demo)', rankBtn: 'အဆင့် သတ်မှတ်ရန်',
    loyaltyValue: 'အမှတ် တန်ဖိုး (demo)', points: 'အမှတ်များ', checkValue: 'တန်ဖိုး စစ်ရန်',
    noDishes: 'ကိုက်ညီသော ဟင်းလျာ မရှိပါ — allergen/kcal အချက်အလက် မရှိနိုင်ပါ၊ ဆိုင်ကို မေးပါ။',
  },
};

/* ================= Bundled seed (offline/demo fallback) ================= */
function seedMenu(rid, rows) {
  return rows.map((m, i) => ({
    id: rid * 100 + i + 1, restaurant_id: rid, name: m[0], description: m[1],
    price: m[2], category: m[3], emoji: m[4], is_veg: m[5], available: true,
  }));
}
const SEED_RESTAURANTS = [
  { id: 1, name: 'Shwe Myanmar Kitchen', slug: 'shwe-myanmar-kitchen', area: 'Stratford, East London', lat: 51.5416, lng: -0.0033, cuisine: 'Burmese', rating: 4.9, delivery_mins: 25, delivery_fee: 1.49, emoji: '🍜', gradient: 'linear-gradient(135deg,#f59e0b,#dc2626)', description: 'Mohinga, tea leaf salad and Shan noodles, just like home.', is_open: true,
    menu: seedMenu(1, [['Mohinga', 'Catfish rice-noodle soup with banana stem and crispy fritters', 9.50, 'Mains', '🍜', false], ['Tea Leaf Salad (Laphet Thoke)', 'Fermented tea leaves, crunchy beans, tomato and chilli', 7.50, 'Starters', '🥗', true], ['Shan Noodles', 'Rice noodles with chicken, pickled mustard greens and peanuts', 10.00, 'Mains', '🍝', false], ['Vegetable Samosas (4)', 'Crisp pastry, spiced potato and pea, tamarind dip', 5.00, 'Starters', '🥟', true], ['Falooda', 'Rose milk dessert drink with jelly, basil seeds and ice cream', 5.50, 'Desserts', '🍧', true]]) },
  { id: 2, name: 'Sakura Sushi', slug: 'sakura-sushi', area: 'Soho, Central London', lat: 51.5136, lng: -0.1365, cuisine: 'Japanese', rating: 4.8, delivery_mins: 30, delivery_fee: 2.49, emoji: '🍣', gradient: 'linear-gradient(135deg,#f472b6,#7c3aed)', description: 'Fresh nigiri, maki rolls and miso soup made to order.', is_open: true,
    menu: seedMenu(2, [['Salmon Nigiri (6 pc)', 'Fresh salmon on seasoned sushi rice', 11.00, 'Sushi', '🍣', false], ['Tuna Maki Roll (8 pc)', 'Tuna, spring onion and spicy mayo', 9.50, 'Sushi', '🍙', false], ['Vegetable Gyoza (6)', 'Pan-fried dumplings with ponzu dip', 6.50, 'Starters', '🥟', true], ['Chicken Katsu Curry', 'Panko chicken, Japanese curry and rice', 12.50, 'Mains', '🍛', false], ['Miso Soup', 'Tofu, wakame and spring onion', 3.50, 'Starters', '🍲', true]]) },
  { id: 3, name: 'Bella Italia', slug: 'bella-italia', area: 'Islington, North London', lat: 51.5362, lng: -0.1033, cuisine: 'Italian', rating: 4.7, delivery_mins: 35, delivery_fee: 1.99, emoji: '🍕', gradient: 'linear-gradient(135deg,#ef4444,#f97316)', description: 'Wood-fired pizza and hand-made pasta.', is_open: true,
    menu: seedMenu(3, [['Margherita Pizza', 'San Marzano tomato, mozzarella and basil', 10.00, 'Pizza', '🍕', true], ['Diavola Pizza', 'Spicy salami, chilli honey and mozzarella', 13.00, 'Pizza', '🌶️', false], ['Spaghetti Carbonara', 'Guanciale, pecorino, egg yolk and black pepper', 12.00, 'Pasta', '🍝', false], ['Burrata & Tomato Salad', 'Creamy burrata, heritage tomatoes, basil oil', 8.50, 'Starters', '🧀', true], ['Tiramisu', 'Espresso-soaked ladyfingers and mascarpone', 6.00, 'Desserts', '🍰', true]]) },
  { id: 4, name: 'Spice Route', slug: 'spice-route', area: 'Brick Lane, East London', lat: 51.5214, lng: -0.0719, cuisine: 'Indian', rating: 4.6, delivery_mins: 30, delivery_fee: 1.49, emoji: '🍛', gradient: 'linear-gradient(135deg,#b45309,#dc2626)', description: 'Curries, biryani and fresh naan from the tandoor.', is_open: true,
    menu: seedMenu(4, [['Chicken Tikka Masala', 'Charred chicken in creamy tomato-fenugreek sauce', 11.50, 'Curries', '🍛', false], ['Lamb Biryani', 'Layered basmati, saffron and raita', 13.50, 'Mains', '🍚', false], ['Paneer Butter Masala', 'Cottage cheese in rich tomato-butter sauce', 10.50, 'Curries', '🧀', true], ['Vegetable Samosas (2)', 'Spiced potato pastry with mint chutney', 4.50, 'Starters', '🥟', true], ['Garlic Naan', 'Tandoor-baked flatbread with garlic butter', 3.50, 'Sides', '🫓', true]]) },
  { id: 5, name: 'Burger Barn', slug: 'burger-barn', area: 'Camden, North London', lat: 51.539, lng: -0.1426, cuisine: 'American', rating: 4.5, delivery_mins: 20, delivery_fee: 0.99, emoji: '🍔', gradient: 'linear-gradient(135deg,#facc15,#ea580c)', description: 'Smashed burgers, loaded fries and thick shakes.', is_open: true,
    menu: seedMenu(5, [['Classic Smash Burger', 'Double smashed patties, American cheese, pickles', 10.50, 'Burgers', '🍔', false], ['BBQ Bacon Burger', 'Smoked bacon, BBQ sauce and crispy onions', 12.50, 'Burgers', '🥓', false], ['Halloumi Burger', 'Grilled halloumi, chilli jam and rocket', 10.00, 'Burgers', '🧀', true], ['Loaded Fries', 'Cheese sauce, jalapeños and spring onion', 6.00, 'Sides', '🍟', true], ['Vanilla Milkshake', 'Thick-spun with vanilla bean ice cream', 5.00, 'Drinks', '🥤', true]]) },
  { id: 6, name: 'Green Bowl', slug: 'green-bowl', area: 'Clapham, South London', lat: 51.4618, lng: -0.1384, cuisine: 'Healthy', rating: 4.7, delivery_mins: 25, delivery_fee: 1.29, emoji: '🥗', gradient: 'linear-gradient(135deg,#22c55e,#0d9488)', description: 'Buddha bowls, salads and cold-pressed juices.', is_open: true,
    menu: seedMenu(6, [['Rainbow Buddha Bowl', 'Quinoa, roast veg, chickpeas and tahini', 10.00, 'Bowls', '🥗', true], ['Grilled Salmon Bowl', 'Salmon, brown rice, edamame and miso dressing', 13.00, 'Bowls', '🐟', false], ['Caesar Salad', 'Romaine, parmesan, sourdough croutons', 8.50, 'Salads', '🥙', true], ['Green Detox Juice', 'Apple, cucumber, kale, ginger and lime', 5.50, 'Drinks', '🧃', true], ['Acai Berry Bowl', 'Acai, granola, banana and berries', 8.00, 'Desserts', '🫐', true]]) },
];
const PROMOS = {
  WELCOME10: { kind: 'percent', value: 10, description: '10% off your order' },
  FREEDEL: { kind: 'free_delivery', value: 0, description: 'Free delivery' },
};
const CANNED_REPLIES = [
  'Thanks for your message! Your food is being prepared with care. 🍳',
  'Got it! We will pass that to the kitchen right away.',
  'Your rider is on the way and will be with you soon. 🛵',
  'Thank you for ordering from us — enjoy your meal! 😊',
];
const STATUS_FLOW = ['placed', 'preparing', 'ready', 'on_the_way', 'delivered'];
const STATUS_LABELS = {
  pending_payment: '💳 Awaiting payment',
  placed: '🧾 Placed', preparing: '🍳 Preparing', ready: '🛍️ Ready',
  on_the_way: '🛵 On the way', delivered: '😋 Delivered', cancelled: '✕ Cancelled',
};

/* ================= Pure logic (unit-testable in Node) ================= */
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function deliveryFeeFor(baseFee, distanceKm) {
  const d = Number(distanceKm) || 0;
  let extra = 0;
  if (d > 10) extra = 4.50; else if (d > 5) extra = 2.50; else if (d > 2) extra = 1.00;
  return round2((Number(baseFee) || 0) + extra);
}
function applyPromoCalc(subtotal, fee, promoCode) {
  const promo = promoCode ? PROMOS[String(promoCode).trim().toUpperCase()] : null;
  let discount = 0; let finalFee = fee;
  if (promo && promo.kind === 'percent') discount = round2(subtotal * promo.value / 100);
  if (promo && promo.kind === 'free_delivery') finalFee = 0;
  return {
    valid: !promoCode || !!promo, discount, delivery_fee: round2(finalFee),
    total: round2(subtotal - discount + finalFee),
  };
}
/* cart = {restaurantId, items: {menuItemId: qty}} — single-restaurant rule. */
function cartAdd(cart, restaurantId, menuItemId) {
  if (cart.restaurantId && cart.restaurantId !== restaurantId
      && Object.keys(cart.items).length > 0) {
    return { ok: false, error: 'different_restaurant' };
  }
  cart.restaurantId = restaurantId;
  cart.items[menuItemId] = (cart.items[menuItemId] || 0) + 1;
  return { ok: true };
}
function cartSetQty(cart, menuItemId, qty) {
  if (qty <= 0) delete cart.items[menuItemId];
  else cart.items[menuItemId] = qty;
  if (Object.keys(cart.items).length === 0) cart.restaurantId = null;
  return cart;
}
function cartTotals(cart, restaurant, promoCode, distanceKm) {
  const menuById = new Map((restaurant ? restaurant.menu : []).map((m) => [String(m.id), m]));
  let subtotal = 0; let count = 0;
  const lines = [];
  for (const [mid, qty] of Object.entries(cart.items)) {
    const item = menuById.get(String(mid));
    if (!item) continue;
    subtotal += item.price * qty; count += qty;
    lines.push({ menu_item_id: item.id, name: item.name, price: item.price, qty, emoji: item.emoji });
  }
  subtotal = round2(subtotal);
  const baseFee = restaurant ? deliveryFeeFor(restaurant.delivery_fee, distanceKm) : 0;
  const priced = applyPromoCalc(subtotal, count ? baseFee : 0, promoCode);
  return {
    lines, count, subtotal, discount: priced.discount,
    delivery_fee: priced.delivery_fee, total: priced.total,
    points: Math.floor(priced.total), promoValid: priced.valid,
  };
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { round2, deliveryFeeFor, applyPromoCalc, cartAdd, cartSetQty, cartTotals, SEED_RESTAURANTS, PROMOS };
}

/* ================= Browser app ================= */
if (typeof document !== 'undefined') {
const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('le_' + key); return v ? JSON.parse(v) : fallback; }
    catch (_) { return fallback; }
  },
  set(key, value) { try { localStorage.setItem('le_' + key, JSON.stringify(value)); } catch (_) {} },
};

const state = {
  lang: store.get('lang', 'en'),
  dark: store.get('dark', false),
  configured: false,          // true once API returns real DB data
  restaurants: [],
  currentRestaurantId: null,
  cart: store.get('cart', { restaurantId: null, items: {} }),
  promo: store.get('promo', ''),
  favourites: new Set(store.get('favourites', [])),
  loyalty: store.get('loyalty', 0),
  orders: store.get('orders', []),           // local history (incl. DB orders placed here)
  notifications: store.get('notifications', []),
  reviewsLocal: store.get('reviews', {}),    // {restaurantId: [review]}
  messagesLocal: store.get('messages', {}),  // {threadKey: [msg]}
  trackingId: store.get('trackingId', null),
  chat: null, // {orderId, restaurantId, title, asSender, admin}
  chatPollTimer: null,
  adminUnlocked: false,
  mapProgress: 0,
  user: store.get('user', null),
  token: store.get('token', ''),
  customerLoc: store.get('customerLoc', { lat: 51.5074, lng: -0.1278 }),
  ownerRestaurant: null,
  apiLog: store.get('apiLog', []),
  apiLogFilter: 'all',
  apiLogTab: 'frontend', // 'frontend' | 'server'
  serverApiLog: [],
  serverApiLogLoaded: false,
  serverApiLogMsg: '',
  integrations: { stripeConfigured: false, stripeTestMode: false, emailConfigured: false },
  popular: [],
  adminPromos: [],
};
const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
const money = (n) => '£' + (Number(n) || 0).toFixed(2);
const restaurantById = (id) => state.restaurants.find((r) => String(r.id) === String(id));
const trackingOrder = () => state.orders.find((o) => String(o.id) === String(state.trackingId));
function paymentLabel(order) {
  const byStatus = {
    pending: t('payPending'), paid: t('payPaid'), demo_paid: t('payDemoPaid'),
    cash_on_delivery: t('payCashStatus'), cancelled: t('payCancelled'), failed: t('payFailed'),
  };
  const pay = byStatus[order.payment_status]
    || (order.payment_method === 'cash' ? t('payCashStatus') : t('payDemoPaid'));
  const email = order.email_status === 'sent' ? t('emailSent')
    : order.email_status === 'queued' ? t('emailQueued')
    : order.email_status === 'no_email' ? t('emailNone') : null;
  return '💳 ' + t('paymentStatus') + ': ' + pay
    + (order.payment_provider ? ' (' + order.payment_provider + ')' : '')
    + (email ? ' · 📧 ' + t('emailStatus') + ': ' + email : '');
}
function renderStripeNote() {
  const note = $('stripeNote');
  if (note) note.textContent = state.integrations.stripeConfigured ? t('stripeNoteOn') : t('stripeNoteOff');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
let toastTimer = null;
function toast(msg) {
  const box = $('toast');
  box.textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add('hidden'), 3400);
}
function adminPassword() {
  try { return sessionStorage.getItem('le_admin_pw') || ''; } catch (_) { return ''; }
}
/* ---------- API JSON log (frontend only, this browser) ---------- */
const API_LOG_LIMIT = 200;
const API_LOG_TEXT_LIMIT = 4096;
function redactForLog(value, key) {
  if (key && /pass(word)?|token|secret|authorization|api[_-]?key|card|cvv|cvc|stripe|resend|session_id|checkout_?url/i.test(key)) return '[redacted]';
  if (Array.isArray(value)) return value.map((v) => redactForLog(v, ''));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactForLog(v, k);
    return out;
  }
  return value;
}
function truncateLogText(text) {
  const str = String(text == null ? '' : text);
  return str.length > API_LOG_TEXT_LIMIT
    ? str.slice(0, API_LOG_TEXT_LIMIT) + '…[truncated]'
    : str;
}
function logApiCall(entry) {
  state.apiLog.unshift(entry);
  state.apiLog = state.apiLog.slice(0, API_LOG_LIMIT);
  store.set('apiLog', state.apiLog);
  const view = $('view-apilog');
  if (view && !view.classList.contains('hidden')) renderApiLog();
}
async function api(action, options) {
  const opts = options || {};
  const method = opts.method || 'GET';
  const started = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const entry = {
    id: 'log' + Date.now() + Math.random().toString(36).slice(2, 7),
    time: new Date().toISOString(),
    action, method,
    query: opts.qs || '',
    status: 0, ok: false, duration_ms: 0,
    request: opts.body ? redactForLog(opts.body, '') : null,
    response: '',
  };
  const headers = { 'Content-Type': 'application/json' };
  if (opts.admin) headers['x-admin-password'] = adminPassword();
  if (state.token && opts.auth !== false) headers.Authorization = 'Bearer ' + state.token;
  try {
    const res = await fetch('/api/delivery?action=' + encodeURIComponent(action) + (opts.qs || ''), {
      method,
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    let data = {};
    let parsed = true;
    try { data = text ? JSON.parse(text) : {}; } catch (_) { parsed = false; }
    entry.status = res.status;
    entry.ok = res.status >= 200 && res.status < 300;
    entry.response = truncateLogText(!text ? '' : (parsed ? JSON.stringify(redactForLog(data, '')) : text));
    return { status: res.status, data };
  } catch (err) {
    entry.status = 0;
    entry.ok = false;
    entry.response = truncateLogText(JSON.stringify({ error: String((err && err.message) || err) }));
    throw err;
  } finally {
    const ended = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    entry.duration_ms = Math.max(0, Math.round(ended - started));
    logApiCall(entry);
  }
}

/* ---------- language / theme ---------- */
function applyLanguage() {
  document.documentElement.lang = state.lang === 'my' ? 'my' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = t(n.dataset.i18nPh); });
  $('langBtn').textContent = state.lang === 'my' ? 'EN' : 'မြန်မာ';
  store.set('lang', state.lang);
}
function applyTheme() {
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
  $('darkBtn').textContent = state.dark ? '☀️' : '🌙';
  store.set('dark', state.dark);
}

/* ---------- navigation ---------- */
const VIEWS = ['home', 'restaurant', 'cart', 'orders', 'more', 'admin', 'rider', 'account', 'owner', 'apilog'];
function showView(name) {
  VIEWS.forEach((v) => $('view-' + v).classList.toggle('hidden', v !== name));
  const navFor = { home: 'navHome', restaurant: 'navHome', cart: 'navCart', orders: 'navOrders', more: 'navMore', admin: 'navMore', rider: 'navMore', account: 'navMore', owner: 'navMore', apilog: 'navMore' };
  ['navHome', 'navCart', 'navOrders', 'navMore'].forEach((id) =>
    $(id).classList.toggle('active', navFor[name] === id));
  window.scrollTo({ top: 0 });
  if (name === 'cart') { renderCart(); setTimeout(initCheckoutMap, 60); }
  if (name === 'orders') { renderTracking(); renderHistory(); }
  if (name === 'more') renderMore();
  if (name === 'account') renderAccount();
  if (name === 'owner') renderOwner();
  if (name === 'apilog') renderApiLog();
}

/* ---------- notifications / loyalty ---------- */
function notify(title, body) {
  state.notifications.unshift({
    id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6),
    title, body: body || '', is_read: false, created_at: new Date().toISOString(),
  });
  state.notifications = state.notifications.slice(0, 60);
  store.set('notifications', state.notifications);
  renderNotifBadge();
}
function renderNotifBadge() {
  const unread = state.notifications.filter((n) => !n.is_read).length;
  const badge = $('notifCount');
  badge.textContent = String(unread);
  badge.classList.toggle('hidden', unread === 0);
}
function renderLoyalty() {
  $('loyaltyBadge').textContent = '⭐ ' + state.loyalty;
  $('moreLoyalty').textContent = String(state.loyalty);
  const acc = $('accountLoyalty');
  if (acc) acc.textContent = String(state.loyalty);
}
function addLoyalty(points) {
  state.loyalty += Math.max(0, Math.floor(points) || 0);
  store.set('loyalty', state.loyalty);
  renderLoyalty();
}

/* ---------- home: search / filter / restaurant cards ---------- */
function populateCuisines() {
  const select = $('cuisineFilter');
  const current = select.value;
  select.replaceChildren(el('option', '', state.lang === 'my' ? 'အားလုံး' : 'All'));
  select.firstChild.value = '';
  [...new Set(state.restaurants.map((r) => r.cuisine))].sort().forEach((c) => {
    const opt = el('option', '', c); opt.value = c; select.appendChild(opt);
  });
  select.value = current;
}
function filteredRestaurants() {
  const q = $('searchInput').value.trim().toLowerCase();
  const cuisine = $('cuisineFilter').value;
  const maxFee = $('priceFilter').value;
  const minRating = $('ratingFilter').value;
  const vegOnly = $('vegToggle').checked;
  const favOnly = $('favOnlyToggle').checked;
  return state.restaurants.filter((r) => {
    if (cuisine && r.cuisine !== cuisine) return false;
    if (maxFee && r.delivery_fee > Number(maxFee)) return false;
    if (minRating && r.rating < Number(minRating)) return false;
    if (vegOnly && !r.menu.some((m) => m.is_veg)) return false;
    if (favOnly && !state.favourites.has(r.id)) return false;
    if (q) {
      const hay = (r.name + ' ' + r.cuisine + ' ' + r.description + ' '
        + r.menu.map((m) => m.name).join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
function restaurantCard(r) {
  const card = el('article', 'rest-card');
  const visual = el('div', 'rest-visual', r.emoji || '🍽️');
  visual.style.background = r.gradient || 'linear-gradient(135deg,#f97316,#dc2626)';
  const heart = el('button', 'fav-heart', state.favourites.has(r.id) ? '❤️' : '♡');
  heart.type = 'button';
  heart.setAttribute('aria-label', 'Favourite ' + r.name);
  heart.addEventListener('click', (ev) => { ev.stopPropagation(); toggleFavourite(r.id); });
  visual.appendChild(heart);
  const body = el('div', 'rest-body');
  body.appendChild(el('h3', '', r.name));
  const meta = el('p', 'muted',
    '⭐ ' + Number(r.rating).toFixed(1) + ' · 🕐 ' + r.delivery_mins + ' min · 🛵 ' + money(r.delivery_fee));
  body.appendChild(meta);
  const chips = el('p');
  chips.appendChild(el('span', 'chip', r.cuisine));
  if (r.menu.some((m) => m.is_veg)) chips.appendChild(el('span', 'chip veg', '🌱 Veg'));
  if (r.is_open === false) chips.appendChild(el('span', 'chip closed', state.lang === 'my' ? 'ပိတ်ထားသည်' : 'Closed'));
  body.appendChild(chips);
  body.appendChild(el('p', 'muted', r.description || ''));
  card.append(visual, body);
  card.addEventListener('click', () => openRestaurant(r.id));
  return card;
}
function renderHome() {
  const list = filteredRestaurants();
  $('restaurantGrid').replaceChildren(...list.map(restaurantCard));
  $('homeEmpty').classList.toggle('hidden', list.length > 0);
}
function toggleFavourite(id) {
  if (state.favourites.has(id)) state.favourites.delete(id);
  else state.favourites.add(id);
  store.set('favourites', [...state.favourites]);
  renderHome();
  if (state.currentRestaurantId === id) renderRestaurantHead();
  renderMore();
}

/* ---------- restaurant detail / menu / reviews ---------- */
function openRestaurant(id) {
  state.currentRestaurantId = id;
  renderRestaurantHead();
  renderMenu();
  renderReviews();
  showView('restaurant');
}
function renderRestaurantHead() {
  const r = restaurantById(state.currentRestaurantId);
  if (!r) return;
  $('restHero').style.background = r.gradient || 'linear-gradient(135deg,#f97316,#dc2626)';
  $('restEmoji').textContent = r.emoji || '🍽️';
  $('restName').textContent = r.name;
  $('restMeta').textContent = '⭐ ' + Number(r.rating).toFixed(1) + ' · ' + r.cuisine
    + ' · 🕐 ' + r.delivery_mins + ' min · 🛵 ' + money(r.delivery_fee)
    + (r.is_open === false ? ' · Closed' : '');
  $('restDesc').textContent = r.description || '';
  $('favBtnDetail').textContent = state.favourites.has(r.id) ? '❤️' : '♡';
}
function qtyInCart(menuItemId) { return state.cart.items[menuItemId] || 0; }
function renderMenu() {
  const r = restaurantById(state.currentRestaurantId);
  const wrap = $('menuList');
  wrap.replaceChildren();
  if (!r) return;
  const categories = [...new Set(r.menu.map((m) => m.category || 'Mains'))];
  for (const cat of categories) {
    wrap.appendChild(el('h4', 'menu-cat', cat));
    for (const item of r.menu.filter((m) => (m.category || 'Mains') === cat)) {
      const row = el('div', 'menu-item');
      row.appendChild(el('div', 'menu-emoji', item.emoji || '🍽️'));
      const info = el('div', 'menu-info');
      const title = el('h4', '', item.name + (item.is_veg ? ' 🌱' : ''));
      info.append(title, el('p', '', item.description || ''));
      const metaBits = [];
      if (item.calories !== null && item.calories !== undefined && item.calories !== '') metaBits.push('🔥 ' + item.calories + ' ' + t('calories'));
      if (item.allergens) metaBits.push('⚠️ ' + t('allergens') + ': ' + item.allergens);
      if (metaBits.length) info.appendChild(el('p', 'muted', metaBits.join(' · ')));
      row.appendChild(info);
      row.appendChild(el('span', 'price', money(item.price)));
      if (item.available === false || r.is_open === false) {
        row.appendChild(el('span', 'chip closed', 'Unavailable'));
      } else if (qtyInCart(item.id) > 0) {
        row.appendChild(qtyControl(item.id, () => renderMenu()));
      } else {
        const add = el('button', 'add-btn', state.lang === 'my' ? '+ ထည့်ရန်' : '+ Add');
        add.type = 'button';
        add.addEventListener('click', () => addToCart(r, item, () => renderMenu()));
        row.appendChild(add);
      }
      wrap.appendChild(row);
    }
  }
}
function qtyControl(menuItemId, rerender) {
  const ctl = el('span', 'qty-ctl');
  const minus = el('button', '', '−'); minus.type = 'button';
  const label = el('strong', '', String(qtyInCart(menuItemId)));
  const plus = el('button', '', '+'); plus.type = 'button';
  minus.addEventListener('click', () => {
    cartSetQty(state.cart, menuItemId, qtyInCart(menuItemId) - 1);
    saveCart(); rerender(); renderCartBadge();
  });
  plus.addEventListener('click', () => {
    cartSetQty(state.cart, menuItemId, qtyInCart(menuItemId) + 1);
    saveCart(); rerender(); renderCartBadge();
  });
  ctl.append(minus, label, plus);
  return ctl;
}
function saveCart() {
  store.set('cart', state.cart);
  store.set('promo', state.promo);
}
function addToCart(restaurant, item, rerender) {
  const result = cartAdd(state.cart, restaurant.id, item.id);
  if (!result.ok) {
    const other = restaurantById(state.cart.restaurantId);
    toast(state.lang === 'my'
      ? 'ခြင်းတောင်းထဲမှာ ' + (other ? other.name : '') + ' က ပစ္စည်းတွေ ရှိနေပါတယ်။ ဆိုင်တစ်ဆိုင်ကပဲ မှာလို့ရပါတယ် — အရင် ခြင်းရှင်းပါ။'
      : 'Your cart already has items from ' + (other ? other.name : 'another restaurant')
        + '. One restaurant per order — clear the cart first.');
    return;
  }
  saveCart();
  renderCartBadge();
  toast('🛒 ' + item.name);
  if (rerender) rerender();
}
function renderCartBadge() {
  const count = Object.values(state.cart.items).reduce((a, b) => a + b, 0);
  const badge = $('cartBadge');
  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
}
async function renderReviews() {
  const rid = state.currentRestaurantId;
  const list = $('reviewsList');
  let reviews = null;
  if (state.configured) {
    try {
      const { status, data } = await api('reviews', { qs: '&restaurant_id=' + rid });
      if (status === 200) reviews = data.reviews;
    } catch (_) {}
  }
  if (!reviews) {
    reviews = state.reviewsLocal[rid] || [
      { author: 'Aye Aye', rating: 5, comment: 'Tastes just like home, delivery was quick!', created_at: new Date().toISOString() },
      { author: 'James', rating: 4, comment: 'Great food, generous portions.', created_at: new Date().toISOString() },
    ];
  }
  list.replaceChildren();
  if (!reviews.length) { list.appendChild(el('p', 'empty', state.lang === 'my' ? 'သုံးသပ်ချက် မရှိသေးပါ။' : 'No reviews yet — be the first!')); return; }
  for (const rev of reviews) {
    const row = el('div', 'review-row');
    const head = el('div', 'row-between');
    head.append(el('strong', '', rev.author || 'Guest'),
      el('span', 'stars', '★'.repeat(rev.rating) + '☆'.repeat(5 - rev.rating)));
    row.append(head, el('p', '', rev.comment || ''));
    list.appendChild(row);
  }
}

/* ---------- cart / checkout ---------- */
function currentTotals() {
  const r = restaurantById(state.cart.restaurantId);
  return { restaurant: r, totals: cartTotals(state.cart, r, state.promo, Number($('distanceSelect').value)) };
}
function renderCart() {
  const { restaurant, totals } = currentTotals();
  const hasItems = totals.count > 0;
  $('cartEmpty').classList.toggle('hidden', hasItems);
  $('cartWrap').classList.toggle('hidden', !hasItems);
  if (!hasItems) return;
  $('cartRestaurantName').textContent = (restaurant ? restaurant.emoji + ' ' + restaurant.name : '');
  const wrap = $('cartItems');
  wrap.replaceChildren();
  for (const line of totals.lines) {
    const row = el('div', 'cart-line');
    row.appendChild(el('span', '', (line.emoji || '🍽️') + ' ' + line.name));
    row.appendChild(qtyControl(line.menu_item_id, renderCart));
    row.appendChild(el('strong', '', money(line.price * line.qty)));
    wrap.appendChild(row);
  }
  $('promoInput').value = state.promo;
  $('subtotalVal').textContent = money(totals.subtotal);
  $('discountRow').classList.toggle('hidden', totals.discount <= 0);
  $('discountVal').textContent = '−' + money(totals.discount);
  $('feeVal').textContent = totals.delivery_fee === 0 ? 'FREE 🎉' : money(totals.delivery_fee);
  $('totalVal').textContent = money(totals.total);
  $('pointsVal').textContent = totals.points + ' ⭐';
}
function applyPromoFromInput() {
  const code = $('promoInput').value.trim().toUpperCase();
  const check = applyPromoCalc(100, 2, code);
  if (code && !check.valid) {
    $('promoMsg').textContent = state.lang === 'my'
      ? 'ပရိုမိုကုဒ် မမှန်ပါ။ WELCOME10 သို့မဟုတ် FREEDEL စမ်းပါ။'
      : 'That code is not valid. Try WELCOME10 or FREEDEL.';
    state.promo = '';
  } else {
    state.promo = code;
    $('promoMsg').textContent = code
      ? '✅ ' + code + ' — ' + PROMOS[code].description
      : '';
  }
  saveCart();
  renderCart();
  if (code && check.valid) $('promoMsg').textContent = '✅ ' + code + ' — ' + PROMOS[code].description;
}

async function placeOrder(ev) {
  ev.preventDefault();
  const { restaurant, totals } = currentTotals();
  const msg = $('checkoutMsg');
  if (!restaurant || totals.count === 0) { msg.textContent = t('cartEmpty'); return; }
  const name = $('coName').value.trim();
  const phone = $('coPhone').value.trim();
  const address = $('coAddress').value.trim();
  if (!name || !phone || !address) {
    msg.textContent = state.lang === 'my' ? 'နာမည်၊ ဖုန်းနဲ့ လိပ်စာ ဖြည့်ပါ။' : 'Please fill in name, phone and address.';
    return;
  }
  const payment = $('payStripe').checked ? 'stripe' : $('payCash').checked ? 'cash' : 'card';
  const customerEmail = $('coEmail').value.trim()
    || (state.user && state.user.email) || '';
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    msg.textContent = state.lang === 'my' ? 'Email မှန်အောင် ဖြည့်ပါ၊ သို့မဟုတ် ဗလာထားပါ။' : 'Enter a valid email, or leave it blank.';
    return;
  }
  if (payment === 'card') {
    const digits = $('cardNumber').value.replace(/\D/g, '');
    if (digits.length < 12) {
      msg.textContent = state.lang === 'my' ? 'ကတ်နံပါတ် မှန်အောင် ဖြည့်ပါ (ဒီမို)။' : 'Enter a demo card number (12+ digits), or choose cash.';
      return;
    }
  }
  let scheduledFor = null;
  if ($('scheduleToggle').checked) {
    if (!$('scheduleTime').value) { msg.textContent = 'Pick a scheduled time, or untick scheduling.'; return; }
    scheduledFor = new Date($('scheduleTime').value).toISOString();
  }
  const payload = {
    restaurant_id: restaurant.id,
    items: totals.lines.map((l) => ({ menu_item_id: l.menu_item_id, qty: l.qty })),
    customer_name: name, phone, address, payment_method: payment,
    customer_email: customerEmail || null, origin: window.location.origin,
    scheduled_for: scheduledFor, promo_code: state.promo || null,
    distance_km: Number($('distanceSelect').value),
    customer_lat: state.customerLoc.lat, customer_lng: state.customerLoc.lng,
  };
  $('placeOrderBtn').disabled = true;
  let order = null;
  let serverLoyaltyBalance = null;
  if (state.configured) {
    try {
      const { status, data } = await api('order', { method: 'POST', body: payload });
      if (status === 201 && data.order && data.stripe && data.stripe.checkoutUrl) {
        /* Stripe configured: order is pending_payment on the server.
           Remember it locally, keep the cart (in case of cancel), redirect. */
        order = data.order;
        order.restaurant_name = order.restaurant_name || restaurant.name;
        state.orders = [order, ...state.orders.filter((o) => String(o.id) !== String(order.id))].slice(0, 50);
        state.trackingId = order.id;
        store.set('orders', state.orders);
        store.set('trackingId', state.trackingId);
        msg.textContent = '🔒 ' + t('stripeRedirect');
        const url = String(data.stripe.checkoutUrl);
        if (/^https:\/\/checkout\.stripe\.com\//.test(url)) {
          window.location.href = url;
          return;
        }
        msg.textContent = '⚠️ ' + t('stripeVerifyFailed');
        $('placeOrderBtn').disabled = false;
        return;
      }
      if (status === 201 && data.order) {
        order = data.order;
        if (typeof data.loyalty_balance === 'number') serverLoyaltyBalance = data.loyalty_balance;
        if (payment === 'stripe' && data.stripe && data.stripe.configured === false) {
          toast('🧪 ' + t('stripeNoteOff'));
        }
      }
      else if (data.configured === false) state.configured = false;
      else { msg.textContent = '⚠️ ' + (data.error || 'Order failed'); $('placeOrderBtn').disabled = false; return; }
    } catch (_) { state.configured = false; }
  }
  if (!order) {
    /* Demo/local order — same shape as the API order. */
    order = {
      id: 'L' + Date.now(), restaurant_id: restaurant.id, restaurant_name: restaurant.name,
      customer_name: name, phone, address,
      payment_method: payment === 'stripe' ? 'card' : payment,
      payment_status: payment === 'cash' ? 'cash_on_delivery' : 'demo_paid',
      payment_provider: payment === 'cash' ? 'cash' : 'demo',
      email_status: customerEmail ? 'queued' : 'no_email',
      customer_email: customerEmail || null,
      scheduled_for: scheduledFor, status: 'placed',
      subtotal: totals.subtotal, discount: totals.discount,
      delivery_fee: totals.delivery_fee, total: totals.total,
      promo_code: state.promo || null, distance_km: payload.distance_km,
      loyalty_points: totals.points, rider_name: null,
      customer_lat: state.customerLoc.lat, customer_lng: state.customerLoc.lng,
      restaurant_lat: restaurant.lat, restaurant_lng: restaurant.lng,
      created_at: new Date().toISOString(), items: totals.lines, local: true,
    };
  }
  if (payment === 'stripe' && order.local) toast('🧪 ' + t('stripeNoteOff'));
  order.restaurant_name = order.restaurant_name || restaurant.name;
  state.orders.unshift(order);
  state.orders = state.orders.slice(0, 50);
  store.set('orders', state.orders);
  state.trackingId = order.id;
  store.set('trackingId', state.trackingId);
  if (serverLoyaltyBalance !== null) {
    state.loyalty = serverLoyaltyBalance;
    if (state.user) { state.user.loyalty_points = serverLoyaltyBalance; store.set('user', state.user); }
    store.set('loyalty', state.loyalty);
    renderLoyalty();
  } else {
    addLoyalty(order.loyalty_points);
  }
  notify('🎉 ' + (state.lang === 'my' ? 'မှာယူမှု လက်ခံရရှိပါပြီ' : 'Order placed') + ' #' + order.id,
    restaurant.name + ' · ' + money(order.total) + ' · +' + order.loyalty_points + ' ⭐');
  state.cart = { restaurantId: null, items: {} };
  state.promo = '';
  saveCart();
  renderCartBadge();
  $('placeOrderBtn').disabled = false;
  msg.textContent = '';
  toast('🎉 ' + t('stPlaced') + ' #' + order.id);
  showView('orders');
  startTrackingLoops();
}

/* ---------- tracking + simulated live map ---------- */
const STATUS_PROGRESS = { pending_payment: 0, placed: 0.04, preparing: 0.16, ready: 0.30, on_the_way: 0.75, delivered: 1, cancelled: 0 };
let mapAnim = null;
let pollTimer = null;
let simTimer = null;

function renderTracking() {
  const order = trackingOrder();
  $('trackingCard').classList.toggle('hidden', !order);
  $('noTracking').classList.toggle('hidden', !!order);
  if (!order) return;
  $('trackTitle').textContent = '#' + order.id + ' · ' + (order.restaurant_name || '');
  const eta = {
    pending_payment: '💳 Awaiting payment', placed: '⏳ Confirming…', preparing: '🍳 Cooking now', ready: '🛍️ Waiting for rider',
    on_the_way: '🛵 Arriving soon', delivered: '😋 Delivered', cancelled: '✕ Cancelled',
  }[order.status] || order.status;
  $('etaVal').textContent = eta + (order.scheduled_for
    ? ' · 🗓️ ' + new Date(order.scheduled_for).toLocaleString() : '');
  const stepIndex = { pending_payment: -1, placed: 0, preparing: 1, ready: 1, on_the_way: 2, delivered: 3, cancelled: -1 }[order.status];
  document.querySelectorAll('#trackSteps li').forEach((li, i) => {
    li.classList.toggle('done', i < stepIndex || order.status === 'delivered');
    li.classList.toggle('current', i === stepIndex && order.status !== 'delivered');
  });
  const items = $('trackItems');
  items.replaceChildren(...(order.items || []).map((l) => {
    const row = el('div', 'cart-line');
    row.append(el('span', '', (l.emoji || '🍽️') + ' ' + l.name + ' × ' + l.qty),
      el('strong', '', money(l.price * l.qty)));
    return row;
  }));
  $('trackTotal').textContent = money(order.total);
  $('trackPayment').textContent = paymentLabel(order);
  $('simulateBtn').classList.toggle('hidden',
    !(order.local && !['delivered', 'cancelled'].includes(order.status)));
  $('cancelOrderBtn').classList.toggle('hidden', order.status !== 'placed');
  $('tipRow').classList.toggle('hidden', order.status !== 'delivered');
  $('tipMsg').textContent = order.tip > 0
    ? '🛵 ' + money(order.tip) + ' (demo)' : '';
  state.mapProgress = STATUS_PROGRESS[order.status] ?? state.mapProgress;
  renderRealMap(order);
  animateMap();
}
function animateMap() {
  const order = trackingOrder();
  const path = $('routePath');
  const marker = $('riderMarker');
  if (!order || !path || !marker || typeof path.getTotalLength !== 'function') return;
  const target = STATUS_PROGRESS[order.status] ?? 0;
  cancelAnimationFrame(mapAnim);
  const tick = () => {
    const goal = order.status === 'on_the_way'
      ? Math.min(0.94, Math.max(target, state.mapProgress + 0.0006)) : target;
    state.mapProgress += (goal - state.mapProgress) * 0.04;
    if (Math.abs(goal - state.mapProgress) < 0.002) state.mapProgress = goal;
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * Math.max(0, Math.min(1, state.mapProgress)));
    marker.setAttribute('transform', 'translate(' + pt.x + ',' + pt.y + ')');
    moveRiderOnRealMap();
    if (state.mapProgress !== goal || order.status === 'on_the_way') {
      mapAnim = requestAnimationFrame(tick);
    }
  };
  tick();
}
function setOrderStatusLocal(order, status) {
  order.status = status;
  store.set('orders', state.orders);
  notify('Order #' + order.id, STATUS_LABELS[status] || status);
  renderTracking();
  renderHistory();
}
function advanceLocalOrder() {
  const order = trackingOrder();
  if (!order || !order.local) return;
  const idx = STATUS_FLOW.indexOf(order.status);
  if (idx >= 0 && idx < STATUS_FLOW.length - 1) setOrderStatusLocal(order, STATUS_FLOW[idx + 1]);
}
function startTrackingLoops() {
  clearInterval(pollTimer);
  clearInterval(simTimer);
  const order = trackingOrder();
  if (!order || ['delivered', 'cancelled'].includes(order.status)) return;
  if (order.local) {
    /* Demo simulation: advance every 14s so the map/steps move on their own. */
    simTimer = setInterval(() => {
      const o = trackingOrder();
      if (!o || ['delivered', 'cancelled'].includes(o.status)) { clearInterval(simTimer); return; }
      advanceLocalOrder();
    }, 14000);
  } else if (state.configured) {
    pollTimer = setInterval(async () => {
      const o = trackingOrder();
      if (!o || o.local || ['delivered', 'cancelled'].includes(o.status)) { clearInterval(pollTimer); return; }
      try {
        const { status, data } = await api('order', { qs: '&id=' + o.id });
        if (status === 200 && data.order && data.order.status !== o.status) {
          Object.assign(o, data.order);
          store.set('orders', state.orders);
          notify('Order #' + o.id, STATUS_LABELS[o.status] || o.status);
          renderTracking();
          renderHistory();
        }
      } catch (_) {}
    }, 8000);
  }
}

/* ---------- order history / reorder ---------- */
function renderHistory() {
  const wrap = $('orderHistory');
  wrap.replaceChildren();
  $('historyEmpty').classList.toggle('hidden', state.orders.length > 0);
  for (const order of state.orders) {
    const row = el('div', 'order-row stack');
    const head = el('div', 'row-between');
    head.append(el('strong', '', '#' + order.id + ' · ' + (order.restaurant_name || '')),
      el('span', 'status-chip status-' + order.status, STATUS_LABELS[order.status] || order.status));
    const detail = el('p', 'muted',
      new Date(order.created_at).toLocaleString() + ' · ' + money(order.total)
      + ' · ' + (order.items || []).map((i) => i.name + ' ×' + i.qty).join(', ')
      + ' · ' + paymentLabel(order));
    const actions = el('div', 'row-gap');
    const track = el('button', 'pill-btn', '📍 ' + t('tracking'));
    track.type = 'button';
    track.addEventListener('click', () => {
      state.trackingId = order.id;
      store.set('trackingId', state.trackingId);
      state.mapProgress = STATUS_PROGRESS[order.status] ?? 0;
      renderTracking();
      startTrackingLoops();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const reorder = el('button', 'pill-btn', '↻ ' + (state.lang === 'my' ? 'ထပ်မှာရန်' : 'Reorder'));
    reorder.type = 'button';
    reorder.addEventListener('click', () => reorderOrder(order));
    actions.append(track, reorder);
    row.append(head, detail, actions);
    wrap.appendChild(row);
  }
}
function reorderOrder(order) {
  const restaurant = restaurantById(order.restaurant_id);
  if (!restaurant) { toast('Restaurant no longer available'); return; }
  state.cart = { restaurantId: restaurant.id, items: {} };
  let added = 0;
  for (const line of order.items || []) {
    const item = restaurant.menu.find((m) => String(m.id) === String(line.menu_item_id))
      || restaurant.menu.find((m) => m.name === line.name);
    if (item) { state.cart.items[item.id] = line.qty; added += line.qty; }
  }
  if (!added) { state.cart = { restaurantId: null, items: {} }; toast('Items no longer on the menu'); return; }
  saveCart();
  renderCartBadge();
  toast('🛒 ' + (state.lang === 'my' ? 'ခြင်းထဲ ထည့်ပြီးပါပြီ' : 'Added to cart'));
  showView('cart');
}

/* ---------- API log view (Frontend / Server tabs) ---------- */
function normalizeServerLogEntry(row) {
  return {
    id: row.id,
    time: row.created_at,
    action: row.action, method: row.method,
    query: '',
    status: row.status,
    ok: row.status >= 200 && row.status < 300,
    duration_ms: row.duration_ms,
    ip_hash: row.ip_hash || null,
    request: row.request_json,
    response: row.response_json || '',
  };
}
function currentApiLogEntries() {
  return state.apiLogTab === 'server' ? state.serverApiLog : state.apiLog;
}
function apiLogPretty(entry) {
  let response = entry.response;
  try { response = entry.response ? JSON.parse(entry.response) : null; } catch (_) { /* truncated text */ }
  const out = {
    time: entry.time, action: entry.action, method: entry.method,
    query: entry.query || '', status: entry.status, ok: entry.ok,
    duration_ms: entry.duration_ms,
  };
  if (entry.ip_hash) out.ip_hash = entry.ip_hash;
  out[t('request')] = entry.request;
  out[t('response')] = response;
  return JSON.stringify(out, null, 2);
}
async function loadServerApiLog() {
  const typed = $('apiLogAdminPass').value.trim();
  if (typed) { try { sessionStorage.setItem('le_admin_pw', typed); } catch (_) {} }
  if (!adminPassword()) {
    state.serverApiLogMsg = t('serverLogPasswordHint');
    renderApiLog();
    return;
  }
  try {
    const { status, data } = await api('api_log', {
      admin: true, qs: '&filter=' + encodeURIComponent(state.apiLogFilter),
    });
    if (status === 200 && Array.isArray(data.logs)) {
      state.serverApiLog = data.logs.map(normalizeServerLogEntry);
      state.serverApiLogLoaded = true;
      state.serverApiLogMsg = t('serverLogLoaded');
    } else {
      state.serverApiLogMsg = '⛔ ' + ((data && data.error) || ('HTTP ' + status));
    }
  } catch (_) {
    state.serverApiLogMsg = '⛔ ' + (state.lang === 'my' ? 'Server ကို ဆက်သွယ်လို့ မရပါ' : 'Could not reach the server');
  }
  renderApiLog();
}
async function clearServerApiLog() {
  const typed = $('apiLogAdminPass').value.trim();
  if (typed) { try { sessionStorage.setItem('le_admin_pw', typed); } catch (_) {} }
  if (!adminPassword()) {
    state.serverApiLogMsg = t('serverLogPasswordHint');
    renderApiLog();
    return;
  }
  try {
    const { status, data } = await api('api_log_clear', { method: 'DELETE', admin: true });
    if (status === 200) {
      state.serverApiLog = [];
      state.serverApiLogLoaded = true;
      state.serverApiLogMsg = t('serverLogLoaded');
    } else {
      state.serverApiLogMsg = '⛔ ' + ((data && data.error) || ('HTTP ' + status));
    }
  } catch (_) {
    state.serverApiLogMsg = '⛔ ' + (state.lang === 'my' ? 'Server ကို ဆက်သွယ်လို့ မရပါ' : 'Could not reach the server');
  }
  renderApiLog();
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (_) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }
  toast('📋 ' + t('copied'));
}
function renderApiLog() {
  const list = $('apiLogList');
  if (!list) return;
  const q = ($('apiLogSearch').value || '').trim().toLowerCase();
  document.querySelectorAll('.api-log-filter').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.filter === state.apiLogFilter));
  document.querySelectorAll('.api-log-tab').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.tab === state.apiLogTab));
  $('apiLogServerRow').classList.toggle('hidden', state.apiLogTab !== 'server');
  if (state.apiLogTab === 'server') {
    $('apiLogServerMsg').textContent = state.serverApiLogMsg
      || (adminPassword() ? t('serverLogStoredHint') : t('serverLogPasswordHint'));
  }
  const entries = currentApiLogEntries();
  const shown = entries.filter((entry) => {
    if (state.apiLogFilter === 'errors' && entry.ok) return false;
    if (state.apiLogFilter === 'ok' && !entry.ok) return false;
    if (q && !JSON.stringify(entry).toLowerCase().includes(q)) return false;
    return true;
  });
  $('apiLogCount').textContent = shown.length + ' / ' + entries.length + ' ' + t('entries');
  $('apiLogEmpty').classList.toggle('hidden', shown.length > 0);
  list.replaceChildren();
  for (const entry of shown) {
    const row = el('div', 'api-log-row');
    const head = el('button', 'api-log-head');
    head.type = 'button';
    const chip = el('span', 'api-log-status ' + (entry.ok ? 'ok' : 'error'), String(entry.status || 'ERR'));
    const title = el('strong', '', entry.method + ' ' + entry.action);
    const meta = el('span', 'muted api-log-meta',
      new Date(entry.time).toLocaleString() + ' · ' + entry.duration_ms + ' ms');
    head.append(chip, title, meta);
    const body = el('div', 'api-log-body hidden');
    const pre = el('pre', 'api-log-json', apiLogPretty(entry));
    const copyBtn = el('button', 'pill-btn', '📋 ' + t('copy'));
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => copyText(apiLogPretty(entry)));
    body.append(pre, copyBtn);
    head.addEventListener('click', () => body.classList.toggle('hidden'));
    row.append(head, body);
    list.appendChild(row);
  }
}
function exportApiLog() {
  const blob = new Blob([JSON.stringify(currentApiLogEntries(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = state.apiLogTab === 'server'
    ? 'linn-eats-server-api-log.json' : 'linn-eats-api-log.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- more: favourites + notifications ---------- */
function renderMore() {
  renderLoyalty();
  const favs = state.restaurants.filter((r) => state.favourites.has(r.id));
  $('favList').replaceChildren(...favs.map(restaurantCard));
  $('favEmpty').classList.toggle('hidden', favs.length > 0);
  const list = $('notifList');
  list.replaceChildren();
  $('notifEmpty').classList.toggle('hidden', state.notifications.length > 0);
  for (const n of state.notifications) {
    const row = el('div', 'notif-row' + (n.is_read ? '' : ' unread'));
    const head = el('div', 'row-between');
    head.append(el('strong', '', n.title),
      el('span', 'muted', n.created_at ? new Date(n.created_at).toLocaleString() : ''));
    row.append(head, el('p', 'muted', n.body || ''));
    row.addEventListener('click', () => {
      n.is_read = true;
      store.set('notifications', state.notifications);
      renderNotifBadge();
      renderMore();
      if (state.configured && typeof n.id === 'number') {
        api('notification_read', { method: 'POST', body: { id: n.id } }).catch(() => {});
      }
    });
    list.appendChild(row);
  }
}
async function refreshDbNotifications() {
  if (!state.configured) return;
  try {
    const { status, data } = await api('notifications');
    if (status !== 200) return;
    const known = new Set(state.notifications.map((n) => String(n.id)));
    for (const n of data.notifications || []) {
      if (!known.has(String(n.id))) state.notifications.push(n);
    }
    state.notifications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    store.set('notifications', state.notifications.slice(0, 60));
    renderNotifBadge();
  } catch (_) {}
}

/* ---------- chat ---------- */
function chatThreadKey() {
  if (!state.chat) return '';
  return state.chat.orderId ? 'order:' + state.chat.orderId : 'rest:' + state.chat.restaurantId;
}
function chatIsLocalOrder() {
  return !!(state.chat && state.chat.orderId && String(state.chat.orderId).startsWith('L'));
}
function stopChatPolling() {
  if (state.chatPollTimer) clearInterval(state.chatPollTimer);
  state.chatPollTimer = null;
}
function closeChat() {
  stopChatPolling();
  $('chatPanel').classList.add('hidden');
}
async function openChat(context) {
  stopChatPolling();
  state.chat = { asSender: 'customer', admin: false, ...context };
  $('chatTitle').textContent = '💬 ' + context.title;
  $('chatPanel').classList.remove('hidden');
  await renderChat(true);
  /* Keep an open thread fresh for customer, rider and owner alike. */
  state.chatPollTimer = setInterval(() => {
    if (!$('chatPanel').classList.contains('hidden')) renderChat(false);
  }, 5000);
  $('chatInput').focus();
}
function orderChatButton(order, asSender, admin) {
  const btn = el('button', 'pill-btn', '💬 ' + t('chat'));
  btn.type = 'button';
  btn.addEventListener('click', () => {
    if (admin) {
      /* Rider view may have a freshly typed password that has not been
         used to reload orders yet; admin view stores it on unlock. */
      const typed = $('riderPass') ? $('riderPass').value.trim() : '';
      if (typed) {
        try { sessionStorage.setItem('le_admin_pw', typed); } catch (_) {}
      }
    }
    openChat({
      orderId: order.id,
      restaurantId: order.restaurant_id,
      title: t('customer') + ' · #' + order.id,
      asSender,
      admin: !!admin,
    });
  });
  return btn;
}
async function renderChat(scrollToBottom) {
  const wrap = $('chatMessages');
  const wasNearBottom = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight < 90;
  let messages = null;
  if (state.configured && state.chat && !chatIsLocalOrder()) {
    try {
      const qs = state.chat.orderId
        ? '&order_id=' + encodeURIComponent(state.chat.orderId)
        : '&restaurant_id=' + encodeURIComponent(state.chat.restaurantId);
      const { status, data } = await api('messages', { qs });
      if (status === 200) messages = data.messages;
    } catch (_) {}
  }
  if (!messages) messages = state.messagesLocal[chatThreadKey()] || [];
  const viewerSender = (state.chat && state.chat.asSender) || 'customer';
  wrap.replaceChildren();
  if (!messages.length) {
    const emptyText = viewerSender === 'customer'
      ? (state.lang === 'my' ? 'မင်္ဂလာပါ! ဘာကူညီရမလဲ?' : 'Hello! How can we help? 👋')
      : (state.lang === 'my' ? 'စာမရှိသေးပါ — reply ပို့လို့ရပါတယ်။' : 'No messages yet — send a reply below.');
    wrap.appendChild(el('p', 'empty', emptyText));
  }
  for (const m of messages) {
    const mine = m.sender === viewerSender;
    const bubble = el('div', 'msg ' + (mine ? 'me' : 'them'));
    const who = mine
      ? t('you')
      : (m.sender === 'customer'
        ? '🧾 ' + t('customer')
        : (m.sender === 'rider' ? '🛵 Rider' : '🍽️ Restaurant'));
    bubble.append(el('span', 'who', who), document.createTextNode(m.body));
    wrap.appendChild(bubble);
  }
  if (scrollToBottom || wasNearBottom) wrap.scrollTop = wrap.scrollHeight;
}
async function sendChat() {
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text || !state.chat) return;
  const sender = state.chat.asSender || 'customer';
  const isStaff = sender !== 'customer';
  input.value = '';
  $('chatSendBtn').disabled = true;
  try {
    const key = chatThreadKey();
    const local = state.messagesLocal[key] || (state.messagesLocal[key] = []);
    let handledByApi = false;
    if (state.configured && !chatIsLocalOrder()) {
      try {
        const body = { body: text, sender };
        if (state.chat.orderId) body.order_id = Number(state.chat.orderId);
        if (state.chat.restaurantId) body.restaurant_id = state.chat.restaurantId;
        const { status, data } = await api('message', {
          method: 'POST', body, admin: !!state.chat.admin,
        });
        handledByApi = status === 201;
        if (!handledByApi && isStaff) {
          /* Never pretend a staff reply was sent when auth/server failed. */
          input.value = text;
          toast('⛔ ' + ((data && data.error) || 'Reply failed'));
          return;
        }
      } catch (_) {
        if (isStaff) {
          input.value = text;
          toast('⛔ Network error');
          return;
        }
      }
    }
    if (!handledByApi) {
      local.push({ sender, body: text, created_at: new Date().toISOString() });
      if (sender === 'customer') {
        const reply = CANNED_REPLIES[Math.floor(Math.random() * CANNED_REPLIES.length)];
        local.push({
          sender: state.chat.orderId ? 'rider' : 'restaurant', body: reply,
          created_at: new Date().toISOString(),
        });
      }
      store.set('messages', state.messagesLocal);
    }
    await renderChat(true);
  } finally {
    $('chatSendBtn').disabled = false;
  }
}

/* ---------- accounts ---------- */
function setSession(token, user) {
  state.token = token || '';
  state.user = user || null;
  store.set('token', state.token);
  store.set('user', state.user);
  if (user && typeof user.loyalty_points === 'number') {
    state.loyalty = user.loyalty_points;
    store.set('loyalty', state.loyalty);
  }
  renderLoyalty();
  prefillCheckoutFromProfile();
}
function prefillCheckoutFromProfile() {
  if (!state.user) return;
  if (!$('coName').value) $('coName').value = state.user.name || '';
  if (!$('coPhone').value) $('coPhone').value = state.user.phone || '';
  if (!$('coAddress').value) $('coAddress').value = state.user.address || '';
  if (!$('coEmail').value) $('coEmail').value = state.user.email || '';
}
async function authSubmit(action, payload, msgEl) {
  if (!state.configured) {
    msgEl.textContent = demoNote() + ' Accounts need the database.';
    return false;
  }
  try {
    const { status, data } = await api(action, { method: 'POST', body: payload, auth: false });
    if ((status === 200 || status === 201) && data.token) {
      setSession(data.token, data.user);
      toast('👤 ' + data.user.email);
      await refreshDbNotifications();
      return true;
    }
    msgEl.textContent = '⛔ ' + (data.error || 'Login failed');
  } catch (_) { msgEl.textContent = '⛔ Network error'; }
  return false;
}
function renderAccount() {
  const loggedIn = !!state.user;
  $('accountGuest').classList.toggle('hidden', loggedIn);
  $('accountPanel').classList.toggle('hidden', !loggedIn);
  if (!loggedIn) return;
  $('accountEmail').textContent = state.user.email;
  $('accountRole').textContent = state.user.role || 'customer';
  $('profileName').value = state.user.name || '';
  $('profilePhone').value = state.user.phone || '';
  $('profileAddress').value = state.user.address || '';
  renderLoyalty();
  loadMyOrders();
}
async function loadMyOrders() {
  const wrap = $('myOrdersList');
  if (!state.configured || !state.token) {
    wrap.replaceChildren();
    $('myOrdersEmpty').classList.remove('hidden');
    return;
  }
  try {
    const { status, data } = await api('my_orders');
    if (status !== 200) return;
    if (data.user) setSession(state.token, data.user);
    const orders = data.orders || [];
    /* Merge server orders into local history so tracking/reorder work. */
    const known = new Map(state.orders.map((o) => [String(o.id), o]));
    for (const o of orders) known.set(String(o.id), { ...known.get(String(o.id)), ...o });
    state.orders = [...known.values()]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 50);
    store.set('orders', state.orders);
    $('myOrdersEmpty').classList.toggle('hidden', orders.length > 0);
    wrap.replaceChildren(...orders.map((order) => {
      const row = el('div', 'order-row stack');
      const head = el('div', 'row-between');
      head.append(el('strong', '', '#' + order.id + ' · ' + (order.restaurant_name || '')),
        el('span', 'status-chip status-' + order.status, STATUS_LABELS[order.status] || order.status));
      row.append(head, el('p', 'muted',
        new Date(order.created_at).toLocaleString() + ' · ' + money(order.total) + ' · '
        + (order.items || []).map((i) => i.name + ' ×' + i.qty).join(', ')));
      const track = el('button', 'pill-btn', '📍 ' + t('tracking'));
      track.type = 'button';
      track.addEventListener('click', () => {
        state.trackingId = order.id;
        store.set('trackingId', state.trackingId);
        state.mapProgress = STATUS_PROGRESS[order.status] ?? 0;
        showView('orders');
        startTrackingLoops();
      });
      row.appendChild(track);
      return row;
    }));
  } catch (_) {}
}
async function restoreSession() {
  if (!state.token || !state.configured) return;
  try {
    const { status, data } = await api('me');
    if (status === 200 && data.user) setSession(state.token, data.user);
    else if (status === 401) setSession('', null);
  } catch (_) {}
}

/* ---------- real map (Leaflet + OpenStreetMap, SVG fallback) ---------- */
const LONDON_POSTCODE_AREAS = {
  EC: [51.5155, -0.0922], WC: [51.5174, -0.1201], E: [51.5450, -0.0553],
  N: [51.5650, -0.1050], NW: [51.5450, -0.1900], SE: [51.4650, -0.0350],
  SW: [51.4650, -0.1650], W: [51.5150, -0.2050],
};
function postcodeAreaLatLng(postcode) {
  const m = /^([A-Z]{1,2})\d/i.exec(String(postcode || '').trim());
  if (!m) return null;
  return LONDON_POSTCODE_AREAS[m[1].toUpperCase()] || null;
}
function leafletReady() { return typeof window !== 'undefined' && !!window.L; }
function pinIcon(emoji) {
  return window.L.divIcon({ className: 'map-pin', html: emoji, iconSize: [30, 30], iconAnchor: [15, 15] });
}
function addOsmTiles(map) {
  window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
}
let checkoutMap = null;
let checkoutMarker = null;
function setCustomerLoc(lat, lng, moveMap) {
  state.customerLoc = { lat: Number(lat), lng: Number(lng) };
  store.set('customerLoc', state.customerLoc);
  $('coLat').value = state.customerLoc.lat.toFixed(4);
  $('coLng').value = state.customerLoc.lng.toFixed(4);
  $('locationMsg').textContent = '📍 ' + state.customerLoc.lat.toFixed(4) + ', ' + state.customerLoc.lng.toFixed(4);
  if (checkoutMarker) checkoutMarker.setLatLng([state.customerLoc.lat, state.customerLoc.lng]);
  if (moveMap && checkoutMap) checkoutMap.setView([state.customerLoc.lat, state.customerLoc.lng], 13);
}
function initCheckoutMap() {
  setCustomerLoc(state.customerLoc.lat, state.customerLoc.lng, false);
  if (!leafletReady()) {
    $('locationMsg').textContent += ' · Map unavailable — enter lat/lng or postcode.';
    return;
  }
  if (!checkoutMap) {
    checkoutMap = window.L.map('checkoutMap').setView(
      [state.customerLoc.lat, state.customerLoc.lng], 12);
    addOsmTiles(checkoutMap);
    checkoutMarker = window.L.marker(
      [state.customerLoc.lat, state.customerLoc.lng],
      { icon: pinIcon('🏠'), draggable: true }).addTo(checkoutMap);
    checkoutMarker.on('dragend', () => {
      const ll = checkoutMarker.getLatLng();
      setCustomerLoc(ll.lat, ll.lng, false);
    });
    checkoutMap.on('click', (ev) => setCustomerLoc(ev.latlng.lat, ev.latlng.lng, false));
  }
  setTimeout(() => checkoutMap.invalidateSize(), 80);
}
let trackingMap = null;
let trackingMarkers = null;
let trackingRoute = null;
function routePoints(from, to) {
  const mid = [(from[0] + to[0]) / 2 + 0.004, (from[1] + to[1]) / 2 - 0.004];
  return [from, mid, to];
}
function pointAlongRoute(points, progress) {
  const segLens = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    segLens.push(d); total += d;
  }
  let remain = total * Math.max(0, Math.min(1, progress));
  for (let i = 0; i < segLens.length; i++) {
    if (remain <= segLens[i] || i === segLens.length - 1) {
      const f = segLens[i] ? remain / segLens[i] : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * f,
        points[i][1] + (points[i + 1][1] - points[i][1]) * f,
      ];
    }
    remain -= segLens[i];
  }
  return points[points.length - 1];
}
function renderRealMap(order) {
  const rest = restaurantById(order.restaurant_id);
  const from = [
    Number(order.restaurant_lat ?? (rest && rest.lat) ?? 51.5074),
    Number(order.restaurant_lng ?? (rest && rest.lng) ?? -0.1278),
  ];
  const to = [
    Number(order.customer_lat ?? state.customerLoc.lat),
    Number(order.customer_lng ?? state.customerLoc.lng),
  ];
  if (!leafletReady()) {
    $('trackingMap').classList.add('hidden');
    $('svgMapWrap').classList.remove('hidden');
    $('mapNote').textContent = '🗺️ Live map unavailable (offline/CDN) — showing simulated map.';
    return;
  }
  $('trackingMap').classList.remove('hidden');
  $('svgMapWrap').classList.add('hidden');
  $('mapNote').textContent = '🗺️ ' + ((rest && rest.area) || order.restaurant_area || 'London')
    + ' → 🏠 · rider position follows order status';
  if (!trackingMap) {
    trackingMap = window.L.map('trackingMap');
    addOsmTiles(trackingMap);
  }
  if (trackingRoute) trackingRoute.remove();
  if (trackingMarkers) trackingMarkers.forEach((m) => m.remove());
  const pts = routePoints(from, to);
  trackingRoute = window.L.polyline(pts, { color: '#ea580c', weight: 5, dashArray: '8 6' })
    .addTo(trackingMap);
  const riderAt = pointAlongRoute(pts, state.mapProgress);
  trackingMarkers = [
    window.L.marker(from, { icon: pinIcon('🍽️') }).addTo(trackingMap)
      .bindPopup(order.restaurant_name || 'Restaurant'),
    window.L.marker(to, { icon: pinIcon('🏠') }).addTo(trackingMap).bindPopup('You'),
    window.L.marker(riderAt, { icon: pinIcon('🛵') }).addTo(trackingMap).bindPopup('Rider'),
  ];
  trackingMarkers.rider = trackingMarkers[2];
  trackingMarkers.points = pts;
  trackingMap.fitBounds(window.L.latLngBounds(pts).pad(0.25));
  setTimeout(() => trackingMap.invalidateSize(), 80);
}
function moveRiderOnRealMap() {
  if (!trackingMarkers || !trackingMarkers.rider) return;
  trackingMarkers.rider.setLatLng(pointAlongRoute(trackingMarkers.points, state.mapProgress));
}

/* ---------- restaurant owner panel ---------- */
function ownerDemoAccounts() {
  return state.restaurants.map((r) => ({
    name: r.name,
    email: 'owner@' + (r.slug || 'restaurant') + '.demo',
  }));
}
function renderOwner() {
  const list = $('ownerDemoList');
  list.replaceChildren(...ownerDemoAccounts().map((a) => {
    const btn = el('button', 'pill-btn', a.name + ' — ' + a.email);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      $('ownerEmail').value = a.email;
      $('ownerPassword').value = 'owner123';
    });
    return btn;
  }));
  const isOwner = state.user && state.user.role === 'owner';
  $('ownerLoginCard').classList.toggle('hidden', !!isOwner);
  $('ownerPanel').classList.toggle('hidden', !isOwner);
  if (isOwner) loadOwnerDashboard();
}
async function loadOwnerDashboard() {
  if (!state.configured) { $('ownerPanelMsg').textContent = demoNote(); return; }
  try {
    const { status, data } = await api('owner_dashboard');
    if (status !== 200) { $('ownerPanelMsg').textContent = '⛔ ' + (data.error || 'Failed'); return; }
    state.ownerRestaurant = data.restaurant;
    $('ownerRestName').textContent = data.restaurant
      ? data.restaurant.emoji + ' ' + data.restaurant.name + ' · ' + (data.restaurant.area || '')
      : '';
    $('ownerOpenToggle').checked = !data.restaurant || data.restaurant.is_open !== false;
    renderOwnerAnalytics(data.analytics);
    renderOwnerOrders(data.orders || []);
    renderOwnerMenu();
  } catch (_) { $('ownerPanelMsg').textContent = '⛔ Network error'; }
}
function renderOwnerAnalytics(a) {
  if (!a) return;
  const totals = $('ownerAnalyticsTotals');
  totals.replaceChildren();
  [['🧾 Orders', a.totals.orders], ['💷 Sales', money(a.totals.sales)], ['📊 Avg order', money(a.totals.avg_order)]]
    .forEach(([label, value]) => {
      const stat = el('div', 'stat');
      stat.append(el('b', '', String(value)), el('span', 'muted', label));
      totals.appendChild(stat);
    });
  barChart($('ownerChartByDay'), a.sales_by_day || [], 'day');
}
function renderOwnerOrders(orders) {
  const wrap = $('ownerOrders');
  wrap.replaceChildren();
  if (!orders.length) { wrap.appendChild(el('p', 'empty', t('noOrders'))); return; }
  for (const order of orders) {
    const row = el('div', 'admin-row stack');
    const head = el('div', 'row-between');
    head.append(el('strong', '', '#' + order.id + ' · ' + money(order.total)),
      el('span', 'status-chip status-' + order.status, STATUS_LABELS[order.status] || order.status));
    row.append(head, el('p', 'muted',
      order.customer_name + ' · ' + order.phone + ' · ' + order.address + ' · '
      + (order.items || []).map((i) => i.name + ' ×' + i.qty).join(', ')),
      el('p', 'muted', paymentLabel(order)
        + (order.customer_email ? ' · ' + order.customer_email : '')));
    const ctl = el('div', 'row-gap');
    ctl.appendChild(el('span', '', 'Status:'));
    ctl.appendChild(statusSelect(order, async (status, select) => {
      const { status: code, data } = await api('owner_order_status', {
        method: 'POST', body: { id: order.id, status },
      });
      if (code !== 200) { toast('⛔ ' + (data.error || 'Update failed')); select.value = order.status; }
      else { toast('✅ #' + order.id + ' → ' + status); loadOwnerDashboard(); }
    }));
    ctl.appendChild(orderChatButton(order, 'restaurant', false));
    row.appendChild(ctl);
    wrap.appendChild(row);
  }
}
function renderOwnerMenu() {
  const wrap = $('ownerMenuList');
  wrap.replaceChildren();
  const menu = (state.ownerRestaurant && state.ownerRestaurant.menu) || [];
  if (!menu.length) { wrap.appendChild(el('p', 'empty', 'No menu items yet')); return; }
  for (const m of menu) {
    const row = el('div', 'admin-row row-between');
    row.appendChild(el('span', '', (m.emoji || '🍽️') + ' ' + m.name + ' · ' + money(m.price)
      + (m.is_veg ? ' 🌱' : '') + (m.available === false ? ' · unavailable' : '')));
    const actions = el('span', 'row-gap');
    const edit = el('button', 'pill-btn', '✏️ Edit'); edit.type = 'button';
    edit.addEventListener('click', () => {
      $('omId').value = m.id; $('omName').value = m.name; $('omDesc').value = m.description || '';
      $('omAllergens').value = m.allergens || '';
      $('omCalories').value = (m.calories === null || m.calories === undefined) ? '' : m.calories;
      $('omPrice').value = m.price; $('omCategory').value = m.category || '';
      $('omEmoji').value = m.emoji || ''; $('omVeg').checked = !!m.is_veg;
      $('omAvailable').checked = m.available !== false;
      $('ownerMenuForm').scrollIntoView({ behavior: 'smooth' });
    });
    const del = el('button', 'pill-btn', '🗑️'); del.type = 'button';
    del.addEventListener('click', async () => {
      if (!window.confirm('Delete ' + m.name + '?')) return;
      const { status, data } = await api('owner_menu_item', { method: 'DELETE', qs: '&id=' + m.id });
      if (status >= 300) toast('⛔ ' + (data.error || 'Delete failed'));
      else { toast('🗑️ ' + m.name); await reloadRestaurants(); loadOwnerDashboard(); }
    });
    actions.append(edit, del);
    row.appendChild(actions);
    wrap.appendChild(row);
  }
}

/* ---------- admin ---------- */
function demoNote() {
  return state.lang === 'my'
    ? 'ဒီမိုမုဒ်: ဒေတာဘေ့စ် မချိတ်ရသေးပါ — အပြောင်းအလဲတွေ ဒီဘရောက်ဇာမှာပဲ သိမ်းပါမယ်။'
    : 'Demo mode: database not connected yet — changes are saved in this browser only.';
}
async function adminUnlock() {
  const pw = $('adminPass').value.trim();
  try { sessionStorage.setItem('le_admin_pw', pw); } catch (_) {}
  if (!state.configured) {
    state.adminUnlocked = true;
    $('adminMsg').textContent = demoNote();
    $('adminPanel').classList.remove('hidden');
    $('adminRefreshBtn').classList.remove('hidden');
    renderAdminAll(state.orders);
    return;
  }
  const { status, data } = await api('analytics', { admin: true });
  if (status === 200) {
    state.adminUnlocked = true;
    $('adminMsg').textContent = '✅ ' + (state.lang === 'my' ? 'ဖွင့်ပြီးပါပြီ' : 'Unlocked');
    $('adminPanel').classList.remove('hidden');
    $('adminRefreshBtn').classList.remove('hidden');
    await refreshAdmin();
  } else {
    state.adminUnlocked = false;
    $('adminPanel').classList.add('hidden');
    $('adminMsg').textContent = '⛔ ' + (data.error || 'Wrong password');
  }
}
async function refreshAdmin() {
  if (!state.configured) { renderAdminAll(state.orders); return; }
  const [ordersRes, analyticsRes, queuesRes, promosRes] = await Promise.all([
    api('orders', { admin: true }), api('analytics', { admin: true }),
    api('admin_queues', { admin: true }), api('admin_promos', { admin: true }),
  ]);
  if (promosRes.status === 200) { state.adminPromos = promosRes.data.promos || []; renderAdminPromos(); }
  if (ordersRes.status === 200) renderAdminOrders(ordersRes.data.orders);
  if (analyticsRes.status === 200) renderAnalytics(analyticsRes.data.analytics);
  if (queuesRes.status === 200) renderAdminQueues(queuesRes.data);
  renderAdminCatalogue();
}
function renderAdminQueues(data) {
  if (data.integrations) state.integrations = { ...state.integrations, ...data.integrations };
  const note = $('adminQueuesNote');
  if (note) note.textContent = data.email_provider_configured ? t('queuesNoteOn') : t('queuesNote');
  const renderRows = (wrap, rows, line) => {
    wrap.replaceChildren();
    if (!rows || !rows.length) { wrap.appendChild(el('p', 'empty', 'Queue is empty')); return; }
    for (const r of rows.slice(0, 20)) {
      const row = el('div', 'queue-row stack');
      row.append(el('strong', '', line(r)),
        el('span', 'queue-status', (r.status === 'sent' ? '✅ ' : '⏳ ') + r.status + ' · ' + new Date(r.created_at).toLocaleString()),
        el('span', 'muted', r.body || ''));
      wrap.appendChild(row);
    }
  };
  renderRows($('adminEmailQueue'), data.email_queue,
    (r) => '📧 ' + r.to_email + ' — ' + r.subject);
  renderRows($('adminSmsQueue'), data.sms_queue,
    (r) => '📱 ' + r.to_phone + (r.order_id ? ' · order #' + r.order_id : ''));
}
function renderAdminAll(localOrders) {
  renderAnalytics(localAnalytics(localOrders));
  renderAdminOrders(localOrders);
  renderAdminCatalogue();
  renderAdminPromos();
}
function renderAdminPromos() {
  const wrap = $('adminPromoList');
  if (!wrap) return;
  wrap.replaceChildren();
  const list = state.configured ? state.adminPromos
    : Object.entries(PROMOS).map(([code, p]) => ({ code, ...p, active: true }));
  if (!list.length) { wrap.appendChild(el('p', 'empty', '—')); return; }
  for (const promo of list) {
    const row = el('div', 'admin-row row-between');
    row.appendChild(el('span', '', '🎟️ ' + promo.code + ' — '
      + (promo.kind === 'percent' ? promo.value + '% ' + t('promoPercent') : t('promoFreeDel'))
      + (promo.description ? ' · ' + promo.description : '')
      + (promo.active === false ? ' · ⏸️' : '')));
    const actions = el('span', 'row-gap');
    const edit = el('button', 'pill-btn', '✏️ Edit'); edit.type = 'button';
    edit.addEventListener('click', () => {
      $('apCode').value = promo.code; $('apKind').value = promo.kind;
      $('apValue').value = promo.value || 0; $('apDesc').value = promo.description || '';
      $('apActive').checked = promo.active !== false;
      $('promoForm').scrollIntoView({ behavior: 'smooth' });
    });
    const del = el('button', 'pill-btn', '🗑️'); del.type = 'button';
    del.addEventListener('click', async () => {
      if (!window.confirm('Delete promo ' + promo.code + '?')) return;
      if (state.configured) {
        const { status, data } = await api('admin_promo',
          { method: 'DELETE', admin: true, qs: '&code=' + encodeURIComponent(promo.code) });
        if (status >= 300) { toast('⛔ ' + (data.error || 'Delete failed')); return; }
        state.adminPromos = state.adminPromos.filter((x) => x.code !== promo.code);
      }
      delete PROMOS[promo.code];
      toast('🗑️ ' + promo.code);
      renderAdminPromos(); renderCart();
    });
    actions.append(edit, del);
    row.appendChild(actions);
    wrap.appendChild(row);
  }
}
async function savePromo(ev) {
  ev.preventDefault();
  const payload = {
    code: $('apCode').value.trim().toUpperCase(), kind: $('apKind').value,
    value: Number($('apValue').value) || 0, description: $('apDesc').value.trim(),
    active: $('apActive').checked,
  };
  if (state.configured) {
    const { status, data } = await api('admin_promo', { method: 'POST', admin: true, body: payload });
    if (status >= 300) { $('promoAdminMsg').textContent = '⛔ ' + (data.error || 'Save failed'); return; }
    const saved = data.promo;
    state.adminPromos = [saved, ...state.adminPromos.filter((x) => x.code !== saved.code)]
      .sort((a, b) => a.code.localeCompare(b.code));
    if (saved.active) PROMOS[saved.code] = saved; else delete PROMOS[saved.code];
  } else {
    if (!/^[A-Z0-9][A-Z0-9_-]{1,29}$/.test(payload.code)) {
      $('promoAdminMsg').textContent = '⛔ Code must be 2-30 letters/numbers'; return;
    }
    if (payload.kind === 'percent' && !(payload.value > 0 && payload.value <= 90)) {
      $('promoAdminMsg').textContent = '⛔ Percent must be 1-90'; return;
    }
    PROMOS[payload.code] = { kind: payload.kind, value: payload.value,
      description: payload.description || (payload.kind === 'percent'
        ? payload.value + '% off your order' : 'Free delivery') };
    $('promoAdminMsg').textContent = '🧪 ' + demoNote();
  }
  toast('🎟️ ' + payload.code);
  renderAdminPromos(); renderCart();
}
/* Popular dishes + server promo codes (so admin-created codes work at
   checkout, not just the two bundled ones). */
async function loadPopularAndPromos() {
  if (state.configured) {
    try {
      const [popRes, promoRes] = await Promise.all([api('popular'), api('promos')]);
      if (popRes.status === 200) state.popular = popRes.data.dishes || [];
      if (promoRes.status === 200) {
        for (const p of promoRes.data.promos || []) PROMOS[p.code] = p;
      }
    } catch (_) { /* keep bundled promos */ }
  } else {
    const sold = new Map();
    for (const o of state.orders) {
      if (['cancelled', 'pending_payment'].includes(o.status)) continue;
      for (const i of o.items || []) {
        const cur = sold.get(i.name) || { name: i.name, price: i.price, sold: 0,
          restaurant_id: o.restaurant_id, restaurant_name: o.restaurant_name, emoji: i.emoji || '🍽️' };
        cur.sold += i.qty; sold.set(i.name, cur);
      }
    }
    state.popular = [...sold.values()].sort((a, b) => b.sold - a.sold).slice(0, 10);
  }
  renderPopular();
}
function renderPopular() {
  const wrap = $('popularList');
  if (!wrap) return;
  wrap.replaceChildren();
  if (!state.popular.length) {
    wrap.appendChild(el('p', 'empty', state.lang === 'my'
      ? 'မှာယူမှုများ ရှိလာရင် ဒီမှာ ပြပါမယ်။' : 'Best sellers will appear here once orders come in.'));
    return;
  }
  for (const d of state.popular) {
    const row = el('button', 'order-row row-between', '');
    row.type = 'button';
    const left = el('span', '', (d.emoji || '🍽️') + ' ' + d.name
      + (d.is_veg ? ' 🌱' : '') + ' — ' + (d.restaurant_name || '')
      + (d.allergens ? ' · ⚠️ ' + d.allergens : '')
      + (d.calories ? ' · 🔥 ' + d.calories + ' ' + t('calories') : ''));
    row.append(left, el('strong', '', money(d.price) + ' · ' + d.sold + ' ' + t('sold')));
    row.addEventListener('click', () => {
      if (d.restaurant_id && restaurantById(d.restaurant_id)) openRestaurant(d.restaurant_id);
    });
    wrap.appendChild(row);
  }
}
function localAnalytics(orders) {
  const live = orders.filter((o) => o.status !== 'cancelled');
  const byDay = new Map();
  const byRest = new Map();
  for (const o of live) {
    const day = String(o.created_at || '').slice(0, 10);
    const d = byDay.get(day) || { day, orders: 0, sales: 0 };
    d.orders += 1; d.sales = round2(d.sales + Number(o.total)); byDay.set(day, d);
    const name = o.restaurant_name || '—';
    const r = byRest.get(name) || { restaurant: name, orders: 0, sales: 0 };
    r.orders += 1; r.sales = round2(r.sales + Number(o.total)); byRest.set(name, r);
  }
  const sales = round2(live.reduce((a, o) => a + Number(o.total), 0));
  return {
    sales_by_day: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
    sales_by_restaurant: [...byRest.values()].sort((a, b) => b.sales - a.sales),
    totals: { orders: orders.length, sales, avg_order: live.length ? round2(sales / live.length) : 0 },
  };
}
function barChart(container, rows, labelKey) {
  container.replaceChildren();
  if (!rows.length) { container.appendChild(el('p', 'empty', 'No sales yet')); return; }
  const max = Math.max(...rows.map((r) => r.sales), 0.01);
  for (const r of rows) {
    const row = el('div', 'bar-row');
    const track = el('div', 'bar-track');
    const fill = el('div', 'bar-fill');
    fill.style.width = Math.max(2, (r.sales / max) * 100) + '%';
    track.appendChild(fill);
    row.append(el('span', 'bar-label', String(r[labelKey])),
      track, el('span', 'bar-val', money(r.sales) + ' (' + r.orders + ')'));
    container.appendChild(row);
  }
}
function renderAnalytics(a) {
  const totals = $('analyticsTotals');
  totals.replaceChildren();
  [['🧾 Orders', a.totals.orders], ['💷 Sales', money(a.totals.sales)], ['📊 Avg order', money(a.totals.avg_order)]]
    .forEach(([label, value]) => {
      const stat = el('div', 'stat');
      stat.append(el('b', '', String(value)), el('span', 'muted', label));
      totals.appendChild(stat);
    });
  barChart($('chartByDay'), a.sales_by_day || [], 'day');
  barChart($('chartByRest'), a.sales_by_restaurant || [], 'restaurant');
}
function statusSelect(order, onChange) {
  const select = el('select');
  for (const s of ['pending_payment', ...STATUS_FLOW, 'cancelled']) {
    const opt = el('option', '', STATUS_LABELS[s]);
    opt.value = s;
    select.appendChild(opt);
  }
  select.value = order.status;
  select.addEventListener('change', () => onChange(select.value, select));
  return select;
}
async function changeOrderStatus(order, status, riderName) {
  if (order.local || !state.configured) {
    order.status = status;
    if (riderName) order.rider_name = riderName;
    const mine = state.orders.find((o) => String(o.id) === String(order.id));
    if (mine) { mine.status = status; if (riderName) mine.rider_name = riderName; }
    store.set('orders', state.orders);
    notify('Order #' + order.id, STATUS_LABELS[status] || status);
    renderTracking(); renderHistory();
    return { ok: true };
  }
  const { status: code, data } = await api('order_status', {
    method: 'POST', admin: true,
    body: { id: order.id, status, rider_name: riderName || undefined },
  });
  if (code === 200) {
    Object.assign(order, data.order);
    const mine = state.orders.find((o) => String(o.id) === String(order.id));
    if (mine) { Object.assign(mine, data.order); store.set('orders', state.orders); }
    renderTracking(); renderHistory();
    return { ok: true };
  }
  return { ok: false, error: data.error || 'Update failed' };
}
function renderAdminOrders(orders) {
  const wrap = $('adminOrders');
  wrap.replaceChildren();
  if (!orders.length) { wrap.appendChild(el('p', 'empty', t('noOrders'))); return; }
  for (const order of orders) {
    const row = el('div', 'admin-row stack');
    const head = el('div', 'row-between');
    head.append(el('strong', '', '#' + order.id + ' · ' + (order.restaurant_name || '') + ' · ' + money(order.total)),
      el('span', 'status-chip status-' + order.status, STATUS_LABELS[order.status] || order.status));
    row.append(head, el('p', 'muted',
      order.customer_name + ' · ' + order.phone + ' · ' + order.address + ' · '
      + (order.items || []).map((i) => i.name + ' ×' + i.qty).join(', ')),
      el('p', 'muted', paymentLabel(order)
        + (order.customer_email ? ' · ' + order.customer_email : '')));
    const ctl = el('div', 'row-gap');
    ctl.appendChild(el('span', '', 'Status:'));
    ctl.appendChild(statusSelect(order, async (status, select) => {
      const result = await changeOrderStatus(order, status);
      if (!result.ok) { toast('⛔ ' + result.error); select.value = order.status; }
      else { toast('✅ #' + order.id + ' → ' + status); refreshAdmin(); }
    }));
    ctl.appendChild(orderChatButton(order, 'rider', true));
    row.appendChild(ctl);
    wrap.appendChild(row);
  }
}
function renderAdminCatalogue() {
  const restWrap = $('adminRestList');
  restWrap.replaceChildren();
  for (const r of state.restaurants) {
    const row = el('div', 'admin-row row-between');
    row.appendChild(el('span', '', (r.emoji || '🍽️') + ' ' + r.name + ' · ' + r.cuisine + ' · ⭐' + Number(r.rating).toFixed(1)));
    const actions = el('span', 'row-gap');
    const edit = el('button', 'pill-btn', '✏️ Edit'); edit.type = 'button';
    edit.addEventListener('click', () => fillRestaurantForm(r));
    const del = el('button', 'pill-btn', '🗑️'); del.type = 'button';
    del.addEventListener('click', () => deleteRestaurant(r));
    actions.append(edit, del);
    row.appendChild(actions);
    restWrap.appendChild(row);
  }
  const menuWrap = $('adminMenuList');
  menuWrap.replaceChildren();
  for (const r of state.restaurants) {
    for (const m of r.menu) {
      const row = el('div', 'admin-row row-between');
      row.appendChild(el('span', '', (m.emoji || '🍽️') + ' ' + m.name + ' — ' + r.name + ' · ' + money(m.price) + (m.is_veg ? ' 🌱' : '')));
      const actions = el('span', 'row-gap');
      const edit = el('button', 'pill-btn', '✏️ Edit'); edit.type = 'button';
      edit.addEventListener('click', () => fillMenuForm(r, m));
      const del = el('button', 'pill-btn', '🗑️'); del.type = 'button';
      del.addEventListener('click', () => deleteMenuItem(r, m));
      actions.append(edit, del);
      row.appendChild(actions);
      menuWrap.appendChild(row);
    }
  }
  const select = $('amRestaurant');
  select.replaceChildren(...state.restaurants.map((r) => {
    const opt = el('option', '', r.name); opt.value = String(r.id); return opt;
  }));
}
function persistLocalCatalogue() {
  if (!state.configured) store.set('restaurants_override', state.restaurants);
}
function fillRestaurantForm(r) {
  $('arId').value = r.id; $('arName').value = r.name; $('arCuisine').value = r.cuisine;
  $('arEmoji').value = r.emoji || ''; $('arRating').value = r.rating;
  $('arMins').value = r.delivery_mins; $('arFee').value = r.delivery_fee;
  $('arGradient').value = r.gradient || ''; $('arDesc').value = r.description || '';
  $('arOpen').checked = r.is_open !== false;
  $('restForm').scrollIntoView({ behavior: 'smooth' });
}
function fillMenuForm(r, m) {
  $('amId').value = m.id; $('amRestaurant').value = String(r.id);
  $('amName').value = m.name; $('amDesc').value = m.description || '';
  $('amPrice').value = m.price; $('amCategory').value = m.category || '';
  $('amEmoji').value = m.emoji || ''; $('amVeg').checked = !!m.is_veg;
  $('amAvailable').checked = m.available !== false;
  $('amAllergens').value = m.allergens || '';
  $('amCalories').value = (m.calories === null || m.calories === undefined) ? '' : m.calories;
  $('menuForm').scrollIntoView({ behavior: 'smooth' });
}
async function reloadRestaurants() {
  if (state.configured) {
    const { status, data } = await api('restaurants');
    if (status === 200) state.restaurants = data.restaurants;
  }
  populateCuisines();
  renderHome();
  loadPopularAndPromos();
  if (state.adminUnlocked) renderAdminCatalogue();
}
async function saveRestaurant(ev) {
  ev.preventDefault();
  const payload = {
    id: $('arId').value ? Number($('arId').value) : undefined,
    name: $('arName').value.trim(), cuisine: $('arCuisine').value.trim() || 'Mixed',
    emoji: $('arEmoji').value.trim() || '🍽️', rating: Number($('arRating').value) || 4.5,
    delivery_mins: Number($('arMins').value) || 30, delivery_fee: Number($('arFee').value) || 0,
    gradient: $('arGradient').value.trim() || 'linear-gradient(135deg,#f97316,#dc2626)',
    description: $('arDesc').value.trim(), is_open: $('arOpen').checked,
  };
  if (!payload.name) return;
  if (state.configured) {
    const { status, data } = await api('admin_restaurant', { method: 'POST', admin: true, body: payload });
    if (status >= 300) { toast('⛔ ' + (data.error || 'Save failed')); return; }
  } else if (payload.id) {
    Object.assign(restaurantById(payload.id), payload);
    persistLocalCatalogue();
  } else {
    state.restaurants.push({ ...payload, id: Date.now(), menu: [] });
    persistLocalCatalogue();
  }
  toast('✅ ' + payload.name);
  $('restForm').reset(); $('arId').value = ''; $('arOpen').checked = true;
  await reloadRestaurants();
}
async function deleteRestaurant(r) {
  if (!window.confirm('Delete ' + r.name + ' and its menu?')) return;
  if (state.configured) {
    const { status, data } = await api('admin_restaurant', { method: 'DELETE', admin: true, qs: '&id=' + r.id });
    if (status >= 300) { toast('⛔ ' + (data.error || 'Delete failed')); return; }
  } else {
    state.restaurants = state.restaurants.filter((x) => x.id !== r.id);
    persistLocalCatalogue();
  }
  toast('🗑️ ' + r.name);
  await reloadRestaurants();
}
async function saveMenuItem(ev) {
  ev.preventDefault();
  const payload = {
    id: $('amId').value ? Number($('amId').value) : undefined,
    restaurant_id: Number($('amRestaurant').value),
    name: $('amName').value.trim(), description: $('amDesc').value.trim(),
    price: Number($('amPrice').value), category: $('amCategory').value.trim() || 'Mains',
    emoji: $('amEmoji').value.trim() || '🍽️', is_veg: $('amVeg').checked,
    available: $('amAvailable').checked,
    allergens: $('amAllergens').value.trim(),
    calories: $('amCalories').value === '' ? null : Number($('amCalories').value),
  };
  if (!payload.name || !(payload.price >= 0)) return;
  if (state.configured) {
    const { status, data } = await api('admin_menu_item', { method: 'POST', admin: true, body: payload });
    if (status >= 300) { toast('⛔ ' + (data.error || 'Save failed')); return; }
  } else {
    const r = restaurantById(payload.restaurant_id);
    if (!r) return;
    if (payload.id) {
      for (const rest of state.restaurants) {
        const idx = rest.menu.findIndex((m) => String(m.id) === String(payload.id));
        if (idx >= 0) rest.menu.splice(idx, 1);
      }
      r.menu.push({ ...payload });
    } else {
      r.menu.push({ ...payload, id: Date.now() });
    }
    persistLocalCatalogue();
  }
  toast('✅ ' + payload.name);
  $('menuForm').reset(); $('amId').value = ''; $('amAvailable').checked = true;
  await reloadRestaurants();
}
async function deleteMenuItem(r, m) {
  if (!window.confirm('Delete ' + m.name + '?')) return;
  if (state.configured) {
    const { status, data } = await api('admin_menu_item', { method: 'DELETE', admin: true, qs: '&id=' + m.id });
    if (status >= 300) { toast('⛔ ' + (data.error || 'Delete failed')); return; }
  } else {
    r.menu = r.menu.filter((x) => x.id !== m.id);
    persistLocalCatalogue();
  }
  toast('🗑️ ' + m.name);
  await reloadRestaurants();
}

/* ---------- rider ---------- */
async function loadRiderOrders() {
  const pw = $('riderPass').value.trim();
  if (pw) { try { sessionStorage.setItem('le_admin_pw', pw); } catch (_) {} }
  let orders = null;
  if (state.configured) {
    const { status, data } = await api('orders', { admin: true });
    if (status === 200) orders = data.orders;
    else { $('riderMsg').textContent = '⛔ ' + (data.error || 'Wrong password'); return; }
  } else {
    orders = state.orders;
    $('riderMsg').textContent = demoNote();
  }
  const actionable = orders.filter((o) => ['placed', 'preparing', 'ready', 'on_the_way'].includes(o.status));
  const wrap = $('riderList');
  wrap.replaceChildren();
  $('riderEmpty').classList.toggle('hidden', actionable.length > 0);
  for (const order of actionable) {
    const row = el('div', 'order-row stack');
    const head = el('div', 'row-between');
    head.append(el('strong', '', '#' + order.id + ' · ' + (order.restaurant_name || '')),
      el('span', 'status-chip status-' + order.status, STATUS_LABELS[order.status]));
    row.append(head, el('p', 'muted',
      '📍 ' + order.address + ' · ' + order.customer_name + ' · ' + order.phone
      + (order.rider_name ? ' · 🛵 ' + order.rider_name : '')
      + ' · ' + (order.items || []).map((i) => i.name + ' ×' + i.qty).join(', ')));
    const actions = el('div', 'row-gap');
    const riderName = () => $('riderName').value.trim() || 'Rider';
    const mkBtn = (label, status) => {
      const btn = el('button', 'primary-btn', label);
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        const result = await changeOrderStatus(order, status, riderName());
        if (!result.ok) toast('⛔ ' + result.error);
        else { toast('✅ #' + order.id + ' → ' + status); loadRiderOrders(); }
      });
      return btn;
    };
    if (order.status === 'preparing') actions.appendChild(mkBtn('✅ Accept + ready', 'ready'));
    if (order.status === 'ready') {
      const accept = el('button', 'pill-btn', '🙋 Accept order');
      accept.type = 'button';
      accept.addEventListener('click', async () => {
        const result = await changeOrderStatus(order, 'ready', riderName());
        toast(result.ok ? '🙋 Accepted #' + order.id : '⛔ ' + result.error);
        if (result.ok) loadRiderOrders();
      });
      actions.append(accept, mkBtn('🛵 Picked up', 'on_the_way'));
    }
    if (order.status === 'on_the_way') actions.appendChild(mkBtn('😋 Delivered', 'delivered'));
    actions.appendChild(orderChatButton(order, 'rider', true));
    row.appendChild(actions);
    wrap.appendChild(row);
  }
}

/* ---------- init ---------- */
async function loadData() {
  try {
    const { status, data } = await api('restaurants');
    if (status === 200 && data.configured && Array.isArray(data.restaurants)) {
      state.configured = true;
      state.restaurants = data.restaurants;
      if (data.integrations) state.integrations = { ...state.integrations, ...data.integrations };
    }
  } catch (_) { /* offline / file:// — demo mode */ }
  if (!state.configured) {
    state.restaurants = store.get('restaurants_override', null) || JSON.parse(JSON.stringify(SEED_RESTAURANTS));
    const banner = $('demoBanner');
    banner.textContent = '🧪 ' + demoNote();
    banner.classList.remove('hidden');
  }
  populateCuisines();
  renderHome();
  renderCartBadge();
  renderLoyalty();
  renderNotifBadge();
  const order = trackingOrder();
  if (order) state.mapProgress = STATUS_PROGRESS[order.status] ?? 0;
  startTrackingLoops();
  await restoreSession();
  prefillCheckoutFromProfile();
  renderStripeNote();
  refreshDbNotifications();
  await handleStripeReturn();
}

/* Return from Stripe Checkout: ?payment=success|cancel&order=N&session_id=cs_...
   The server verifies the session (paid + amount + order ref) before the
   order is confirmed; here we just show the outcome and sync local state. */
async function handleStripeReturn() {
  let params;
  try { params = new URLSearchParams(window.location.search); } catch (_) { return; }
  const payment = params.get('payment');
  const orderId = params.get('order');
  if (!payment || !orderId) return;
  const sessionId = params.get('session_id') || '';
  try { window.history.replaceState({}, '', window.location.pathname); } catch (_) {}
  if (!state.configured) { toast('⚠️ ' + t('stripeVerifyFailed')); return; }
  try {
    const { status, data } = await api('stripe_return', {
      method: 'POST',
      body: { order_id: Number(orderId), result: payment, session_id: sessionId },
    });
    if (status === 200 && data.order) {
      const order = data.order;
      state.orders = [order, ...state.orders.filter((o) => String(o.id) !== String(order.id))].slice(0, 50);
      state.trackingId = order.id;
      store.set('orders', state.orders);
      store.set('trackingId', state.trackingId);
      if (data.paid) {
        if (typeof data.loyalty_balance === 'number') {
          state.loyalty = data.loyalty_balance;
          store.set('loyalty', state.loyalty);
          renderLoyalty();
        }
        state.cart = { restaurantId: null, items: {} };
        state.promo = '';
        saveCart();
        renderCartBadge();
        notify('🎉 ' + t('stripeSuccess') + ' #' + order.id,
          (order.restaurant_name || '') + ' · ' + money(order.total));
        toast('🎉 ' + t('stripeSuccess'));
      } else if (data.cancelled) {
        toast('✕ ' + t('stripeCancelled'));
      } else {
        toast('⏳ ' + t('stripeVerifyFailed'));
      }
      showView('orders');
      startTrackingLoops();
      return;
    }
    toast('⚠️ ' + ((data && data.error) || t('stripeVerifyFailed')));
  } catch (_) {
    toast('⚠️ ' + t('stripeVerifyFailed'));
  }
}

function init() {
  applyLanguage();
  applyTheme();
  $('langBtn').addEventListener('click', () => {
    state.lang = state.lang === 'my' ? 'en' : 'my';
    applyLanguage(); populateCuisines(); renderHome(); renderPopular(); renderCart(); renderHistory(); renderMore(); renderApiLog(); renderStripeNote(); renderTracking();
    if (state.currentRestaurantId) { renderRestaurantHead(); renderMenu(); }
  });
  $('darkBtn').addEventListener('click', () => { state.dark = !state.dark; applyTheme(); });
  $('notifBtn').addEventListener('click', () => showView('more'));
  $('navHome').addEventListener('click', () => showView('home'));
  $('navCart').addEventListener('click', () => showView('cart'));
  $('navOrders').addEventListener('click', () => showView('orders'));
  $('navMore').addEventListener('click', () => showView('more'));
  ['searchInput', 'cuisineFilter', 'priceFilter', 'ratingFilter', 'vegToggle', 'favOnlyToggle']
    .forEach((id) => $(id).addEventListener('input', renderHome));
  $('backBtn').addEventListener('click', () => showView('home'));
  $('favBtnDetail').addEventListener('click', () => toggleFavourite(state.currentRestaurantId));
  $('chatOpenBtn').addEventListener('click', () => {
    const r = restaurantById(state.currentRestaurantId);
    openChat({ orderId: null, restaurantId: r.id, title: r.name });
  });
  $('reviewForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const rid = state.currentRestaurantId;
    const review = {
      author: $('reviewAuthor').value.trim() || 'Guest',
      rating: Number($('reviewRating').value),
      comment: $('reviewComment').value.trim(),
      created_at: new Date().toISOString(),
    };
    let saved = false;
    if (state.configured) {
      try {
        const { status } = await api('review', { method: 'POST', body: { restaurant_id: rid, ...review } });
        saved = status === 201;
      } catch (_) {}
    }
    if (!saved) {
      const list = state.reviewsLocal[rid] || (state.reviewsLocal[rid] = []);
      list.unshift(review);
      store.set('reviews', state.reviewsLocal);
    }
    $('reviewComment').value = '';
    toast('⭐ ' + (state.lang === 'my' ? 'ကျေးဇူးတင်ပါတယ်!' : 'Thanks for your review!'));
    renderReviews();
  });
  $('clearCartBtn').addEventListener('click', () => {
    state.cart = { restaurantId: null, items: {} };
    state.promo = '';
    saveCart(); renderCartBadge(); renderCart();
  });
  $('promoApplyBtn').addEventListener('click', applyPromoFromInput);
  $('distanceSelect').addEventListener('change', renderCart);
  const toggleCardFields = () => $('cardFields').classList.toggle('hidden', !$('payCard').checked);
  $('payCard').addEventListener('change', toggleCardFields);
  $('payCash').addEventListener('change', toggleCardFields);
  $('payStripe').addEventListener('change', toggleCardFields);
  toggleCardFields();
  renderStripeNote();
  $('scheduleToggle').addEventListener('change', () =>
    $('scheduleWrap').classList.toggle('hidden', !$('scheduleToggle').checked));
  $('checkoutForm').addEventListener('submit', placeOrder);
  $('simulateBtn').addEventListener('click', advanceLocalOrder);
  $('cancelOrderBtn').addEventListener('click', async () => {
    const order = trackingOrder();
    if (!order) return;
    if (!window.confirm(t('cancelOrder') + ' #' + order.id + '?')) return;
    if (order.local || !state.configured) { setOrderStatusLocal(order, 'cancelled'); return; }
    const { status, data } = await api('cancel_order',
      { method: 'POST', body: { id: order.id, phone: order.phone } });
    if (status === 200 && data.order) {
      Object.assign(order, data.order);
      store.set('orders', state.orders);
      notify('Order #' + order.id, STATUS_LABELS.cancelled);
      toast('✕ ' + t('cancelOrder') + ' #' + order.id);
      renderTracking(); renderHistory();
    } else toast('⛔ ' + ((data && data.error) || 'Cancel failed'));
  });
  document.querySelectorAll('.tip-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const order = trackingOrder();
      if (!order) return;
      const amount = Number(btn.dataset.tip);
      if (order.local || !state.configured) {
        order.tip = amount; store.set('orders', state.orders);
        toast('🛵 ' + money(amount) + ' (demo)'); renderTracking(); return;
      }
      const { status, data } = await api('tip_order',
        { method: 'POST', body: { id: order.id, phone: order.phone, amount } });
      if (status === 200 && data.order) {
        Object.assign(order, data.order);
        store.set('orders', state.orders);
        toast('🛵 ' + money(amount) + ' (demo)'); renderTracking();
      } else toast('⛔ ' + ((data && data.error) || 'Tip failed'));
    });
  });
  $('trackChatBtn').addEventListener('click', () => {
    const order = trackingOrder();
    if (order) openChat({ orderId: order.id, restaurantId: order.restaurant_id, title: 'Rider · #' + order.id });
  });
  $('adminOpenBtn').addEventListener('click', () => showView('admin'));
  $('riderOpenBtn').addEventListener('click', () => { showView('rider'); loadRiderOrders(); });
  $('adminBackBtn').addEventListener('click', () => showView('more'));
  $('riderBackBtn').addEventListener('click', () => showView('more'));
  $('adminLoginBtn').addEventListener('click', adminUnlock);
  $('adminRefreshBtn').addEventListener('click', refreshAdmin);
  $('restForm').addEventListener('submit', saveRestaurant);
  $('arResetBtn').addEventListener('click', () => { $('restForm').reset(); $('arId').value = ''; $('arOpen').checked = true; });
  $('menuForm').addEventListener('submit', saveMenuItem);
  $('promoForm').addEventListener('submit', savePromo);
  $('amResetBtn').addEventListener('click', () => { $('menuForm').reset(); $('amId').value = ''; $('amAvailable').checked = true; });
  $('riderRefreshBtn').addEventListener('click', loadRiderOrders);
  $('chatCloseBtn').addEventListener('click', closeChat);
  $('chatRefreshBtn').addEventListener('click', () => renderChat(true));
  $('chatSendBtn').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') sendChat(); });
  $('accountBtn').addEventListener('click', () => showView('account'));
  $('accountOpenBtn').addEventListener('click', () => showView('account'));
  $('ownerOpenBtn').addEventListener('click', () => showView('owner'));
  $('accountBackBtn').addEventListener('click', () => showView('more'));
  $('ownerBackBtn').addEventListener('click', () => showView('more'));
  $('apiLogOpenBtn').addEventListener('click', () => showView('apilog'));
  $('apiLogBackBtn').addEventListener('click', () => showView('more'));
  $('apiLogSearch').addEventListener('input', renderApiLog);
  document.querySelectorAll('.api-log-tab').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.apiLogTab = btn.dataset.tab;
      renderApiLog();
      if (state.apiLogTab === 'server' && !state.serverApiLogLoaded && adminPassword()) {
        loadServerApiLog();
      }
    }));
  document.querySelectorAll('.api-log-filter').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.apiLogFilter = btn.dataset.filter;
      if (state.apiLogTab === 'server' && (state.serverApiLogLoaded || adminPassword())) {
        loadServerApiLog();
      } else renderApiLog();
    }));
  $('apiLogServerLoadBtn').addEventListener('click', loadServerApiLog);
  $('apiLogAdminPass').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') loadServerApiLog();
  });
  $('apiLogExportBtn').addEventListener('click', exportApiLog);
  $('apiLogClearBtn').addEventListener('click', () => {
    if (state.apiLogTab === 'server') { clearServerApiLog(); return; }
    state.apiLog = [];
    store.set('apiLog', state.apiLog);
    renderApiLog();
  });
  $('showLoginBtn').addEventListener('click', () => {
    $('loginForm').classList.remove('hidden'); $('registerForm').classList.add('hidden');
  });
  $('showRegisterBtn').addEventListener('click', () => {
    $('registerForm').classList.remove('hidden'); $('loginForm').classList.add('hidden');
  });
  $('loginForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (await authSubmit('login', {
      email: $('loginEmail').value.trim(), password: $('loginPassword').value,
    }, $('accountMsg'))) renderAccount();
  });
  $('registerForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (await authSubmit('register', {
      name: $('regName').value.trim(), email: $('regEmail').value.trim(),
      password: $('regPassword').value, phone: $('regPhone').value.trim(),
      address: $('regAddress').value.trim(),
    }, $('accountMsg'))) renderAccount();
  });
  $('profileForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const { status, data } = await api('profile_update', {
      method: 'POST',
      body: {
        name: $('profileName').value.trim(), phone: $('profilePhone').value.trim(),
        address: $('profileAddress').value.trim(),
      },
    });
    if (status === 200) {
      setSession(state.token, data.user);
      $('profileMsg').textContent = '✅ Saved';
      /* Force checkout fields to the saved profile. */
      $('coName').value = data.user.name || '';
      $('coPhone').value = data.user.phone || '';
      $('coAddress').value = data.user.address || '';
    } else $('profileMsg').textContent = '⛔ ' + (data.error || 'Save failed');
  });
  $('logoutBtn').addEventListener('click', async () => {
    try { await api('logout', { method: 'POST', body: {} }); } catch (_) {}
    setSession('', null);
    renderAccount();
    toast('👋 Logged out');
  });
  $('ownerLoginForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (await authSubmit('login', {
      email: $('ownerEmail').value.trim(), password: $('ownerPassword').value,
    }, $('ownerMsg'))) {
      if (state.user.role !== 'owner') {
        $('ownerMsg').textContent = '⛔ That is a customer account, not a restaurant owner.';
      }
      renderOwner();
    }
  });
  $('ownerRefreshBtn').addEventListener('click', loadOwnerDashboard);
  $('ownerChatBtn').addEventListener('click', () => {
    const restaurant = state.ownerRestaurant;
    const restaurantId = restaurant ? restaurant.id
      : (state.user && state.user.restaurant_id);
    if (!restaurantId) { toast('⛔ Restaurant not loaded yet'); return; }
    openChat({
      orderId: null,
      restaurantId,
      title: (restaurant ? restaurant.name : t('chatRestaurant')),
      asSender: 'restaurant',
      admin: false,
    });
  });
  $('ownerOpenToggle').addEventListener('change', async () => {
    const { status, data } = await api('owner_restaurant', {
      method: 'POST', body: { is_open: $('ownerOpenToggle').checked },
    });
    if (status === 200) {
      toast(data.restaurant.is_open ? '🟢 Open for orders' : '🔴 Closed');
      await reloadRestaurants();
      loadOwnerDashboard();
    } else toast('⛔ ' + (data.error || 'Update failed'));
  });
  $('ownerMenuForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const payload = {
      id: $('omId').value ? Number($('omId').value) : undefined,
      name: $('omName').value.trim(), description: $('omDesc').value.trim(),
      price: Number($('omPrice').value), category: $('omCategory').value.trim() || 'Mains',
      emoji: $('omEmoji').value.trim() || '🍽️', is_veg: $('omVeg').checked,
      available: $('omAvailable').checked,
      allergens: $('omAllergens').value.trim(),
      calories: $('omCalories').value === '' ? null : Number($('omCalories').value),
    };
    const { status, data } = await api('owner_menu_item', { method: 'POST', body: payload });
    if (status >= 300) { toast('⛔ ' + (data.error || 'Save failed')); return; }
    toast('✅ ' + payload.name);
    $('ownerMenuForm').reset(); $('omId').value = ''; $('omAvailable').checked = true;
    await reloadRestaurants();
    loadOwnerDashboard();
  });
  $('omResetBtn').addEventListener('click', () => {
    $('ownerMenuForm').reset(); $('omId').value = ''; $('omAvailable').checked = true;
  });
  $('postcodeBtn').addEventListener('click', () => {
    const ll = postcodeAreaLatLng($('coPostcode').value);
    if (!ll) {
      $('locationMsg').textContent = '⚠️ Enter a London postcode area like SE10, E15 or SW4.';
      return;
    }
    setCustomerLoc(ll[0], ll[1], true);
  });
  ['coLat', 'coLng'].forEach((id) => $(id).addEventListener('change', () => {
    const lat = Number($('coLat').value); const lng = Number($('coLng').value);
    if (Number.isFinite(lat) && Number.isFinite(lng)) setCustomerLoc(lat, lng, true);
  }));
  /* Round-2: meal planner + ETA estimate + admin CSV export (demo, free) */
  const mpBtn = $('mpBtn');
  if (mpBtn) mpBtn.addEventListener('click', async () => {
    const box = $('mpResult'); box.replaceChildren(el('p', 'muted', '…'));
    try {
      const { status, data } = await api('meal_plan', { method: 'POST', body: {
        budgetGBP: Number($('mpBudget').value) || 30,
        people: Number($('mpPeople').value) || 2, vegOnly: $('mpVeg').checked } });
      const plans = (data.mealPlan && data.mealPlan.plans) || [];
      if (status !== 200 || !plans.length) { box.replaceChildren(el('p', 'muted', t('noMealPlan'))); return; }
      box.replaceChildren(...plans.map((pl) => {
        const card = el('div', 'card stack');
        card.append(el('strong', '', pl.restaurant + ' · £' + Number(pl.total_with_delivery).toFixed(2)
          + ' ' + t('inclDelivery') + ' (£' + Number(pl.per_person).toFixed(2) + ' ' + t('perPerson') + ')'));
        card.append(el('p', 'muted', pl.items.map((i) => i.name + ' £' + Number(i.price).toFixed(2)).join(' + ')));
        return card;
      }));
    } catch (_) { box.replaceChildren(el('p', 'muted', t('noMealPlan'))); }
  });
  const etaBtn = $('etaBtn');
  if (etaBtn) etaBtn.addEventListener('click', async () => {
    try {
      const { data } = await api('eta_estimate', { method: 'POST', body: {
        distanceKm: Number($('etaKm').value) || 3,
        itemCount: Number($('etaItems').value) || 2, peak: $('etaPeak').checked } });
      const e = data.eta || {};
      $('etaResult').textContent = '🛵 ' + e.windowMins[0] + '–' + e.windowMins[1] + ' min ('
        + t('prep') + ' ' + e.prepMins + ' + ' + t('travel') + ' ' + e.travelMins + ') · demo';
    } catch (_) { $('etaResult').textContent = '⛔'; }
  });
  const csvBtn = $('exportCsvBtn');
  if (csvBtn) csvBtn.addEventListener('click', async () => {
    const { status, data } = await api('export_orders_csv', { admin: true });
    if (status !== 200 || !data.csv) { toast('⛔ ' + (data.error || 'Export failed — unlock admin first')); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data.csv], { type: 'text/csv' }));
    a.download = data.filename || 'linn-eats-orders.csv'; a.click();
    URL.revokeObjectURL(a.href); toast('⬇️ CSV ' + (data.rows || 0));
  });
  /* Round-3: group split + order-by planner + admin open/close (demo/free) */
  const gsBtn = $('gsBtn');
  if (gsBtn) gsBtn.addEventListener('click', async () => {
    try {
      const { data } = await api('group_split', { method: 'POST', body: {
        totalGBP: Number($('gsTotal').value) || 0, people: Number($('gsPeople').value) || 2 } });
      const s = data.split || {};
      $('gsResult').textContent = '👥 £' + Number(s.totalGBP).toFixed(2) + ' ÷ ' + s.people
        + ' = ' + (s.shares || []).map((x) => '£' + Number(x.amountGBP).toFixed(2)).join(' · ')
        + ' ' + t('each') + ' · demo';
    } catch (_) { $('gsResult').textContent = '⛔'; }
  });
  const obBtn = $('obBtn');
  if (obBtn) obBtn.addEventListener('click', async () => {
    try {
      const { status, data } = await api('delivery_window', { method: 'POST', body: {
        desiredTime: $('obTime').value, distanceKm: Number($('obKm').value) || 3 } });
      const w = data.window || {};
      $('obResult').textContent = status === 200
        ? '⏰ ' + w.orderByTime + ' – ' + w.latestOrderTime + ' → ' + w.desiredTime + ' · demo'
        : '⛔ ' + (data.error || '');
    } catch (_) { $('obResult').textContent = '⛔'; }
  });
  const roBtn = $('roBtn');
  if (roBtn) roBtn.addEventListener('click', async () => {
    const { status, data } = await api('admin_restaurant_open', { method: 'POST', admin: true, body: {
      id: Number($('roId').value) || 0, is_open: $('roOpen').checked } });
    $('roResult').textContent = status === 200 && data.restaurant
      ? '✅ ' + data.restaurant.name + ' · ' + (data.restaurant.is_open ? 'open' : 'closed')
      : '⛔ ' + (data.error || 'Unlock admin first');
    if (status === 200 && typeof reloadRestaurants === 'function') reloadRestaurants();
  });

  /* Round-4: dietary search + ranking + loyalty value (demo/free) */
  const dietBtn = $('dietBtn');
  if (dietBtn) dietBtn.addEventListener('click', async () => {
    const box = $('dietResult');
    try {
      const { data } = await api('dietary_search', { method: 'POST', body: {
        avoidAllergens: $('dietAvoid').value.trim(),
        maxCalories: Number($('dietKcal').value) || undefined,
        vegOnly: $('dietVeg').checked } });
      const dishes = (data.dietary && data.dietary.dishes) || [];
      box.replaceChildren(...(dishes.length ? dishes.slice(0, 10).map((d) =>
        el('p', 'muted', d.dish + ' · ' + d.restaurant + ' · £' + Number(d.price).toFixed(2)
          + (d.calories ? ' · ' + d.calories + ' kcal' : '')
          + (d.allergenInfoKnown ? ' · ⚠️ ' + d.allergens.join(', ') : ' · allergen info unknown')))
        : [el('p', 'muted', t('noDishes'))]));
    } catch (_) { box.replaceChildren(el('p', 'muted', t('noDishes'))); }
  });
  const rankBtn = $('rankBtn');
  if (rankBtn) rankBtn.addEventListener('click', async () => {
    const box = $('rankResult');
    try {
      const { data } = await api('restaurant_ranking', { method: 'POST', body: { limit: 6 } });
      const rows = (data.ranking && data.ranking.ranked) || [];
      box.replaceChildren(...rows.map((r) => el('p', 'muted',
        '#' + r.rank + ' ' + r.restaurant + ' · ⭐ ' + r.rating + ' · 🛵 ' + r.delivery_mins
        + ' min · £' + Number(r.delivery_fee).toFixed(2) + ' · score ' + r.score + ' · demo')));
    } catch (_) { box.replaceChildren(el('p', 'muted', '⛔')); }
  });
  const lvBtn = $('lvBtn');
  if (lvBtn) lvBtn.addEventListener('click', async () => {
    try {
      const { data } = await api('loyalty_value', { method: 'POST', body: {
        points: Number($('lvPoints').value) || 0 } });
      const l = data.loyalty || {};
      $('lvResult').textContent = '⭐ ' + l.points + ' ' + t('points') + ' · '
        + (l.bestRewardNow ? l.bestRewardNow.label : '—')
        + (l.nextTier ? ' · +' + l.nextTier.pointsNeeded + ' → ' + l.nextTier.label : '')
        + ' · demo';
    } catch (_) { $('lvResult').textContent = '⛔'; }
  });
  loadData();
}
document.addEventListener('DOMContentLoaded', init);
}
