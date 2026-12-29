import { useEffect, useState } from "react";
import SectionHeading from "./SectionHeading";
import "./ActivityCards.css";

const LEETCODE_USERNAME = "ujjavalpratap";
const CACHE_TTL = 30 * 60 * 1000;
const CACHE_PREFIX = "portfolio:leetcode:";

type Calendar = Record<string, number>;
type DifficultyStat = { difficulty: string; count: number; submissions?: number };
type LeetCodeData = {
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  totalEasy: number;
  totalMedium: number;
  totalHard: number;
  calendar: Calendar;
  currentStreak: number;
  activeDays: number;
  ranking: number | null;
};
type CachedData = { savedAt: number; data: LeetCodeData };
type LoadResult = { data: LeetCodeData; savedAt: number; fromCache: boolean };
type LoadState =
  | { status: "loading" }
  | ({ status: "success" } & LoadResult)
  | { status: "error"; message: string };

type GraphQLResponse = {
  data?: {
    matchedUser?: {
      profile?: { ranking?: number | null };
      submitStats?: { acSubmissionNum?: DifficultyStat[] };
      userCalendar?: {
        streak?: number | null;
        totalActiveDays?: number | null;
        submissionCalendar?: string | Calendar | null;
      };
    } | null;
    allQuestionsCount?: DifficultyStat[];
  };
  errors?: { message?: string }[];
};

const PROFILE_QUERY = `
  query profile($username: String!) {
    matchedUser(username: $username) {
      profile { ranking }
      submitStats { acSubmissionNum { difficulty count submissions } }
      userCalendar { streak totalActiveDays submissionCalendar }
    }
    allQuestionsCount { difficulty count }
  }
`;

function toCalendar(raw: unknown): Calendar {
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Calendar) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Calendar) : {};
}

function readCache(username: string): CachedData | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + username.toLowerCase());
    if (!raw) return null;
    const saved = JSON.parse(raw) as CachedData;
    if (!saved?.data || typeof saved.savedAt !== "number") return null;
    return saved;
  } catch {
    return null;
  }
}

function countFor(items: DifficultyStat[] | undefined, difficulty: string): number {
  return items?.find((item) => item.difficulty.toLowerCase() === difficulty.toLowerCase())?.count ?? 0;
}

async function fetchLeetCode(username: string): Promise<LeetCodeData> {
  const params = new URLSearchParams({
    query: PROFILE_QUERY,
    variables: JSON.stringify({ username }),
  });
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `https://proxy.cors.dev/https://leetcode.com/graphql?${params.toString()}`,
      { method: "GET", signal: controller.signal, headers: { Accept: "application/json" } },
    );
    if (!response.ok) throw new Error(`Stats service returned ${response.status}`);

    const result = (await response.json()) as GraphQLResponse;
    const user = result.data?.matchedUser;
    if (!user) throw new Error(result.errors?.[0]?.message ?? "This LeetCode username was not found.");

    const submitted = user.submitStats?.acSubmissionNum ?? [];
    const totals = result.data?.allQuestionsCount ?? [];
    const easy = countFor(submitted, "Easy");
    const medium = countFor(submitted, "Medium");
    const hard = countFor(submitted, "Hard");
    const allSolved = countFor(submitted, "All");

    return {
      solved: allSolved || easy + medium + hard,
      easy,
      medium,
      hard,
      totalEasy: countFor(totals, "Easy"),
      totalMedium: countFor(totals, "Medium"),
      totalHard: countFor(totals, "Hard"),
      calendar: toCalendar(user.userCalendar?.submissionCalendar),
      currentStreak: user.userCalendar?.streak ?? 0,
      activeDays: user.userCalendar?.totalActiveDays ?? 0,
      ranking: user.profile?.ranking ?? null,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

async function loadLeetCode(username: string, forceRefresh: boolean): Promise<LoadResult> {
  const cached = readCache(username);
  if (!forceRefresh && cached && Date.now() - cached.savedAt < CACHE_TTL) {
    return { data: cached.data, savedAt: cached.savedAt, fromCache: true };
  }

  try {
    const data = await fetchLeetCode(username);
    const savedAt = Date.now();
    try {
      localStorage.setItem(CACHE_PREFIX + username.toLowerCase(), JSON.stringify({ savedAt, data }));
    } catch {
      // Private browsing or storage limits should not prevent live stats from rendering.
    }
    return { data, savedAt, fromCache: false };
  } catch (error) {
    if (cached) return { data: cached.data, savedAt: cached.savedAt, fromCache: true };
    throw error;
  }
}

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function buildCounts(calendar: Calendar) {
  const counts: Record<string, number> = {};
  for (const [timestamp, amount] of Object.entries(calendar)) {
    const key = toDateKey(new Date(Number(timestamp) * 1000));
    counts[key] = (counts[key] || 0) + Number(amount || 0);
  }
  return counts;
}

function getStats(counts: Record<string, number>) {
  const activeDays = Object.keys(counts).filter((key) => counts[key] > 0).sort();
  const totalSubmissions = activeDays.reduce((sum, day) => sum + counts[day], 0);

  let maxStreak = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of activeDays) {
    const timestamp = new Date(day).getTime();
    run = previous !== null && timestamp - previous === 86400000 ? run + 1 : 1;
    maxStreak = Math.max(maxStreak, run);
    previous = timestamp;
  }

  return { totalSubmissions, maxStreak };
}

