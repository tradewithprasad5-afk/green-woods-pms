import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function getAdminApp() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Firebase Admin credentials are not configured");
  const parsed = JSON.parse(raw);
  if (parsed.project_id !== "green-woods-pms") throw new Error("Firebase Admin credentials must belong to Green Woods");
  return getApps()[0] || initializeApp({
    credential: cert({ ...parsed, private_key: String(parsed.private_key).replace(/\\n/g, "\n") }),
    projectId: "green-woods-pms",
  });
}

export function getAdminDb() {
  return getFirestore(getAdminApp());
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}
