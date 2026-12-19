# Player Dataset Coverage — Staging

Measured 2026-12-20 against staging (`buoijjanorijrzdrpkcc`) data, with the recommendation pipeline run end to end on an identical local copy (real model artifact, real Next.js API). Eligible = visible Player with a position in the chosen sport and at least one availability window shared with the requesting Player, excluding the requester. Counts below are for a requester with three availability windows (weekday evening, weekend morning, weekend evening).

## Dataset

| Item | Count |
|---|---|
| Existing seeded profiles (kept as they were) | 46 |
| Newly added profiles | 1408 |
| Real Player accounts (untouched) | 3 |
| All Players | 1457 |
| Completed matches | 1080 |
| Confirmed match memberships | 9080 |
| Published reviews | 15391 |
| Reviews with a written comment | 8436 |
| Players with XP | 1454 |
| Players with match history | 1454 |
| Players with ratings | 1446 |
| Players who received a written review | 1408 |

Districts: 64 of 64 covered, 22–38 Players each. Sports (Players with a position): badminton 778, cricket 785, football 801.

## Filters in AI Player Recommendation

Sport (3, required), position (10, by sport), skill level (4), district (64), playing style (5). Experience range, rating and availability are not selectable filters: experience and availability are inputs to the model from profiles, and the Players page also lists basketball and tennis in its sport filter, which the recommendation model does not support (there are no Players for them).

## Eligible candidates per option (single filter, with a sport selected)

| Option | Football | Cricket | Badminton |
|---|---|---|---|
| Any district, each of 64 districts (min–max) | 11–21 | 11–17 | 11–15 |
| Skill: beginner | 136 | 151 | 137 |
| Skill: intermediate | 284 | 273 | 289 |
| Skill: advanced | 221 | 212 | 213 |
| Skill: professional | 149 | 142 | 134 |
| Style: attacking | 56 | 147 | 126 |
| Style: balanced | 274 | 230 | 216 |
| Style: defensive | 131 | 85 | 103 |
| Style: strategic | 131 | 169 | 183 |
| Style: supportive | 198 | 147 | 145 |

| Position | Eligible |
|---|---|
| football · goalkeeper | 255 |
| football · defender | 270 |
| football · midfielder | 246 |
| football · forward | 247 |
| cricket · batter | 250 |
| cricket · bowler | 272 |
| cricket · all_rounder | 249 |
| cricket · wicket_keeper | 244 |
| badminton · singles | 390 |
| badminton · doubles | 383 |

Result: all 229 single-filter requests returned 200; each returned min(10, eligible) players, sorted by score, with no duplicates. Lowest eligible count for any option: 11.

## Combinations (sampled)

- Sport + position + skill: 40 combinations, min 39, median 66.5, at least 5 eligible in 40, at least 10 in 40.
- Sport + skill + style: 60 combinations, min 11, median 34, at least 5 eligible in 60, at least 10 in 60.
- Sport + district + skill (10 districts): 120 combinations, min 1, median 3, at least 5 eligible in 26, at least 10 in 0.

Sport + district is covered everywhere (11–21 eligible). Sport + district + skill is thin: each district has 11–21 eligible Players per sport, which splits to roughly 3–5 per skill level, so only 26 of 120 sampled combinations reach 5. Covering it fully would need about 2–3 times as many Players per district; that was not done.

## Known limits

- A requester with only one availability window sees fewer candidates (district + sport can drop below 10 for some districts) because candidates must share a window. With two or more windows, nearly every district still has 10.
- An unfiltered request scores every eligible Player (about 790 for football). With the local single-process model service this took 63–87 seconds, about 81 ms per prediction; filtered requests take 2–30 seconds. The deployed model service was not timed because that needs a login.
- Match results (win, loss, draw), scores and performance statistics are not supported by the current schema, so none were created.
- Prior shared matches and teamwork history stay 0 / null in the model inputs: the recommendation function counts only admin-verified matches, and the simulated matches are marked Completed.
- Profile XP, level, rating, match history and reviews are served by migration 026, applied to staging on 2026-12-20 with owner approval.
