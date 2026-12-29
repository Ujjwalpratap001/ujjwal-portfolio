import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { githubUrl, site } from '../data/portfolioData';
import CountUp from '../components/CountUp';
import { GitHubIcon } from '../components/Icons';
import { useAsync, useInView, formatDate } from '../lib/hooks';
import { getGitHubCommitCount, getGitHubContributions, getGitHubProfile } from '../lib/github';
import type { ContributionDay } from '../lib/github';

/** Lays the days out like GitHub does: one column per week, Sunday at the top. */
function Heatmap({ days }: { days: ContributionDay[] }) {
  const offset = new Date(`${days[0].date}T00:00:00`).getDay();
  const cells: (ContributionDay | null)[] = [...Array<null>(offset).fill(null), ...days];
  return (
    <div className="heat-scroll" role="img" aria-label="Contribution calendar for the last year">
      <div className="heat">
        {cells.map((d, i) =>
          d ? (
            <i
              key={d.date}
              className={`heat__cell lvl-${d.level}`}
              style={{ animationDelay: `${Math.floor(i / 7) * 9}ms` }}
              title={`${d.count} contribution${d.count === 1 ? '' : 's'} on ${d.date}`}
            />
          ) : (
            <i key={`pad-${i}`} className="heat__cell is-empty" />
          ),
        )}
      </div>
    </div>
  );
}

function summarizeContributions(days: ContributionDay[], total: number) {
  const active = days.filter((day) => day.count > 0).sort((a, b) => a.date.localeCompare(b.date));
  let longestStreak = 0;
  let currentRun = 0;
  let previousDate: number | null = null;

  for (const day of active) {
    const [year, month, date] = day.date.split("-").map(Number);
    const timestamp = Date.UTC(year, month - 1, date);
    currentRun = previousDate !== null && timestamp - previousDate === 86400000 ? currentRun + 1 : 1;
    longestStreak = Math.max(longestStreak, currentRun);
    previousDate = timestamp;
  }

  const activeDays = active.length;
  const totalDays = days.length;
  return {
    activeDays,
    totalDays,
    longestStreak,
    activeRate: totalDays ? Math.round((activeDays / totalDays) * 100) : 0,
    averagePerActiveDay: activeDays ? Math.round((total / activeDays) * 10) / 10 : 0,
  };
}

