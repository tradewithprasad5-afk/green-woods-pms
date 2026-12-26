import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export function getAdminDb() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Firebase Admin credentials are not configured");
  const parsed = JSON.parse(raw);
  if (parsed.project_id !== "green-woods-pms") throw new Error("Firebase Admin credentials must belong to Green Woods");
  const app = getApps()[0] || initializeApp({
    credential: cert({ ...parsed, private_key: String(parsed.private_key).replace(/\\n/g, "\n") }),
    projectId: "green-woods-pms",
  });
  return getFirestore(app);
}
