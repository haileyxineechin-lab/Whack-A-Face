// Firebase setup for Whack-A-Face.
// Loaded from Google's CDN because this site has no build step,
// so bare imports like "firebase/app" would not resolve in the browser.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";

// Firebase web config. These values are meant to be public; access is
// controlled by Firebase security rules, not by keeping them secret.
const firebaseConfig = {
  apiKey: "AIzaSyBmSRG0wfdMPMi6Th87SBnM5HWETKL1SHA",
  authDomain: "whack-a-face.firebaseapp.com",
  projectId: "whack-a-face",
  storageBucket: "whack-a-face.firebasestorage.app",
  messagingSenderId: "1082803791314",
  appId: "1:1082803791314:web:484d91f4b4c5f8c3eed40b",
  measurementId: "G-53B859SZFE"
};

export const app = initializeApp(firebaseConfig);

// Analytics only works in some environments (not file://, not some
// privacy-focused browsers), so check first instead of crashing.
export let analytics = null;
isSupported()
  .then((ok) => { if (ok) analytics = getAnalytics(app); })
  .catch(() => {});
