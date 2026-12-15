import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Activity, Clock3, KeyRound, Languages, RefreshCw, Type, Zap } from "lucide-react";
import gsap from "gsap";
import "./ActivityCards.css";

const MONKEYTYPE_USERNAME = "prataap";
const API_BASE = (import.meta.env.VITE_MONKEYTYPE_API_URL || "https://monkeytype-live-sync.ujjwalpratapsingh624604.workers.dev").replace(/\/+$/, "");
const DAY_MS = 24 * 60 * 60 * 1000;

const activityWeeks = [
  "0000000", "0000000", "0000000", "0000000", "0000023", "2020000", "0000001",
  "0000001", "0000131", "0001000", "0000000", "0000030", "2404204", "0000000",
  "0000012", "0321404", "4440240", "2344134", "4430001", "4444441", "3444443",
  "4424211", "4301411", "3100122", "4100000", "4432423", "2211110", "0222100",
  "1111223", "1101000", "0000003", "1122341", "3132411", "1124344", "2231240",
  "1442244", "4331211", "1324110", "1200110", "1120103", "0440112", "2212130",
  "1211214", "2123421", "0124411", "0343111", "0444100", "4301124", "3111413",
  "1210321", "2010111", "0131221", "3201110",
];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type Best = { label: string; wpm: number; acc: string };
type DailyActivity = { date: string; tests: number };
type MonkeytypeDashboard = {
  syncedAt?: number;
  connected?: { stats?: boolean; profile?: boolean; latest?: boolean; activity?: boolean };
  stats?: { completedTests?: number; startedTests?: number; timeTyping?: number };
  profile?: {
    name?: string;
    addedAt?: number;
    xp?: number;
    personalBests?: Record<string, Record<string, unknown>> | null;
  } | null;
  latest?: {
    id?: string;
    wpm?: number;
    acc?: number;
    mode?: string;
    mode2?: string | number;
    timestamp?: number;
    testDuration?: number;
    language?: string;
  } | null;
  activity?: { days?: DailyActivity[]; latestDate?: string | null };
  tracking?: {
    words?: number;
    letters?: number;
    keyPresses?: number;
    testsTracked?: number;
    trackedSince?: string | null;
    lastTestAt?: number | null;
  };
};

const snapshot = {
  joined: "16 Jan 2026",
  level: 151,
  xp: "2.7k / 7.5k",
  testsStarted: 2885,
  testsCompleted: 2156,
  timeTyping: "60:31:35",
  leaderboards: [
    { mode: "15 seconds", rank: "367873rd", top: "Top 68.74%" },
    { mode: "60 seconds", rank: "329228th", top: "Top 62.44%" },
  ],
  timeBests: [
    { label: "15 seconds", wpm: 81, acc: "100%" },
    { label: "30 seconds", wpm: 76, acc: "97%" },
    { label: "60 seconds", wpm: 66, acc: "96%" },
    { label: "120 seconds", wpm: 58, acc: "95%" },
  ] as Best[],
  wordBests: [
    { label: "10 words", wpm: 98, acc: "100%" },
    { label: "25 words", wpm: 76, acc: "100%" },
    { label: "50 words", wpm: 72, acc: "96%" },
    { label: "100 words", wpm: 63, acc: "97%" },
  ] as Best[],
  snapshotDate: "20 Oct 2026",
};

function formatCompact(value: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: value >= 1_000_000 ? 1 : 0,
  }).format(value);
}

function formatDuration(seconds?: number): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return "—";
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":");
}