function buildWeeks(counts: Record<string, number>) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const day = new Date(today);
  day.setUTCDate(day.getUTCDate() - 52 * 7 - today.getUTCDay());

  return Array.from({ length: 53 }, () =>
    Array.from({ length: 7 }, () => {
      const key = toDateKey(day);
      const cell = { key, count: counts[key] || 0, future: day > today };
      day.setUTCDate(day.getUTCDate() + 1);
      return cell;
    }),
  );
}

function getLevel(count: number) {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

export default function LeetCodeActivity() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [refreshKey, setRefreshKey] = useState(0);
  const profileUrl = `https://leetcode.com/u/${LEETCODE_USERNAME}/`;

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });
    loadLeetCode(LEETCODE_USERNAME, refreshKey > 0)
      .then((result) => {
        if (active) setState({ status: "success", ...result });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "Unable to load LeetCode data.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const data = state.status === "success" ? state.data : null;
  const counts = data ? buildCounts(data.calendar) : {};
  const activity = getStats(counts);
  const weeks = data ? buildWeeks(counts) : [];

  return (
    <section id="leetcode" className="section leetcode" aria-labelledby="leetcode-title">
      <div className="wrap">
        <SectionHeading id="leetcode-title" lines={["LeetCode", "progress."]} />

        <div className="act-card">
          <div className="act-head">
            <h3>Problem-solving activity</h3>
            <a href={profileUrl} target="_blank" rel="noreferrer">@{LEETCODE_USERNAME}</a>
          </div>

          {state.status === "loading" && (
            <p className="act-note" role="status">Loading LeetCode stats…</p>
          )}

          {state.status === "error" && (
            <div className="act-error" role="status">
              <p>LeetCode stats are temporarily unavailable. The profile link is still working.</p>
              <button className="act-refresh" type="button" onClick={() => setRefreshKey((key) => key + 1)}>
                Try again
              </button>
              <span className="act-note">{state.message}</span>
            </div>
          )}

          {state.status === "success" && data && (
            <>
              <div className="act-stats">
                <div><strong>{data.solved.toLocaleString()}</strong><span>problems solved</span></div>
                <div><strong>{data.easy.toLocaleString()}</strong><span>easy solved</span></div>
                <div><strong>{data.medium.toLocaleString()}</strong><span>medium solved</span></div>
                <div><strong>{data.hard.toLocaleString()}</strong><span>hard solved</span></div>
                <div><strong>{activity.totalSubmissions.toLocaleString()}</strong><span>submissions (last year)</span></div>
                <div><strong>{data.activeDays.toLocaleString()}</strong><span>active days</span></div>
                <div><strong>{data.currentStreak.toLocaleString()}</strong><span>current streak</span></div>
                <div><strong>{activity.maxStreak.toLocaleString()}</strong><span>longest streak (last year)</span></div>
              </div>

              {data.ranking !== null && (
                <p className="act-note">Global rank: {data.ranking.toLocaleString()}</p>
              )}

              <div className="heatmap-scroll" aria-label="LeetCode submission heatmap for the last year">
                <div className="heatmap">
                  {weeks.map((week, index) => (
                    <div className="heatmap-col" key={index}>
                      {week.map((cell) => (
                        <div
                          key={cell.key}
                          className={`cell ${cell.future ? "future" : "l" + getLevel(cell.count)}`}
                          title={`${cell.key}: ${cell.count} submission${cell.count === 1 ? "" : "s"}`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <div className="act-footer">
                <span>{state.fromCache ? "Saved stats" : "Live stats"} · Updated {new Date(state.savedAt).toLocaleString()}</span>
                <button className="act-refresh" type="button" onClick={() => setRefreshKey((key) => key + 1)}>
                  Refresh stats
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
