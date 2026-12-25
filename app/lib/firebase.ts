import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCSKJAPS2iCi50BZdTuVZYRhc9B0VtgRfg",
  authDomain: "green-woods-pms.firebaseapp.com",
  projectId: "green-woods-pms",
  storageBucket: "green-woods-pms.firebasestorage.app",
  messagingSenderId: "763660116191",
  appId: "1:763660116191:web:d1053df38b590586d9c96a",
  measurementId: "G-8W2YQR49PF",
};

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