function formatDate(value?: number | string | null): string {
  if (value == null) return "—";
  const date = typeof value === "number" ? new Date(value) : new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function AnimatedMetric({ value }: { value: number | null | undefined }) {
  const [display, setDisplay] = useState(value == null ? "—" : formatCompact(value));
  useEffect(() => {
    if (value == null || !Number.isFinite(value)) {
      setDisplay("—");
      return;
    }
    const counter = { n: 0 };
    const tween = gsap.to(counter, {
      n: value,
      duration: 1.15,
      ease: "power2.out",
      onUpdate: () => setDisplay(formatCompact(Math.round(counter.n))),
    });
    return () => { tween.kill(); };
  }, [value]);
  return <>{display}</>;
}

function levelFor(tests: number): number {
  if (tests <= 0) return 0;
  if (tests <= 2) return 1;
  if (tests <= 4) return 2;
  if (tests <= 7) return 3;
  return 4;
}

function buildWeeks(daily: DailyActivity[]) {
  const counts = new Map(daily.map((day) => [day.date, day.tests]));
  const today = new Date();
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const weekdayOffset = (new Date(end).getUTCDay() + 6) % 7;
  const lastMonday = end - weekdayOffset * DAY_MS;
  const start = lastMonday - 52 * 7 * DAY_MS;
  const weeks: { date: string; tests: number; level: number; today: boolean }[][] = [];
  for (let week = 0; week < 53; week += 1) {
    const cells = [];
    for (let day = 0; day < 7; day += 1) {
      const stamp = start + (week * 7 + day) * DAY_MS;
      const date = new Date(stamp).toISOString().slice(0, 10);
      const tests = counts.get(date) || 0;
      cells.push({ date, tests, level: levelFor(tests), today: stamp === end });
    }
    weeks.push(cells);
  }
  const months: { label: string; column: number }[] = [];
  let previousMonth = "";
  weeks.forEach((week, column) => {
    const month = week[0].date.slice(0, 7);
    if (month !== previousMonth) {
      months.push({
        label: new Date(week[0].date + "T00:00:00Z").toLocaleDateString(undefined, { month: "short" }),
        column,
      });
      previousMonth = month;
    }
  });
  return { weeks, months };
}

function getBestItems(profileBests: Record<string, unknown> | undefined, fallback: Best[], unit: string): Best[] {
  if (!profileBests) return fallback;
  const items: Best[] = [];
  Object.entries(profileBests).forEach(([mode2, value]) => {
    const entries = Array.isArray(value) ? value : [];
    const best = entries[0] as { wpm?: number; acc?: number } | undefined;
    if (best && typeof best.wpm === "number") {
      items.push({
        label: mode2 + " " + unit,
        wpm: best.wpm,
        acc: typeof best.acc === "number" ? best.acc + "%" : "—",
      });
    }
  });
  return items.length ? items.slice(0, 4) : fallback;
}

function BestsRow({ title, items }: { title: string; items: Best[] }) {
  return (
    <div className="mt-bests">
      <h4>{title}</h4>
      <div className="mt-bests-grid">
        {items.map((best) => (
          <div key={best.label}>
            <span className="mt-label">{best.label}</span>
            <strong>{best.wpm}</strong>
            <span className="mt-acc">{best.acc} acc</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TypingActivity({ dashboard }: { dashboard: MonkeytypeDashboard | null }) {
  const daily = dashboard?.activity?.days || [];
  const hasLiveActivity = daily.length > 0;
  const live = useMemo(() => buildWeeks(daily), [daily]);
  const total = hasLiveActivity
    ? daily.reduce((sum, item) => sum + item.tests, 0)
    : 2524;

  return (
    <div className="mt-activity">
      <div className="mt-activity-head">
        <div>
          <span className="mt-activity-kicker">LAST 12 MONTHS</span>
          <h4>Typing activity</h4>
        </div>
        <div className="mt-activity-total">
          <strong><AnimatedMetric value={total} /></strong>
          <span>tests</span>
        </div>
      </div>

      <div className="mt-heatmap-scroll">
        <div className="mt-heatmap-layout">
          <div className="mt-weekday-labels" aria-hidden="true">
            <span>Mon</span><span>Wed</span><span>Fri</span>
          </div>
          <div className="mt-heatmap-content">
            {hasLiveActivity ? (
              <>
                <div className="mt-heatmap">
                  {live.weeks.map((week, weekIndex) => (
                    <div className="mt-heatmap-week" key={weekIndex}>
                      {week.map((cell) => (
                        <i
                          key={cell.date}
                          className={"mt-heat-cell l" + cell.level + (cell.today ? " is-today" : "")}
                          title={cell.date + " · " + cell.tests + " tests"}
                          aria-label={cell.date + ", " + cell.tests + " tests"}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-months mt-months-live">
                  {live.months.map((month) => (
                    <span key={month.column} style={{ gridColumnStart: month.column + 1 }}>
                      {month.label}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="mt-heatmap" aria-label="Saved activity snapshot">
                  {activityWeeks.map((week, weekIndex) => (
                    <div className="mt-heatmap-week" key={weekIndex}>
                      {week.split("").map((level, dayIndex) => (
                        <i
                          key={dayIndex}
                          className={"mt-heat-cell l" + level}
                          title={weekdays[dayIndex] + " · saved activity level " + level + " of 4"}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-months" aria-hidden="true">
                  {["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"].map((month) => (
                    <span key={month}>{month}</span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-activity-footer">
        <span>{hasLiveActivity ? "Live profile activity · grouped by UTC date." : "Saved activity snapshot · not live yet."}</span>
        <div className="mt-activity-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => <i key={level} className={"mt-heat-cell l" + level} />)}
          <span>More</span>
        </div>
      </div>
      <p className="mt-activity-source">
        {hasLiveActivity
          ? "Activity from Monkeytype's profile API, with newly tracked tests reconciled to avoid double counting."
          : "Historical screenshot-based snapshot dated " + snapshot.snapshotDate + ". Connect live sync to replace it."}
      </p>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  caption,
}: {
  icon: ReactNode;
  label: string;
  value: number | null | undefined;
  caption: string;
}) {
  return (
    <div className="mt-metric">
      <div className="mt-metric-top">
        <span className="mt-metric-icon">{icon}</span>
        <span className="mt-metric-label">{label}</span>
      </div>
      <strong className="mt-metric-value"><AnimatedMetric value={value} /></strong>
      <span className="mt-metric-caption">{caption}</span>
    </div>
  );
}

export default function MonkeytypeCard() {
  const [dashboard, setDashboard] = useState<MonkeytypeDashboard | null>(null);
  const [loading, setLoading] = useState(Boolean(API_BASE));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const profileUrl = "https://monkeytype.com/profile/" + MONKEYTYPE_USERNAME;

  const refresh = useCallback(async (quiet = false) => {
    if (!API_BASE) return;
    if (!quiet) setRefreshing(true);
    try {
      const response = await fetch(API_BASE + "/api/monkeytype/dashboard", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const payload = await response.json() as MonkeytypeDashboard & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Live Monkeytype sync is unavailable.");
      setDashboard(payload);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load Monkeytype data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!API_BASE) return;
    void refresh(true);
    const timer = window.setInterval(() => void refresh(true), 15000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  const connected = !error && Boolean(dashboard?.connected?.stats || dashboard?.connected?.profile || dashboard?.connected?.latest);
  const stats = dashboard?.stats;
  const tracking = dashboard?.tracking;
  const latest = dashboard?.latest;
  const timeBests = getBestItems(dashboard?.profile?.personalBests?.time, snapshot.timeBests, "seconds");
  const wordBests = getBestItems(dashboard?.profile?.personalBests?.words, snapshot.wordBests, "words");
  const completedTests = stats?.completedTests ?? snapshot.testsCompleted;
  const startedTests = stats?.startedTests ?? snapshot.testsStarted;
  const typingTime = stats?.timeTyping != null ? formatDuration(stats.timeTyping) : snapshot.timeTyping;
  const latestMode = latest ? String(latest.mode2 ?? latest.mode ?? "—") + (latest.mode ? " · " + latest.mode : "") : "No recent result";
  const profileDate = dashboard?.profile?.addedAt ? formatDate(dashboard.profile.addedAt) : snapshot.joined;
  const trackedCaption = tracking?.trackedSince
    ? "Tracked since " + formatDate(tracking.trackedSince)
    : "Install the Monkeytype companion to begin tracking";

  return (
    <div className="act-card mt-card">
      <div className="act-head">
        <div>
          <h3>Typing on Monkeytype</h3>
          <p className="mt-dashboard-subtitle">A live view of my typing practice and progress.</p>
        </div>
        <div className="mt-head-actions">
          <span className={"mt-connection " + (connected ? "is-connected" : API_BASE ? "is-offline" : "is-snapshot")}>
            <i />
            {connected ? "CONNECTED" : loading && !dashboard ? "CONNECTING" : API_BASE ? "OFFLINE" : "SNAPSHOT"}
          </span>
          <button className="mt-refresh" type="button" onClick={() => void refresh(false)} disabled={!API_BASE || refreshing} aria-label="Refresh Monkeytype dashboard">
            <RefreshCw size={15} className={refreshing ? "is-spinning" : ""} />
            Refresh
          </button>
          <a href={profileUrl} target="_blank" rel="noreferrer">@{MONKEYTYPE_USERNAME}</a>
        </div>
      </div>

      {loading && <p className="mt-inline-status">Connecting to Monkeytype…</p>}
      {!API_BASE && (
        <div className="mt-setup-notice">
          Live sync is not configured yet. The heatmap below is the saved snapshot; the new counters stay unavailable until the Worker and browser companion are connected.
          <a href="https://github.com/Ujjwalpratap001/ujjwal-portfolio/blob/main/docs/MONKEYTYPE-LIVE.md" target="_blank" rel="noreferrer">Setup guide</a>
        </div>
      )}
      {error && <p className="mt-inline-error" role="status">Sync issue: {error} {dashboard ? "Showing the last successful data." : "Showing the saved snapshot where available."}</p>}

      <TypingActivity dashboard={dashboard} />

      <div className="mt-metrics-grid">
        <MetricCard icon={<Type size={18} />} label="Words typed" value={tracking?.trackedSince ? tracking.words : null} caption={trackedCaption} />
        <MetricCard icon={<Languages size={18} />} label="Letters typed" value={tracking?.trackedSince ? tracking.letters : null} caption="A–Z key entries, including corrections" />
        <MetricCard icon={<KeyRound size={18} />} label="Key presses" value={tracking?.trackedSince ? tracking.keyPresses : null} caption="Printable keys + Space + Backspace" />
      </div>

      <div className="mt-latest">
        <div className="mt-latest-heading">
          <div>
            <span className="mt-activity-kicker">LATEST SESSION</span>
            <h4>Recent typing result</h4>
          </div>
          {latest?.timestamp && <span className="mt-latest-date">{formatDate(latest.timestamp)}</span>}
        </div>
        {latest ? (
          <div className="mt-latest-grid">
            <div><strong>{typeof latest.wpm === "number" ? latest.wpm : "—"}</strong><span>WPM</span></div>
            <div><strong>{typeof latest.acc === "number" ? latest.acc + "%" : "—"}</strong><span>Accuracy</span></div>
            <div><strong>{latestMode}</strong><span>Test mode</span></div>
            <div><strong>{typeof latest.testDuration === "number" ? latest.testDuration.toFixed(1) + "s" : "—"}</strong><span>Duration</span></div>
          </div>
        ) : (
          <p className="mt-inline-status">Latest result appears after the live API connection is configured.</p>
        )}
      </div>

      <p className="act-note">
        Joined {profileDate}
        {dashboard?.profile?.xp != null ? " · " + formatCompact(dashboard.profile.xp) + " XP" : " · Level " + snapshot.level + " (" + snapshot.xp + " XP snapshot)"}
      </p>

      <div className="act-stats">
        <div><strong>{formatCompact(completedTests)}</strong><span>tests completed{stats ? "" : " · snapshot"}</span></div>
        <div><strong>{formatCompact(startedTests)}</strong><span>tests started{stats ? "" : " · snapshot"}</span></div>
        <div><strong>{typingTime}</strong><span>time typing{stats ? "" : " · snapshot"}</span></div>
      </div>

      {snapshot.leaderboards.length > 0 && (
        <>
          <p className="mt-snapshot-label">Leaderboard snapshot · {snapshot.snapshotDate}</p>
          <div className="act-stats">
            {snapshot.leaderboards.map((lb) => (
              <div key={lb.mode}>
                <strong>{lb.rank}</strong>
                <span>{lb.mode} all-time English, {lb.top}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <BestsRow title="Personal bests by time (WPM)" items={timeBests} />
      <BestsRow title="Personal bests by words (WPM)" items={wordBests} />

      <div className="mt-sync-footer">
        <span><Activity size={13} /> {tracking?.testsTracked ? tracking.testsTracked + " tests tracked by companion" : "Companion tracker not connected"}</span>
        <span><Clock3 size={13} /> Last synced: {dashboard?.syncedAt ? new Date(dashboard.syncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</span>
        {tracking?.lastTestAt && <span><Zap size={13} /> Last tracked test: {formatDate(tracking.lastTestAt)}</span>}
      </div>
      <p className="mt-activity-source">
        Monkeytype profile counters update through the official API. Words, letters and key presses are tracked from the companion installation date only; older history is not inferred.
      </p>
    </div>
  );
}
