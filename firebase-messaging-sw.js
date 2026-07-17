// firebase-messaging-sw.js
// This file MUST be deployed at the SITE ROOT (same folder as index.html),
// not inside a subfolder, or Firebase Cloud Messaging will not find it.

importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js");

// Keep this in sync with FIREBASE_CONFIG in the main app file.
firebase.initializeApp({
  apiKey: "AIzaSyCPpZbNS8Hfam66dK4XuVRzYGkyZKW5A2I",
  authDomain: "audit-2e2d3.firebaseapp.com",
  projectId: "audit-2e2d3",
  storageBucket: "audit-2e2d3.firebasestorage.app",
  messagingSenderId: "184630795484",
  appId: "1:184630795484:web:db6c6a501751d3bfcea819"
});

const messaging = firebase.messaging();

// --- PWA offline app-shell caching -----------------------------------
const CACHE_NAME = "board-shell-v1";
const APP_SHELL = ["/", "/community-board-2-6-2.html", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch((e) => console.error("Precache failed:", e)))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Network-first for navigations/app files so users always get the latest
// build when online; falls back to the cached shell when offline.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/community-board-2-6-2.html")))
  );
});

// Handles notifications that arrive while the app/browser is closed or in the background.
messaging.onBackgroundMessage((payload) => {
  const title = (payload.notification && payload.notification.title) || (payload.data && payload.data.title) || "The Board";
  const body = (payload.notification && payload.notification.body) || (payload.data && payload.data.message) || "";
  const icon = (payload.data && payload.data.imageUrl) || undefined;
  self.registration.showNotification(title, {
    body,
    icon,
    badge: icon,
    data: payload.data || {}
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((list) => {
      if (list.length > 0) return list[0].focus();
      return clients.openWindow("/");
    })
  );
});