export default function GitHubActivity() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref);
  const username = site.links.github.username;
  const enabled = seen && !!username;

  const profile = useAsync(() => getGitHubProfile(username), enabled, [username]);
  const contrib = useAsync(() => getGitHubContributions(username), enabled, [username]);
  const commits = useAsync(() => getGitHubCommitCount(username), enabled, [username]);
  const activeDays = contrib.status === 'success'
    ? contrib.data.days.filter((day) => day.count > 0).length
    : null;

  return (
    <section id="activity" ref={ref} className="section activity" aria-labelledby="gh-title">
      <div className="wrap">
        <div className="gh-brand">
          <div className="gh-brand__icon" aria-hidden="true">
            <GitHubIcon size={38} />
          </div>
          <div className="gh-brand__copy">
            <p className="gh-brand__eyebrow">OPEN SOURCE • CODE • COLLABORATION</p>
            <h2 id="gh-title" className="heading gh-brand__title">
              <span className="mask"><span data-rise>GitHub</span></span>
              <span className="mask"><span className="gh-brand__accent" data-rise>Activity.</span></span>
            </h2>
          </div>
          <span className="gh-brand__tag">MY CODE JOURNEY</span>
        </div>

        {!username ? (
          <div className="state state--empty">
            <GitHubIcon size={28} />
            <p>GitHub activity will appear here once a username is added in <code>src/data/portfolioData.ts</code>.</p>
          </div>
        ) : (
          <div className="gh">
            <aside className="gh__profile">
              <img
                src={profile.status === 'success' ? profile.data.avatar_url : `https://github.com/${username}.png?size=160`}
                alt={`GitHub avatar of ${username}`}
                width={80}
                height={80}
                loading="lazy"
              />
              <div>
                <p className="gh__user">@{username}</p>
                <p className="gh__sub">GitHub profile</p>
              </div>

              <dl className="gh__stats">
                <div>
                  <dt>Total repositories <small>(public)</small></dt>
                  <dd>{profile.status === 'success' ? <CountUp value={profile.data.public_repos} /> : profile.status === 'loading' ? '…' : '—'}</dd>
                </div>
                <div>
                  <dt>Active days <small>(last 12 months)</small></dt>
                  <dd>{activeDays !== null ? <CountUp value={activeDays} /> : contrib.status === 'loading' ? '…' : '—'}</dd>
                </div>
                <div>
                  <dt>Public commits</dt>
                  <dd>{commits.status === 'success' ? <CountUp value={commits.data} /> : commits.status === 'loading' ? '…' : '—'}</dd>
                </div>
              </dl>

              <a className="btn btn--primary" href={githubUrl} target="_blank" rel="noreferrer">
                <GitHubIcon size={16} /> View my repositories <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </aside>

            <div className="gh__graph">
              {contrib.status === 'loading' && <div className="skeleton" aria-busy="true" aria-label="Loading contributions" />}
              {contrib.status === 'error' && (
                <div className="state">
                  <p>The contribution graph could not be loaded right now ({contrib.message}). Your activity is always available on GitHub.</p>
                  <a className="btn btn--ghost" href={githubUrl} target="_blank" rel="noreferrer">Open GitHub profile</a>
                </div>
              )}
              {contrib.status === 'success' && (
                <>
                  {(() => {
                    const summary = summarizeContributions(contrib.data.days, contrib.data.total);
                    return (
                      <>
                        <div className="gh-impact gh-impact--consistency">
                          <div className="gh-impact__copy">
                            <p className="gh-impact__eyebrow">YOUR LAST 12 MONTHS ON GITHUB</p>
                            <div className="gh-impact__number">
                              <strong><CountUp value={summary.activeDays} /></strong>
                              <span>active days</span>
                            </div>
                            <p className="gh-impact__caption">
                              You made contributions on {summary.activeDays} out of {summary.totalDays} days — that is {summary.activeRate}% of the year.
                            </p>
                            <div className="gh-active-track" role="progressbar" aria-label="Share of days active on GitHub" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.activeRate}>
                              <span style={{ width: summary.activeRate + "%" }} />
                            </div>
                            <p className="gh-active-track__label">{summary.activeRate}% yearly activity</p>
                          </div>
                          <div className="gh-impact__mark" aria-hidden="true">
                            <GitHubIcon size={76} />
                          </div>
                        </div>

                        <div className="gh-score-grid">
                          <div className="gh-score-card">
                            <span>Total contributions</span>
                            <strong><CountUp value={contrib.data.total} /></strong>
                            <small>Commits, pull requests, issues & reviews</small>
                          </div>
                          <div className="gh-score-card">
                            <span>Longest active streak</span>
                            <strong><CountUp value={summary.longestStreak} /><small> days</small></strong>
                            <small>Consecutive days with contributions</small>
                          </div>
                          <div className="gh-score-card">
                            <span>Average per active day</span>
                            <strong>{summary.averagePerActiveDay}</strong>
                            <small>Contributions on days you were active</small>
                          </div>
                        </div>

                        <div className="gh-heatmap-title">
                          <h3>Your contribution calendar</h3>
                          <span>Each square is one day · brighter green means more contributions.</span>
                        </div>
                      </>
                    );
                  })()}
                  <Heatmap days={contrib.data.days} />
                  <div className="legend">
                    <span>Less</span>
                    {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat__cell lvl-${l}`} />)}
                    <span>More</span>
                  </div>
                  <p className="source">
                    Counts come from GitHub&apos;s public contribution calendar via github-contributions-api.jogruber.de. This total includes public contribution types, not commits alone. {contrib.fromCache ? 'Saved copy from' : 'Fetched'} {formatDate(contrib.savedAt)}.
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
