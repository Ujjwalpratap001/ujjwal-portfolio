import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { asset } from "../lib/assets";
import { LeetCodeIcon } from "./Icons";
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
  const cutoff = new Date();
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - 364);
  const cutoffKey = toDateKey(cutoff);
  const activeDays = Object.keys(counts)
    .filter((key) => key >= cutoffKey && counts[key] > 0)
    .sort();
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
        <div className="lc-section-brand">
          <div className="lc-section-brand__icon" aria-hidden="true">
            <LeetCodeIcon size={34} />
          </div>
          <div className="lc-section-brand__copy">
            <p className="lc-section-brand__eyebrow">CODING PROFILE</p>
            <h2 id="leetcode-title" className="heading lc-section-brand__title">
              <span className="mask"><span data-rise>LeetCode</span></span>
              <span className="mask"><span className="lc-section-brand__accent" data-rise>Progress.</span></span>
            </h2>
          </div>
          <span className="lc-section-brand__tag">PROBLEM SOLVING</span>
        </div>

        <div className="lc-layout">
          <aside className="lc-profile">
            <img
              className="lc-profile__avatar"
              src={asset("leetcode-profile.webp")}
              alt="Ujjwal Pratap"
              width={112}
              height={112}
              loading="lazy"
            />
            <div className="lc-profile__identity">
              <p className="lc-profile__name">Ujjwal Pratap</p>
              <p className="lc-profile__handle">@ujjavalpratap</p>
              <p className="lc-profile__platform">LeetCode profile</p>
            </div>
            <p className="lc-profile__bio">B.Tech CSE Student <span>·</span> Java <span>·</span> DSA <span>·</span> Problem Solving</p>
            <a className="btn btn--primary lc-profile__button" href={profileUrl} target="_blank" rel="noreferrer">
              Visit my LeetCode profile <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </aside>

          <div className="act-card lc-card">
          <div className="act-head lc-card__head">
            <div>
              <p className="lc-eyebrow">CONSISTENCY • PROBLEM SOLVING</p>
              <h3>My LeetCode Journey</h3>
            </div>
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
              <div className="lc-overview">
                <div className="lc-solved">
                  <span className="lc-solved__label">TOTAL PROBLEMS SOLVED</span>
                  <strong>{data.solved.toLocaleString()}</strong>
                  <span className="lc-solved__caption">Problems completed on LeetCode</span>
                </div>

                <div className="lc-difficulty">
                  <div className="lc-difficulty__item lc-difficulty__item--easy">
                    <span>Easy</span>
                    <strong>{data.easy.toLocaleString()}</strong>
                  </div>
                  <div className="lc-difficulty__item lc-difficulty__item--medium">
                    <span>Medium</span>
                    <strong>{data.medium.toLocaleString()}</strong>
                  </div>
                  <div className="lc-difficulty__item lc-difficulty__item--hard">
                    <span>Hard</span>
                    <strong>{data.hard.toLocaleString()}</strong>
                  </div>
                </div>
              </div>

              <div className="lc-heatmap-heading">
                <h4>Submission activity</h4>
                <span>Daily contributions over the past year</span>
              </div>
              <div className="heatmap-scroll" aria-label="LeetCode submission heatmap for the last year">
                <div className="heatmap">
                  {weeks.map((week, index) => (
                    <div className="heatmap-col" key={index}>
                      {week.map((cell) => (
                        <div
                          key={cell.key}
                          className={"cell " + (cell.future ? "future" : "l" + getLevel(cell.count))}
                          title={cell.key + ": " + cell.count + " submissions"}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>


              <div className="lc-section-heading">
                <h4>Activity & consistency</h4>
                <span>Last 12 months + all-time activity</span>
              </div>

              <div className="lc-metrics">
                <div className="lc-metric">
                  <span className="lc-metric__label">Submissions</span>
                  <strong>{activity.totalSubmissions.toLocaleString()}</strong>
                  <span className="lc-metric__caption">In the last year</span>
                </div>
                <div className="lc-metric lc-metric--highlight">
                  <span className="lc-metric__label">Total active days</span>
                  <strong>{data.activeDays.toLocaleString()}</strong>
                  <span className="lc-metric__caption">All-time activity</span>
                </div>
                <div className="lc-metric">
                  <span className="lc-metric__label">Current streak</span>
                  <strong>{data.currentStreak.toLocaleString()} <small>days</small></strong>
                  <span className="lc-metric__caption">Consecutive days</span>
                </div>
                <div className="lc-metric">
                  <span className="lc-metric__label">Longest streak</span>
                  <strong>{activity.maxStreak.toLocaleString()} <small>days</small></strong>
                  <span className="lc-metric__caption">Best streak in the last year</span>
                </div>
              </div>

              <div className="lc-achievements">
                <div className="lc-achievements__intro">
                  <h4>LeetCode Milestones</h4>
                  <span>Badges earned</span>
                </div>
                <div className="lc-badges">
                  <div className="lc-badge">
                    <span className="lc-badge__icon" aria-hidden="true">★</span>
                    <span><strong>50 Days Badge</strong><small>LeetCode annual challenge</small></span>
                  </div>
                  <div className="lc-badge">
                    <span className="lc-badge__icon" aria-hidden="true">🏅</span>
                    <span><strong>100 Days Badge</strong><small>LeetCode annual challenge</small></span>
                  </div>
                </div>
              </div>

              {data.ranking !== null && (
                <p className="act-note lc-rank">Global rank: <strong>{data.ranking.toLocaleString()}</strong></p>
              )}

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
      </div>
    </section>
  );
}
