// Verify the admin SDK can initialize and round-trip a Firestore write.
import { config } from "dotenv";
config({ path: ".env.local" });
import { adminDb } from "../lib/firebase-admin";

async function main() {
  const db = adminDb();
  const ref = db.collection("_smoke").doc("admin");
  await ref.set({ at: Date.now(), msg: "hello" });
  const snap = await ref.get();
  console.log("Wrote and read:", snap.data());
  await ref.delete();
  console.log("OK — admin SDK works.");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
