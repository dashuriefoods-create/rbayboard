// netlify/functions/send-push.js
//
// Sends a real push notification (via Firebase Cloud Messaging) to every
// subscribed device whose saved category/sub-category preferences match
// the notice being sent. This runs server-side because sending FCM
// messages requires a Firebase service account, which must never be
// exposed to the browser.
//
// SETUP REQUIRED (one-time):
// 1. In the Firebase console: Project settings -> Service accounts ->
//    "Generate new private key". This downloads a JSON file.
// 2. In Netlify: Site settings -> Environment variables -> add
//    FIREBASE_SERVICE_ACCOUNT_KEY, and paste the ENTIRE contents of that
//    JSON file as the value (as one line).
// 3. Also add FIREBASE_PROJECT_ID (same projectId as in the app,
//    currently "audit-2e2d3") if it isn't already inferred from the key.
// 4. Add "firebase-admin" as a dependency (see package.json in this folder).

const admin = require("firebase-admin");

function getApp() {
  if (admin.apps.length) return admin.apps[0];
  const key = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  return admin.initializeApp({
    credential: admin.credential.cert(key)
  });
}

function matches(sub, category, subCategory) {
  if (!category) return true;
  const prefs = sub.subs || {};
  const catKey = category + "|";
  const subKey = category + "|" + (subCategory || "");
  if (prefs.hasOwnProperty(subKey)) return prefs[subKey];
  if (prefs.hasOwnProperty(catKey)) return prefs[catKey];
  return true;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }
  try {
    const notif = JSON.parse(event.body || "{}");
    const app = getApp();
    const projectId = app.options.projectId || app.options.credential.projectId;
    const db = admin.firestore(app);

    const snap = await db.collection("board").doc("pushSubscribers").collection("tokens").get();
    const subscribers = snap.docs.map((d) => d.data());
    const targets = subscribers.filter((s) => matches(s, notif.category, notif.subCategory)).map((s) => s.token).filter(Boolean);

    if (targets.length === 0) {
      return { statusCode: 200, body: JSON.stringify({ sent: 0, message: "No matching subscribers" }) };
    }

    const message = {
      notification: {
        title: notif.title || "The Board",
        body: notif.message || ""
      },
      data: {
        id: notif.id || "",
        category: notif.category || "",
        subCategory: notif.subCategory || "",
        imageUrl: notif.imageUrl || ""
      },
      tokens: targets
    };

    const result = await admin.messaging(app).sendEachForMulticast(message);
    return { statusCode: 200, body: JSON.stringify({ sent: result.successCount, failed: result.failureCount }) };
  } catch (err) {
    console.error("send-push error:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
