/* =========================================================
   STATIC REFERENCE DATA (NagorikBondhu v5.0)
   12 City Corporations, 64 Districts, Govt & Hospital Fees,
   Universal Search Index
   ========================================================= */
const NBData = {
  CITY_CORPS: [
    { code: 'DNCC', nameBn: 'ঢাকা উত্তর (DNCC)', nameEn: 'Dhaka North (DNCC)', officeBn: 'গুলশান-২ নগর ভবন, জোন ১–১০ (সবার ঢাকা)', officeEn: 'Gulshan-2 Nagar Bhaban, Zones 1–10 (Shobar Dhaka)', helpline: '16106', portal: 'https://dncc.gov.bd', wards: '54 Wards' },
    { code: 'DSCC', nameBn: 'ঢাকা দক্ষিণ (DSCC)', nameEn: 'Dhaka South (DSCC)', officeBn: 'ফুলবাড়িয়া নগর ভবন, জোন ১–১০', officeEn: 'Fulbaria Nagar Bhaban, Zones 1–10', helpline: '09611000999', portal: 'https://dscc.gov.bd', wards: '75 Wards' },
    { code: 'CCC', nameBn: 'চট্টগ্রাম (CCC)', nameEn: 'Chattogram (CCC)', officeBn: 'টাইগারপাস নগর ভবন, চট্টগ্রাম', officeEn: 'Tigerpass Nagar Bhaban, Chattogram', helpline: '16104', portal: 'https://ccc.org.bd', wards: '41 Wards' },
    { code: 'KCC', nameBn: 'খুলনা (KCC)', nameEn: 'Khulna (KCC)', officeBn: 'নগর ভবন, খুলনা', officeEn: 'Nagar Bhaban, Khulna', helpline: '041-720171', portal: 'https://khulnacity.org', wards: '31 Wards' },
    { code: 'RCC', nameBn: 'রাজশাহী (RCC)', nameEn: 'Rajshahi (RCC)', officeBn: 'নগর ভবন, গ্রীনপ্লাজা, রাজশাহী', officeEn: 'Nagar Bhaban, Green Plaza, Rajshahi', helpline: '0721-772111', portal: 'https://erajshahi.portal.gov.bd', wards: '30 Wards' },
    { code: 'SCC', nameBn: 'সিলেট (SCC)', nameEn: 'Sylhet (SCC)', officeBn: 'নগর ভবন, বন্দরবাজার, সিলেট', officeEn: 'Nagar Bhaban, Bandarbazar, Sylhet', helpline: '0821-716011', portal: 'https://scc.gov.bd', wards: '42 Wards' },
    { code: 'BCC', nameBn: 'বরিশাল (BCC)', nameEn: 'Barishal (BCC)', officeBn: 'নগর ভবন, বরিশাল', officeEn: 'Nagar Bhaban, Barishal', helpline: '0431-2177500', portal: 'https://barisalcity.gov.bd', wards: '30 Wards' },
    { code: 'RpCC', nameBn: 'রংপুর (RpCC)', nameEn: 'Rangpur (RpCC)', officeBn: 'নগর ভবন, রংপুর', officeEn: 'Nagar Bhaban, Rangpur', helpline: '0521-63060', portal: 'https://rpcc.gov.bd', wards: '33 Wards' },
    { code: 'COCC', nameBn: 'কুমিল্লা (COCC)', nameEn: 'Cumilla (COCC)', officeBn: 'নগর ভবন, কান্দিরপাড়, কুমিল্লা', officeEn: 'Nagar Bhaban, Kandirpar, Cumilla', helpline: '081-76400', portal: 'https://cocc.gov.bd', wards: '27 Wards' },
    { code: 'NCC', nameBn: 'নারায়ণগঞ্জ (NCC)', nameEn: 'Narayanganj (NCC)', officeBn: 'নগর ভবন, নারায়ণগঞ্জ', officeEn: 'Nagar Bhaban, Narayanganj', helpline: '02-7648400', portal: 'https://ncc.gov.bd', wards: '27 Wards' },
    { code: 'GCC', nameBn: 'গাজীপুর (GCC)', nameEn: 'Gazipur (GCC)', officeBn: 'নগর ভবন, গাজীপুর', officeEn: 'Nagar Bhaban, Gazipur', helpline: '02-49270011', portal: 'https://gcc.gov.bd', wards: '57 Wards' },
    { code: 'MCC', nameBn: 'ময়মনসিংহ (MCC)', nameEn: 'Mymensingh (MCC)', officeBn: 'নগর ভবন, ময়মনসিংহ', officeEn: 'Nagar Bhaban, Mymensingh', helpline: '091-66400', portal: 'https://mcc.gov.bd', wards: '33 Wards' }
  ],

  DIVISIONS_DISTRICTS: {
    'ঢাকা / Dhaka': ['ঢাকা (সাভার/আশুলিয়া)', 'গাজীপুর', 'নারায়ণগঞ্জ', 'টাঙ্গাইল', 'নরসিংদী', 'মানিকগঞ্জ', 'মুন্সীগঞ্জ', 'কিশোরগঞ্জ', 'ফরিদপুর', 'গোপালগঞ্জ', 'মাদারীপুর', 'রাজবাড়ী', 'শরীয়তপুর'],
    'চট্টগ্রাম / Chattogram': ['চট্টগ্রাম', 'কক্সবাজার', 'কুমিল্লা', 'ব্রাহ্মণবাড়িয়া', 'চাঁদপুর', 'ফেনী', 'লক্ষ্মীপুর', 'নোয়াখালী', 'বান্দরবান', 'খাগড়াছড়ি', 'রাঙ্গামাটি'],
    'রাজশাহী / Rajshahi': ['রাজশাহী', 'বগুড়া', 'পাবনা', 'সিরাজগঞ্জ', 'নাটোর', 'নওগাঁ', 'চাঁপাইনবাবগঞ্জ', 'জয়পুরহাট'],
    'খুলনা / Khulna': ['খুলনা', 'যশোর', 'সাতক্ষীরা', 'বাগেরহাট', 'কুষ্টিয়া', 'চুয়াডাঙ্গা', 'ঝিনাইদহ', 'মাগুরা', 'মেহেরপুর', 'নড়াইল'],
    'সিলেট / Sylhet': ['সিলেট', 'মৌলভীবাজার', 'হবিগঞ্জ', 'সুনামগঞ্জ'],
    'বরিশাল / Barishal': ['বরিশাল', 'ভোলা', 'পটুয়াখালী', 'পিরোজপুর', 'বরগুনা', 'ঝালকাঠি'],
    'রংপুর / Rangpur': ['রংপুর', 'দিনাজপুর', 'গাইবান্ধা', 'কুড়িগ্রাম', 'লালমনিরহাট', 'নীলফামারী', 'পঞ্চগড়', 'ঠাকুরগাঁও'],
    'ময়মনসিংহ / Mymensingh': ['ময়মনসিংহ', 'জামালপুর', 'নেত্রকোণা', 'শেরপুর']
  },

  MAJOR_DISTRICTS: [
    'ঢাকা', 'চট্টগ্রাম', 'সিলেট', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'রংপুর', 'ময়মনসিংহ', 'গাজীপুর', 'নারায়ণগঞ্জ', 'কুমিল্লা'
  ],

  GOVT_FEES: [
    {
      titleBn: 'ই-পাসপোর্ট (৪৮ পৃষ্ঠা, ৫ বছর সাধারণ)',
      titleEn: 'e-Passport (48p, 5yr Regular)',
      fee: '৳৪,০২৫',
      portal: 'https://epassport.gov.bd',
      docs: ['NID / জন্ম নিবন্ধন সনদ', 'অনলাইন আবেদনের সামারি কপি', 'ব্যাংক / এ-চালান পেমেন্ট স্লিপ']
    },
    {
      titleBn: 'ড্রাইভিং লাইসেন্স (স্মার্ট কার্ড)',
      titleEn: 'Driving License (Smart Card)',
      fee: '৳২,৫৪২ (অপেশাদার)',
      portal: 'https://bsp.brta.gov.bd',
      docs: ['NID কপি', 'রেজিস্টার্ড ডাক্তারের মেডিকেল সার্টিফিকেট', 'লার্নার লাইসেন্স ও ইউটিলিটি বিল']
    },
    {
      titleBn: 'জন্ম নিবন্ধন (BDRIS)',
      titleEn: 'Birth Registration (BDRIS)',
      fee: '৳৫০ – ৳১০০',
      portal: 'https://bdris.gov.bd',
      docs: ['EPI টিকা কার্ড / হাসপাতালের ছাড়পত্র', 'পিতা-মাতার NID কপি', 'হোল্ডিং ট্যাক্স পরিশোধের রসিদ']
    },
    {
      titleBn: 'জমির নামজারি (ই-মিউটেশন)',
      titleEn: 'Land Mutation (e-Mutation)',
      fee: '৳১,১৭০ (মোট সরকারি ফি)',
      portal: 'https://mutation.land.gov.bd',
      docs: ['রেজিস্টার্ড দলিলের কপি', 'খতিয়ান (CS/SA/RS/BS)', 'NID ও পাসপোর্ট সাইজ ছবি']
    },
    {
      titleBn: 'ট্রেড লাইসেন্স (সিটি কর্পোরেশন)',
      titleEn: 'Trade License (City Corp)',
      fee: '৳১,৫০০ – ৳৫,০০০+',
      portal: 'https://dncc.gov.bd',
      docs: ['NID কপি', 'দোকান ভাড়া চুক্তিপত্র / হোল্ডিং ট্যাক্স', 'পাসপোর্ট সাইজ ছবি']
    }
  ],

  HOSPITAL_FEES: [
    { test: 'CBC (Complete Blood Count)', fee: '৳১৫০', hospitals: 'DMCH, Suhrawardy, Kurmitola' },
    { test: 'Digital Chest X-Ray', fee: '৳২০০', hospitals: 'DMCH, Suhrawardy, Kurmitola' },
    { test: 'ECG (12-Lead)', fee: '৳৮০', hospitals: 'All Govt Medical Hospitals' },
    { test: 'Ultrasonography (Whole Abdomen)', fee: '৳২২০', hospitals: 'DMCH, Kurmitola General' },
    { test: 'Dengue NS1 Antigen', fee: '৳৫০', hospitals: 'All Govt Hospitals' }
  ],

  SEARCH_ITEMS: [
    { id: 's_comp', tab: 'complaints', titleBn: 'অভিযোগপত্র দাখিল ও ট্র্যাকিং', titleEn: 'File & Track a Civic Complaint', catBn: 'অভিযোগ', catEn: 'Complaints', keys: 'complaint complain ovijog অভিযোগ রাস্তা ড্রেন ঘুষ দুর্নীতি waterlogging road waste corruption' },
    { id: 's_city', tab: 'cityhub', sub: 'projects', titleBn: '১২ সিটি কর্পোরেশন ও ৬৪ জেলা প্রকল্প', titleEn: '12 City Corps & 64 Districts Hub', catBn: 'সিটি হাব', catEn: 'City Hub', keys: 'city corporation dncc dscc ccc district zila সিটি কর্পোরেশন জেলা প্রকল্প মশক ফগিং fogging dengue' },
    { id: 's_dig', tab: 'cityhub', sub: 'digging', titleBn: 'রাস্তা খোঁড়াখুঁড়ি পারমিট ট্র্যাকার', titleEn: 'Road Digging Permit Tracker', catBn: 'সিটি হাব', catEn: 'City Hub', keys: 'digging road cut wasa desco titas রাস্তা খোঁড়াখুঁড়ি পারমিট' },
    { id: 's_tax', tab: 'cityhub', sub: 'taxcalc', titleBn: 'হোল্ডিং ট্যাক্স ও ট্রেড লাইসেন্স হিসাব', titleEn: 'Holding Tax & Trade License Estimator', catBn: 'সিটি হাব', catEn: 'City Hub', keys: 'tax holding trade license vat হোল্ডিং ট্যাক্স ট্রেড লাইসেন্স কর' },
    { id: 's_tkt', tab: 'cityhub', sub: 'tickets', titleBn: '২৪-ঘণ্টা সড়কবাতি, ড্রেন ও ফুটপাত টিকিট', titleEn: '24h Streetlight, Drain & Footpath Ticket', catBn: 'সিটি হাব', catEn: 'City Hub', keys: 'ticket streetlight drain footpath সড়কবাতি ড্রেন ফুটপাত ময়লা' },
    { id: 's_bud', tab: 'cityhub', sub: 'budget', titleBn: 'ওয়ার্ড বাজেট অগ্রাধিকার ভোট', titleEn: 'Participatory Ward Budget Poll', catBn: 'সিটি হাব', catEn: 'City Hub', keys: 'budget ward poll vote বাজেট ওয়ার্ড ভোট' },
    { id: 's_blood', tab: 'health', titleBn: 'রক্তদাতা অনুসন্ধান ও সরকারি হাসপাতাল ফি', titleEn: 'Blood Donors & Govt Hospital Fees', catBn: 'স্বাস্থ্য', catEn: 'Health', keys: 'blood donor health hospital dengue cbc xray রক্ত রক্তদাতা হাসপাতাল ডেঙ্গু' },
    { id: 's_fees', tab: 'fees', titleBn: 'সরকারি ফি (পাসপোর্ট, লাইসেন্স, নামজারি)', titleEn: 'Official Govt Fees & Checklist', catBn: 'সরকারি ফি', catEn: 'Govt Fees', keys: 'fee passport driving license birth mutation nid পাসপোর্ট লাইসেন্স জন্ম নিবন্ধন নামজারি ফি' },
    { id: 's_gd', tab: 'legal', titleBn: 'পুলিশ জিডি (GD) খসড়া ও লিগ্যাল এইড ১৬৪৩০', titleEn: 'Police GD Draft & Free Legal Aid', catBn: 'জিডি ও আইন', catEn: 'Legal', keys: 'gd police thana legal aid lost phone nid জিডি থানা পুলিশ আইন হারানো ১৬৪৩০' },
    { id: 's_land', tab: 'land', titleBn: 'জমি পরিমাপ কনভার্টার ও বাড়িভাড়া চুক্তিপত্র', titleEn: 'Land Converter & House Rent Agreement', catBn: 'জমি ও ভাড়া', catEn: 'Land & Rent', keys: 'land shotok katha bigha rent agreement জমি শতক কাঠা বিঘা বাড়িভাড়া চুক্তি' },
    { id: 's_brta', tab: 'commute', titleBn: 'BRTA বাস ভাড়া যাচাই ও GPS SOS', titleEn: 'BRTA Bus Fare Checker & GPS SOS', catBn: 'যাতায়াত', catEn: 'Commute', keys: 'brta bus fare commute sos gps বাস ভাড়া যাতায়াত অতিরিক্ত ভাড়া' },
    { id: 's_map', tab: 'map', titleBn: 'স্মার্ট সমস্যা মানচিত্র (পিন ও আপভোট)', titleEn: 'Live Civic Issue Map', catBn: 'মানচিত্র', catEn: 'Map', keys: 'map hazard pin location মানচিত্র ম্যাপ পিন গর্ত জলাবদ্ধতা' },
    { id: 's_lb', tab: 'leaderboard', titleBn: 'নাগরিক লিডারবোর্ড, সাপ্তাহিক মিশন ও কুইজ', titleEn: 'Civic Leaderboard, Missions & Daily Quiz', catBn: 'কমিউনিটি', catEn: 'Community', keys: 'leaderboard mission quiz points kudos rank লিডারবোর্ড মিশন কুইজ পয়েন্ট র‍্যাংক' },
    { id: 's_sos', action: 'sos', titleBn: 'তাৎক্ষণিক জরুরি SOS ডিসপ্যাচ (৯৯৯ / ফায়ার / দুদক)', titleEn: 'Emergency SOS Dispatch (999 / Fire / ACC)', catBn: 'জরুরি', catEn: 'Emergency', keys: 'sos 999 fire ambulance police bribe gas emergency আগুন ফায়ার পুলিশ অ্যাম্বুলেন্স গ্যাস ঘুষ ৯৯৯ ১৬১৬৩' }
  ]
};
