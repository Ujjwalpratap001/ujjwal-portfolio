import "./ActivityCards.css";

// Monkeytype profile
const MONKEYTYPE_USERNAME = "prataap";

// Weekly activity levels reconstructed from the user's Monkeytype screenshot.
// Each string represents one week, Monday through Sunday (0 = no activity).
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

const monkeytype = {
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
  ],
  wordBests: [
    { label: "10 words", wpm: 98, acc: "100%" },
    { label: "25 words", wpm: 76, acc: "100%" },
    { label: "50 words", wpm: 72, acc: "96%" },
    { label: "100 words", wpm: 63, acc: "97%" },
  ],
  snapshotDate: "20 Oct 2026",
};

type Best = { label: string; wpm: number; acc: string };

function TypingActivity() {
  return (
    <div className="mt-activity">
      <div className="mt-activity-head">
        <div>
          <span className="mt-activity-kicker">LAST 12 MONTHS</span>
          <h4>Typing activity</h4>
        </div>
        <div className="mt-activity-total">
          <strong>2,524</strong>
          <span>tests</span>
        </div>
      </div>

      <div
        className="mt-heatmap-scroll"
        role="img"
        aria-label="Monkeytype typing activity heatmap for the last 12 months, showing 2,524 tests."
      >
        <div className="mt-heatmap-layout">
          <div className="mt-weekday-labels" aria-hidden="true">
            <span>Mon</span>
            <span>Wed</span>
            <span>Fri</span>
          </div>

          <div className="mt-heatmap-content">
            <div className="mt-heatmap">
              {activityWeeks.map((week, weekIndex) => (
                <div className="mt-heatmap-week" key={weekIndex}>
                  {week.split("").map((level, dayIndex) => (
                    <i
                      key={dayIndex}
                      className={"mt-heat-cell l" + level}
                      title={
                        weekdays[dayIndex] +
                        " · activity level " +
                        level +
                        " of 4"
                      }
                    />
                  ))}
                </div>
              ))}
            </div>

            <div className="mt-months" aria-hidden="true">
              {["Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"].map(
                (month) => <span key={month}>{month}</span>,
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-activity-footer">
        <span>Consistent practice, one test at a time.</span>
        <div className="mt-activity-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} className={"mt-heat-cell l" + level} />
          ))}
          <span>More</span>
        </div>
      </div>
      <p className="mt-activity-source">Activity snapshot from Monkeytype · Times use UTC.</p>
    </div>
  );
}

function BestsRow({ title, items }: { title: string; items: Best[] }) {
  return (
    <div className="mt-bests">
      <h4>{title}</h4>
      <div className="mt-bests-grid">
        {items.map((b) => (
          <div key={b.label}>
            <span className="mt-label">{b.label}</span>
            <strong>{b.wpm}</strong>
            <span className="mt-acc">{b.acc} acc</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MonkeytypeCard() {
  const profileUrl = "https://monkeytype.com/profile/" + MONKEYTYPE_USERNAME;

  return (
    <div className="act-card">
      <div className="act-head">
        <h3>Typing on Monkeytype</h3>
        <a href={profileUrl} target="_blank" rel="noreferrer">
          @{MONKEYTYPE_USERNAME}
        </a>
      </div>

      <TypingActivity />

      <p className="act-note">
        Joined {monkeytype.joined} / Level {monkeytype.level} ({monkeytype.xp} XP)
      </p>

      <div className="act-stats">
        <div>
          <strong>{monkeytype.testsStarted}</strong>
          <span>tests started</span>
        </div>
        <div>
          <strong>{monkeytype.testsCompleted}</strong>
          <span>tests completed</span>
        </div>
        <div>
          <strong>{monkeytype.timeTyping}</strong>
          <span>time typing</span>
        </div>
      </div>

      <div className="act-stats">
        {monkeytype.leaderboards.map((lb) => (
          <div key={lb.mode}>
            <strong>{lb.rank}</strong>
            <span>
              {lb.mode} all-time English, {lb.top}
            </span>
          </div>
        ))}
      </div>

      <BestsRow title="Personal bests by time (WPM)" items={monkeytype.timeBests} />
      <BestsRow title="Personal bests by words (WPM)" items={monkeytype.wordBests} />

      <p className="act-note">Profile stats as of {monkeytype.snapshotDate}.</p>
    </div>
  );
}
