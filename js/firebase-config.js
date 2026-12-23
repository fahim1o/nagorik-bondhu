/* =========================================================
   FIREBASE CONFIGURATION (NagorikBondhu v5.0)
   Compat v10 setup for static HTML/JS + Vercel
   Project: nagorikbondhuv2
   ========================================================= */
const firebaseConfig = {
  apiKey: "AIzaSyBpwEIdF9YzKZDaoJtXueWjoG0k8TxN8Ns",
  authDomain: "nagorikbondhuv2.firebaseapp.com",
  projectId: "nagorikbondhuv2",
  storageBucket: "nagorikbondhuv2.firebasestorage.app",
  messagingSenderId: "604442216067",
  appId: "1:604442216067:web:8a6b04e5a1dfe6666e3db6",
  measurementId: "G-P7446863CB"
};

window.IS_FIREBASE_CONFIGURED =
  Boolean(firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_"));

window.fbAuth = null;
window.fbDb = null;

if (window.IS_FIREBASE_CONFIGURED && typeof firebase !== "undefined") {
  try {
    firebase.initializeApp(firebaseConfig);
    window.fbAuth = firebase.auth();
    window.fbDb = firebase.firestore();
  } catch (err) {
    console.error("Firebase init error:", err);
    window.IS_FIREBASE_CONFIGURED = false;
  }
} else {
  console.warn("Firebase unavailable. Running in offline demo mode.");
}
