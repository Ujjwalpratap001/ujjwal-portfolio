const API_ORIGIN = "https://api.monkeytype.com";
const CACHE_SECONDS = 120;
const DAY_MS = 86_400_000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function allowedIngestOrigin(origin) {
  return origin === "https://monkeytype.com" || origin === "https://www.monkeytype.com";
}

function corsHeaders(origin, isIngest = false) {
  if (isIngest && allowedIngestOrigin(origin || "")) {
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "Content-Type, X-Typing-Token",
      "access-control-max-age": "86400",
      "vary": "Origin",
    };
  }
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "Content-Type",
  };
}

async function monkeytypeGet(path, env) {
  if (!env.MONKEYTYPE_APEKEY) throw new Error("MONKEYTYPE_APEKEY is not configured in the Worker.");

  const cache = globalThis.caches && globalThis.caches.default;
  const cacheRequest = new Request("https://monkeytype-api-cache.invalid/" + path.replace(/^\//, ""));
  if (cache) {
    const cached = await cache.match(cacheRequest);
    if (cached) return { payload: await cached.json(), fromCache: true };
  }

  const response = await fetch(API_ORIGIN + "/" + path.replace(/^\//, ""), {
    headers: {
      Authorization: "ApeKey " + env.MONKEYTYPE_APEKEY,
      Accept: "application/json",
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload && typeof payload.message === "string" ? payload.message : "Monkeytype API returned HTTP " + response.status;
    throw new Error(message);
  }

  if (cache) {
    const cachedResponse = new Response(JSON.stringify(payload), {
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=" + CACHE_SECONDS,
      },
    });
    try {
      await cache.put(cacheRequest, cachedResponse);
    } catch {
      // Cache API is an optimization; the Worker still works without it.
    }
  }
  return { payload, fromCache: false };
}

function dataOf(result) {
  return result && result.payload ? result.payload.data : undefined;
}

function activityCountForDate(activity, date) {
  if (!activity || !Array.isArray(activity.testsByDays) || typeof activity.lastDay !== "number") return 0;
  const last = new Date(activity.lastDay);
  if (!Number.isFinite(last.getTime())) return 0;
  const lastUtc = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const target = Date.parse(date + "T00:00:00.000Z");
  const offset = Math.round((lastUtc - target) / DAY_MS);
  const index = activity.testsByDays.length - 1 - offset;
  const value = activity.testsByDays[index];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function activityMap(activity) {
  const map = new Map();
  if (!activity || !Array.isArray(activity.testsByDays) || typeof activity.lastDay !== "number") return map;
  const last = new Date(activity.lastDay);
  if (!Number.isFinite(last.getTime())) return map;
  const lastUtc = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const values = activity.testsByDays;
  values.forEach((value, index) => {
    if (typeof value !== "number" || value < 0) return;
    const stamp = lastUtc - (values.length - 1 - index) * DAY_MS;
    map.set(new Date(stamp).toISOString().slice(0, 10), value);
  });
  return map;
}

async function ensureActivityBaseline(env, date) {
  const exists = await env.DB.prepare("SELECT date_utc FROM activity_baseline WHERE date_utc = ?")
    .bind(date).first();
  if (exists) return;

  let baseline = 0;
  try {
    const response = await monkeytypeGet("users/currentTestActivity", env);
    baseline = activityCountForDate(dataOf(response), date);
  } catch {
    // The baseline remains zero if the activity endpoint is temporarily unavailable.
  }
  await env.DB.prepare(
    "INSERT OR IGNORE INTO activity_baseline (date_utc, api_tests_at_start) VALUES (?, ?)",
  ).bind(date, baseline).run();
}

function safeNumber(value, name, max) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0 || number > max) {
    throw new Error("Invalid " + name + " value.");
  }
  return number;
}

async function ingest(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (!allowedIngestOrigin(origin)) return json({ error: "Only requests from Monkeytype are accepted." }, 403, corsHeaders(origin, true));
  if (!env.INGEST_TOKEN) return json({ error: "INGEST_TOKEN is not configured in the Worker." }, 503, corsHeaders(origin, true));

  const supplied = request.headers.get("X-Typing-Token") || "";
  if (supplied.length !== env.INGEST_TOKEN.length || supplied !== env.INGEST_TOKEN) {
    return json({ error: "Invalid companion token." }, 401, corsHeaders(origin, true));
  }
  if (!env.DB) return json({ error: "The D1 database binding is missing." }, 503, corsHeaders(origin, true));

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400, corsHeaders(origin, true));
  }

  const testId = typeof body.testId === "string" ? body.testId : "";
  if (!/^[a-z0-9-]{20,80}$/i.test(testId)) return json({ error: "Invalid testId." }, 400, corsHeaders(origin, true));

  let words, letters, keyPresses;
  try {
    words = safeNumber(body.words, "words", 10000);
    letters = safeNumber(body.letters, "letters", 50000);
    keyPresses = safeNumber(body.keyPresses, "keyPresses", 75000);
  } catch (error) {
    return json({ error: error.message }, 400, corsHeaders(origin, true));
  }
  if (letters > keyPresses || words > keyPresses) {
    return json({ error: "Typing totals cannot exceed key presses." }, 400, corsHeaders(origin, true));
  }

  const now = Date.now();
  const requestedTimestamp = Number(body.timestamp);
  const timestamp = Number.isFinite(requestedTimestamp) &&
    requestedTimestamp >= now - MAX_AGE_MS &&
    requestedTimestamp <= now + 60_000
    ? Math.floor(requestedTimestamp)
    : now;
  const dateUtc = new Date(timestamp).toISOString().slice(0, 10);

  await env.DB.prepare(
    "INSERT OR IGNORE INTO typing_totals (id, words, letters, key_presses, tests_tracked, tracked_since, last_test_at) VALUES (1, 0, 0, 0, 0, NULL, NULL)",
  ).run();

  await ensureActivityBaseline(env, dateUtc);

  const inserted = await env.DB.prepare(
    "INSERT OR IGNORE INTO typing_tests (test_id, timestamp, date_utc, words, letters, key_presses) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(testId, timestamp, dateUtc, words, letters, keyPresses).run();

  const wasInserted = Number(inserted.meta && inserted.meta.changes) > 0;
  if (wasInserted) {
    await env.DB.prepare(
      "UPDATE typing_totals SET words = words + ?, letters = letters + ?, key_presses = key_presses + ?, tests_tracked = tests_tracked + 1, tracked_since = COALESCE(tracked_since, ?), last_test_at = MAX(COALESCE(last_test_at, 0), ?) WHERE id = 1",
    ).bind(words, letters, keyPresses, dateUtc, timestamp).run();
  }

  const totals = await env.DB.prepare(
    "SELECT words, letters, key_presses AS keyPresses, tests_tracked AS testsTracked, tracked_since AS trackedSince, last_test_at AS lastTestAt FROM typing_totals WHERE id = 1",
  ).first();

  return json({
    accepted: true,
    duplicate: !wasInserted,
    dateUtc,
    tracking: totals || null,
  }, 200, corsHeaders(origin, true));
}

async function dashboard(env) {
  if (!env.DB) throw new Error("The D1 database binding is missing. Follow the deployment guide to bind DB.");
  if (!env.MONKEYTYPE_APEKEY) throw new Error("MONKEYTYPE_APEKEY is not configured in the Worker.");

  await env.DB.prepare(
    "INSERT OR IGNORE INTO typing_totals (id, words, letters, key_presses, tests_tracked, tracked_since, last_test_at) VALUES (1, 0, 0, 0, 0, NULL, NULL)",
  ).run();

  const [statsResult, profileResult, latestResult, activityResult] = await Promise.allSettled([
    monkeytypeGet("users/stats", env),
    monkeytypeGet("users/prataap/profile", env),
    monkeytypeGet("results/last", env),
    monkeytypeGet("users/currentTestActivity", env),
  ]);

  const stats = statsResult.status === "fulfilled" ? dataOf(statsResult.value) : null;
  const profile = profileResult.status === "fulfilled" ? dataOf(profileResult.value) : null;
  const latest = latestResult.status === "fulfilled" ? dataOf(latestResult.value) : null;
  const activity = profile && profile.testActivity
    ? profile.testActivity
    : (activityResult.status === "fulfilled" ? dataOf(activityResult.value) : null);

  const apiDays = activityMap(activity);
  // Snapshot the upstream daily counts before any browser-companion events arrive.
  // Later totals use max(upstream, baseline + locally tracked) to avoid double counting.
  if (apiDays.size > 0) {
    const baselineStatements = [...apiDays.entries()].map(([date, count]) =>
      env.DB.prepare("INSERT OR IGNORE INTO activity_baseline (date_utc, api_tests_at_start) VALUES (?, ?)").bind(date, count),
    );
    for (let index = 0; index < baselineStatements.length; index += 100) {
      await env.DB.batch(baselineStatements.slice(index, index + 100));
    }
  }
  const [baselineRows, trackedRows, totals] = await Promise.all([
    env.DB.prepare("SELECT date_utc, api_tests_at_start FROM activity_baseline").all(),
    env.DB.prepare("SELECT date_utc, COUNT(*) AS tests FROM typing_tests GROUP BY date_utc").all(),
    env.DB.prepare("SELECT words, letters, key_presses AS keyPresses, tests_tracked AS testsTracked, tracked_since AS trackedSince, last_test_at AS lastTestAt FROM typing_totals WHERE id = 1").first(),
  ]);

  const baselines = new Map((baselineRows.results || []).map((row) => [row.date_utc, Number(row.api_tests_at_start) || 0]));
  const tracked = new Map((trackedRows.results || []).map((row) => [row.date_utc, Number(row.tests) || 0]));
  const today = new Date();
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = [];
  for (let offset = 370; offset >= 0; offset -= 1) {
    const date = new Date(end - offset * DAY_MS).toISOString().slice(0, 10);
    const apiCount = apiDays.get(date) || 0;
    const trackedCount = tracked.get(date) || 0;
    const baseline = baselines.has(date) ? baselines.get(date) : apiCount;
    const count = Math.max(apiCount, baseline + trackedCount);
    days.push({ date, tests: count });
  }
  const latestActivity = [...days].reverse().find((day) => day.tests > 0);

  const profileData = profile ? {
    name: profile.name,
    addedAt: profile.addedAt,
    xp: profile.xp,
    personalBests: profile.personalBests || null,
  } : null;

  return {
    syncedAt: Date.now(),
    connected: {
      stats: Boolean(stats || (profile && profile.typingStats)),
      profile: Boolean(profile),
      latest: Boolean(latest),
      activity: apiDays.size > 0,
    },
    stats: {
      completedTests: stats && typeof stats.completedTests === "number"
        ? stats.completedTests
        : (profile && profile.typingStats ? profile.typingStats.completedTests : undefined),
      startedTests: stats && typeof stats.startedTests === "number"
        ? stats.startedTests
        : (profile && profile.typingStats ? profile.typingStats.startedTests : undefined),
      timeTyping: stats && typeof stats.timeTyping === "number"
        ? stats.timeTyping
        : (profile && profile.typingStats ? profile.typingStats.timeTyping : undefined),
    },
    profile: profileData,
    latest: latest ? {
      id: latest._id,
      wpm: latest.wpm,
      acc: latest.acc,
      mode: latest.mode,
      mode2: latest.mode2,
      timestamp: latest.timestamp,
      testDuration: latest.testDuration,
      language: latest.language,
    } : null,
    activity: {
      days: apiDays.size > 0 ? days : [],
      latestDate: latestActivity ? latestActivity.date : null,
    },
    tracking: totals || {
      words: 0, letters: 0, keyPresses: 0, testsTracked: 0, trackedSince: null, lastTestAt: null,
    },
    upstream: {
      profileAvailable: Boolean(profile),
      latestAvailable: Boolean(latest),
      activityAvailable: apiDays.size > 0,
      statsError: statsResult.status === "rejected" ? String(statsResult.reason && statsResult.reason.message || "Unavailable") : null,
    },
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      const headers = corsHeaders(origin, url.pathname.endsWith("/ingest"));
      if (url.pathname.endsWith("/ingest") && !allowedIngestOrigin(origin)) {
        return new Response(null, { status: 403, headers });
      }
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === "/api/monkeytype/dashboard" && request.method === "GET") {
      try {
        const result = await dashboard(env);
        return json(result, 200, corsHeaders(origin));
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : "Dashboard is unavailable." }, 503, corsHeaders(origin));
      }
    }

    if (url.pathname === "/api/monkeytype/ingest" && request.method === "POST") {
      return ingest(request, env);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "monkeytype-live-sync" }, 200, corsHeaders(origin));
    }

    return json({ error: "Not found." }, 404, corsHeaders(origin));
  },
};
