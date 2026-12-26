/// Swahili-first copy with English fallback.
/// Full .arb files live in assets/l10n/ (app_sw.arb / app_en.arb) for
/// gen_l10n; this typed accessor keeps screens readable without codegen.
class S {
  final bool sw;
  const S(this.sw);
  String get home => sw ? 'Nyumbani' : 'Home';
  String get menu => sw ? 'Menyu' : 'Menu';
  String get cart => sw ? 'Kikapu' : 'Cart';
  String get favorites => sw ? 'Vipendwa' : 'Favorites';
  String get account => sw ? 'Akaunti' : 'Account';
  String get greeting => sw ? 'Habari, Karibu 👋' : 'Hello, Welcome 👋';
  String get searchHint => sw ? 'Tafuta pilau, mishkaki, urojo…' : 'Search pilau, mishkaki, urojo…';
  String get addToCart => sw ? 'Weka Kikapuni' : 'Add to Cart';
  String get viewDish => sw ? 'Tazama sahani' : 'View dish';
  String get orderNow => sw ? 'Oda Sasa' : 'Order Now';
  String get checkout => sw ? 'Endelea Kulipa' : 'Checkout';
  String get trackOrder => sw ? 'Fuatilia Oda' : 'Track Order';
  String get reorder => sw ? 'Oda Tena' : 'Order Again';
  String get popular => sw ? 'Zinazovuma' : 'Trending';
  String get viewAll => sw ? 'View All' : 'View All';
  String get ourChefs => sw ? 'Mpishi Wetu' : 'Our Chefs';
  String get rewards => sw ? 'Pointi za Bongo' : 'Bongo Points';
  String get rewardsBody => sw
      ? 'Kusanya pointi kila oda, fungua zawadi'
      : 'Earn points with every order, unlock rewards';
  String get join => sw ? 'Jiunge' : 'Join';
  String get emptyCart => sw
      ? 'Kikapu chako ni kitupu — kama sahani baada ya chakula kitamu. 🍽️'
      : 'Your cart is empty — like a plate after a tasty meal. 🍽️';
  String get addedToast => sw ? 'Imeongezwa kikapuni 🛒' : 'Added to cart 🛒';
  String get subtotal => sw ? 'Jumla ndogo' : 'Subtotal';
  String get delivery => sw ? 'Usafiri' : 'Delivery';
  String get discount => sw ? 'Punguzo' : 'Discount';
  String get grandTotal => sw ? 'Jumla kubwa' : 'Grand total';
  String get promoHint => sw ? 'Msimbo wa punguzo (KARIBU50)' : 'Promo code (KARIBU50)';
  String get description => sw ? 'Maelezo' : 'Description';
  String get ingredients => sw ? 'Viungo' : 'Ingredients';
  String get readMore => sw ? 'Soma zaidi' : 'Read more';
  String get showLess => sw ? 'Funga' : 'Show less';
  String get myOrders => sw ? 'Oda Zangu' : 'My Orders';
  String get noOrders => sw ? 'Huna oda bado' : 'No orders yet';
  String get noOrdersBody => sw
      ? 'Oda zako zitakaa hapa, kwenye simu hii.'
      : 'Your orders will live here, on this phone.';
  String get openMenu => sw ? 'Fungua menyu' : 'Open menu';
  String get help => sw ? 'Msaada' : 'Help';
  String get ourStory => sw ? 'Dar yetu' : 'Our story';
  String get language => sw ? 'Lugha' : 'Language';
  String get darkMode => sw ? 'Hali ya Giza' : 'Dark mode';
  String get logout => sw ? 'Toka' : 'Log out';
  String get myAddresses => sw ? 'Anwani Zangu' : 'My Addresses';
  String get payments => sw ? 'Malipo' : 'Payments';
  String get offlineBanner => sw
      ? 'Hakuna mtandao — unatumia data iliyohifadhiwa'
      : 'No internet — using saved data';
  String get pullRefresh => sw ? 'Vuta kupakia' : 'Pull to refresh';
  String get all => sw ? 'Zote' : 'All';
  String get new_ => sw ? 'Mpya' : 'New';
  String get placeOrder => sw ? 'Weka Oda' : 'Place Order';
  String get orderReceived => sw ? 'Imepokelewa! 🎉' : 'Received! 🎉';
  String get follow => sw ? 'Fuatilia' : 'Follow';
  String get following => sw ? 'Unafuata' : 'Following';
  String get call => sw ? 'Piga' : 'Call';
  String get whatsapp => 'WhatsApp';
  String get etaArrives => sw ? 'Itafika' : 'Arrives';
  String get stageReceived => sw ? 'Mapokezi' : 'Received';
  String get stageCooking => sw ? 'Jiko' : 'Kitchen';
  String get stageRoad => sw ? 'Njiani' : 'On the road';
  String get stageDelivered => sw ? 'Imefika' : 'Delivered';
  String get cookingNow => sw ? 'anapika…' : 'is cooking…';
  String get cashOnDelivery => sw ? 'Fedha Taslimu' : 'Cash on delivery';
  String get orderNote => sw ? 'Maelekezo ya oda (hiari)' : 'Order note (optional)';
  String get home_ => sw ? 'Nyumbani' : 'Home';
  String get skip => sw ? 'Ruka' : 'Skip';
  String get start => sw ? 'Anza' : 'Start';
  String get next => sw ? 'Endelea' : 'Next';
  String get back => sw ? 'Rudi' : 'Back';
  String get save => sw ? 'Hifadhi' : 'Save';
  String get cancel => sw ? 'Ghairi' : 'Cancel';
  String get remove => sw ? 'Ondoa' : 'Remove';
  String get undo => sw ? 'Rudisha' : 'Undo';
  String get send => sw ? 'Tuma' : 'Send';
  String get points => sw ? 'Pointi' : 'Points';
  String get guest => sw ? 'Mgeni' : 'Guest';
  String get signInGoogle => sw ? 'Ingia na Google' : 'Sign in with Google';
  String get continueGuest => sw ? 'Endelea kama mgeni' : 'Continue as guest';
  String get deliverySpeed => sw ? 'Kasi ya usafiri' : 'Delivery speed';
  String get fast => sw ? 'Haraka 30dk' : 'Fast 30min';
  String get normal => sw ? 'Kawaida 60dk' : 'Normal 60min';
  String get pickup => sw ? 'Kuchukua Kariakoo' : 'Pickup Kariakoo';
  String get free => sw ? 'bure' : 'free';
  String get paymentMethod => sw ? 'Njia ya malipo' : 'Payment method';
  String get address => sw ? 'Anwani' : 'Address';
  String get addAddress => sw ? '+ Ongeza' : '+ Add';
  String get zone => sw ? 'Mtaa' : 'Area';
  String get landmark => sw ? 'Mahali penyewe' : 'Landmark';
  String get name => sw ? 'Jina lako' : 'Your name';
  String get phone => sw ? 'Namba ya simu' : 'Phone number';
  String get categories => sw ? 'Makundi' : 'Categories';
  String get chefProfile => sw ? 'Wasifu wa Mpishi' : 'Chef profile';
  String get dishesByChef => sw ? 'Sahani zake' : 'Their dishes';
  String get storyTitle => sw ? 'Dar yetu' : 'Our story';
  String get values => sw ? 'Thamani zetu' : 'Our values';
  String get faq => sw ? 'Maswali yanayoulizwa' : 'FAQ';
  String get contactUs => sw ? 'Wasiliana nasi' : 'Contact us';
  String get email => sw ? 'Barua pepe' : 'Email';
  String get version => 'Bongo Foodie 1.0.0 · Dar es Salaam';
}
