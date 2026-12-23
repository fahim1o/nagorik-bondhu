# নাগরিক বন্ধু (NagorikBondhu v5.0) — Citizen & Administration Dual-Portal

## ফোল্ডার স্ট্রাকচার (Folder Structure)
```text
nagorikbondhu_v5/
├── index.html               # নাগরিক পোর্টাল (Web + Mobile Bottom Nav, ক্লিন ৪-মেনু UI)
├── admin.html               # আলাদা প্রশাসন পোর্টাল (/admin — শুধুমাত্র অনুমোদিত কর্মকর্তাদের জন্য)
├── vercel.json              # Clean URLs (/admin), সিকিউরিটি হেডার ও noindex
├── firestore.rules          # রোল-ভিত্তিক Firestore সিকিউরিটি রুলস (RBAC)
├── README_SETUP.md          # সেটআপ ও সিকিউরিটি গাইড
├── css/
│   └── style.css            # মোবাইল-ফার্স্ট রেসপন্সিভ ডিজাইন ও ডার্ক মোড
└── js/
    ├── tailwind-config.js   # Tailwind কাস্টম থিম
    ├── firebase-config.js   # Firebase সংযোগ (nagorikbondhu-4d09e প্রজেক্ট)
    ├── validator.js         # XSS প্রতিরোধ, ফোন নম্বর ও CSV সিকিউরিটি
    ├── data.js              # ১২ সিটি কর্পোরেশন, ৬৪ জেলা, সরকারি ফি ও সার্চ ইনডেক্স
    ├── i18n.js              # বাংলা / ইংরেজি ডিকশনারি
    ├── store.js             # রোল-ভিত্তিক Firestore ও LocalStorage স্টোর
    ├── services.js          # সব নাগরিক সেবা ও টুলস
    ├── app.js               # নাগরিক পোর্টাল কন্ট্রোলার
    └── admin.js             # প্রশাসন পোর্টাল কন্ট্রোলার (ভেরিফিকেশন, CRUD, Audit Log, CSV)
```

---

## ১. GitHub ও Vercel-এ ডিপ্লয় করার নিয়ম
1. `nagorikbondhu_v5` ফোল্ডারের **ভেতরের সব ফাইল ও `css/`, `js/` ফোল্ডার** তোমার `fahim1o/nagorikbondhu` রিপোজিটরির একদম **root-এ** আপলোড/পুশ করো (আগের পুরোনো ফাইলগুলো রিপ্লেস করে দিও)।
2. Vercel অটোমেটিক ডিপ্লয় করে ফেলবে:
   - **নাগরিক পোর্টাল:** `https://nagorikbondhu.vercel.app/`
   - **প্রশাসন পোর্টাল:** `https://nagorikbondhu.vercel.app/admin`

---

## ২. Firebase সিকিউরিটি রুলস পাবলিশ (খুবই জরুরি)
1. **Firebase Console → Firestore Database → Rules**-এ যাও।
2. `firestore.rules` ফাইলের পুরো কোড কপি করে সেখানে পেস্ট করে **Publish** দাও।
3. **Authentication → Settings → Authorized domains**-এ `nagorikbondhu.vercel.app` যুক্ত আছে কিনা নিশ্চিত হও।

---

## ৩. প্রথম প্রশাসন (Super Admin) অ্যাকাউন্ট তৈরি করার নিয়ম
সিকিউরিটির কারণে `/admin` পেজে কোনো Sign Up বাটন রাখা হয়নি—কেউ নিজে থেকে অ্যাডমিন হতে পারবে না। প্রথম অ্যাডমিন বানাতে নিচের ২ ধাপ অনুসরণ করো:

### ধাপ ক: Firebase Auth-এ অফিসিয়াল ইউজার তৈরি
1. **Firebase Console → Authentication → Users → Add user** ক্লিক করো।
2. অফিসিয়াল ইমেইল (যেমন: `admin@nagorikbondhu.gov.bd` বা তোমার নিজস্ব অ্যাডমিন ইমেইল) ও একটি শক্তিশালী পাসওয়ার্ড দিয়ে **Add user** দাও।
3. তৈরি হওয়া ইউজারের **User UID** (যেমন: `xYz123AbC...`) কপি করো।

### ধাপ খ: Firestore-এ `admins` কালেকশনে অনুমোদন দেওয়া
1. **Firebase Console → Firestore Database → Data → Start collection**।
2. Collection ID দাও: **`admins`**
3. **Document ID** ঘরে কপি করা **User UID** পেস্ট করো।
4. নিচের ফিল্ডগুলো অ্যাড করে **Save** দাও:
   - `active` (boolean) = **`true`**
   - `role` (string) = **`super_admin`** *(বিভাগীয় কর্মকর্তার জন্য `dept_officer`)*
   - `name` (string) = **`প্রধান প্রশাসক / Chief Admin`**
   - `department` (string) = **`Central Command (All)`** *(বা নির্দিষ্ট দপ্তর যেমন `DNCC`)*
   - `email` (string) = তোমার অ্যাডমিন ইমেইল

এবার `https://nagorikbondhu.vercel.app/admin`-এ গিয়ে সেই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করলেই **প্রশাসন পোর্টাল** খুলে যাবে! প্রথমবার লগইন করার পর **সিস্টেম টুলস → "প্রাথমিক ডেমো ডেটা সিড করুন"** বাটনে ১ ক্লিক করলে প্রজেক্ট, ম্যাপ পিন, রক্তদাতা ও বাজেট পোল সব Firestore-এ সেট হয়ে যাবে।
