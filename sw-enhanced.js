// Enhanced Service Worker for AI Pharmacy Scanner PWA
// Supports offline scanning, model caching, and intelligent cache strategies

const CACHE_VERSION = "v2";
const CACHE_NAMES = {
  STATIC: `ai-pharmacy-scanner-static-${CACHE_VERSION}`,
  DYNAMIC: `ai-pharmacy-scanner-dynamic-${CACHE_VERSION}`,
  MODELS: `ai-pharmacy-scanner-models-${CACHE_VERSION}`,
  API: `ai-pharmacy-scanner-api-${CACHE_VERSION}`,
};

const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.ico",
];

// Assets to cache on install (CSS, JS, fonts)
const CACHEABLE_EXTENSIONS = [".css", ".js", ".woff2", ".woff", ".ttf", ".eot"];

// Install event - cache static assets
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker...");
  
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAMES.STATIC);
        await cache.addAll(STATIC_ASSETS);
        console.log("[SW] Static assets cached");
        
        // Skip waiting to activate immediately
        self.skipWaiting();
      } catch (error) {
        console.error("[SW] Install error:", error);
      }
    })()
  );
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  console.log("[SW] Activating service worker...");
  
  event.waitUntil(
    (async () => {
      try {
        const cacheNames = await caches.keys();
        const oldCaches = cacheNames.filter(
          (name) => !Object.values(CACHE_NAMES).includes(name)
        );
        
        await Promise.all(oldCaches.map((name) => caches.delete(name)));
        console.log("[SW] Old caches cleaned up");
        
        // Claim all clients
        self.clients.claim();
      } catch (error) {
        console.error("[SW] Activate error:", error);
      }
    })()
  );
});

// Fetch event - intelligent caching strategy
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // Skip chrome extensions and other non-http(s) requests
  if (!url.protocol.startsWith("http")) {
    return;
  }

  // Strategy 1: API calls - Network first, fallback to cache
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(networkFirstStrategy(request, CACHE_NAMES.API));
    return;
  }

  // Strategy 2: ONNX models - Cache first, never expire
  if (
    url.pathname.includes(".onnx") ||
    url.pathname.includes("models") ||
    url.pathname.includes("weights")
  ) {
    event.respondWith(cacheFirstStrategy(request, CACHE_NAMES.MODELS));
    return;
  }

  // Strategy 3: Static assets (CSS, JS, fonts) - Cache first
  if (CACHEABLE_EXTENSIONS.some((ext) => url.pathname.endsWith(ext))) {
    event.respondWith(cacheFirstStrategy(request, CACHE_NAMES.STATIC));
    return;
  }

  // Strategy 4: HTML pages - Network first, fallback to cache
  if (url.pathname.endsWith(".html") || url.pathname === "/") {
    event.respondWith(networkFirstStrategy(request, CACHE_NAMES.DYNAMIC));
    return;
  }

  // Strategy 5: Everything else - Stale while revalidate
  event.respondWith(staleWhileRevalidateStrategy(request));
});

/**
 * Cache first strategy: Try cache, fallback to network
 * Best for: Static assets, models, images
 */
async function cacheFirstStrategy(request, cacheName) {
  try {
    const cached = await caches.match(request);
    if (cached) {
      console.log(`[SW] Cache hit: ${request.url}`);
      return cached;
    }

    const response = await fetch(request);
    if (!response || response.status !== 200) {
      return response;
    }

    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
    console.log(`[SW] Cached: ${request.url}`);
    
    return response;
  } catch (error) {
    console.error(`[SW] Cache first error for ${request.url}:`, error);
    return caches.match(request) || new Response("Offline - Resource not available", { status: 503 });
  }
}

/**
 * Network first strategy: Try network, fallback to cache
 * Best for: API calls, HTML pages
 */
async function networkFirstStrategy(request, cacheName) {
  try {
    const response = await fetch(request);
    
    if (!response || response.status !== 200) {
      const cached = await caches.match(request);
      return cached || response;
    }

    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
    console.log(`[SW] Network response cached: ${request.url}`);
    
    return response;
  } catch (error) {
    console.log(`[SW] Network failed, using cache for ${request.url}`);
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    
    return new Response("Offline - No cached response available", { status: 503 });
  }
}

/**
 * Stale while revalidate strategy: Return cache immediately, update in background
 * Best for: Images, non-critical resources
 */
async function staleWhileRevalidateStrategy(request) {
  const cached = await caches.match(request);

  const fetchPromise = fetch(request).then((response) => {
    if (!response || response.status !== 200) {
      return response;
    }

    const cache = caches.open(CACHE_NAMES.DYNAMIC);
    cache.then((c) => c.put(request, response.clone()));
    
    return response;
  });

  return cached || fetchPromise;
}

// Handle messages from clients (e.g., for cache management)
self.addEventListener("message", (event) => {
  const { type, payload } = event.data;

  if (type === "CLEAR_CACHE") {
    event.waitUntil(
      (async () => {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
        console.log("[SW] All caches cleared");
        event.ports[0].postMessage({ success: true });
      })()
    );
  }

  if (type === "GET_CACHE_SIZE") {
    event.waitUntil(
      (async () => {
        let totalSize = 0;
        const cacheNames = await caches.keys();
        
        for (const name of cacheNames) {
          const cache = await caches.open(name);
          const keys = await cache.keys();
          
          for (const request of keys) {
            const response = await cache.match(request);
            if (response) {
              const blob = await response.blob();
              totalSize += blob.size;
            }
          }
        }
        
        console.log(`[SW] Total cache size: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
        event.ports[0].postMessage({ size: totalSize });
      })()
    );
  }

  if (type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Background sync for offline scans (future enhancement)
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-scans") {
    event.waitUntil(
      (async () => {
        try {
          // Retrieve offline scans from IndexedDB
          // Sync them with the server
          console.log("[SW] Syncing offline scans...");
        } catch (error) {
          console.error("[SW] Sync error:", error);
        }
      })()
    );
  }
});

console.log("[SW] Service worker loaded");
