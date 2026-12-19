// Deterministic generator: district-wide player coverage plus simulated match history and reviews (staging only).
// Usage: node tools/synergy-seed/generate-v2.mjs <outDir>
// Players carry auth.users.raw_app_meta_data.synthetic_seed = 'synergy-v2'. Every match, match member and review row
// references only marked accounts, so the whole set can be located and managed through those accounts. Nothing here
// is shown in the interface and no usable password is created.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { v1Players, uuid as uuid1, q } from "./generate.mjs";

const TAG = "synergy-v2";
const PER_DISTRICT = 22;
let state = 20261221;
const rnd = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.58;
const uuid = (key) => { const h = createHash("md5").update(`playfinder-synergy-seed-v2:${key}`).digest("hex"); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`; };

// --- districts from the application's own reference list (migration 011) ---
const src = readFileSync(new URL("../../supabase/migrations/011_connected_community.sql", import.meta.url), "utf8");
const districts = [...src.matchAll(/\('([A-Za-z ]+)', '((?:[^']|'')+)', '([a-z-]+)', '[^']+'\)/g)].map((m) => ({ division: m[1], district: m[2].replaceAll("''", "'"), slug: m[3] }));
const unique = new Map(districts.map((d) => [d.slug, d])); const DISTRICTS = [...unique.values()];
if (DISTRICTS.length !== 64) throw new Error(`expected 64 districts, found ${DISTRICTS.length}`);

const FIRST = "Rafi Tanvir Sabbir Nabil Imran Fahim Zahid Mahir Shafin Rakib Tasnim Nusrat Farhana Sadia Mim Jannat Tahmid Arif Sakib Rony Hasan Nayeem Siam Shuvo Antor Orpita Lamia Ishrat Raisa Priya Tonmoy Emon Sohan Yeasin Mehedi Rifat Kabir Aninda Shormi Nishat Tuhin Rubel Habib Munna Sumon Ayaan Rifa Tamim Zubair Sayma Anika Barsha Chaity Dipu Eshan Faisal Galib Hridoy Jibon Kawsar Liton Mamun Nirob Opu Parvez Quader Rasel Sazzad Tuba Urmi Wasi Yamin Zarin Afsana Bithi Dolon Elora Fuad Gias Humayun Ishtiak Joya Kona Labiba Mourin Nafis Oyshee Pritom Rumana Sohel Tisha Ujjal Varun Wahid Zinia".split(" ");
const LAST = "Ahmed Hossain Rahman Islam Chowdhury Karim Sarker Mondal Khan Uddin Biswas Das Roy Talukder Majumder Sheikh Miah Paul Bhuiyan Haque Sultana Akter Begum Khatun Siddique Alam Ali Bepari Dewan Fakir Gazi Howlader Jamadar Kazi Lskar Molla Nath Pramanik Rana Sikder Tarafder Zaman Barua Dey Ghosh Mallick Pal Saha Sen Datta Hazra Mazumdar".split(" ");
const taken = new Set(["rohan", "arnob112", "arnob1312", "ardk123", "arnob", ...v1Players.map((p) => p.username), "rafsankabir"]);

const SKILLS = { beginner: { exp: [0, 1], rel: [0.55, 0.85], matches: [1, 3] }, intermediate: { exp: [1, 4], rel: [0.7, 0.93], matches: [3, 6] }, advanced: { exp: [3, 8], rel: [0.8, 0.97], matches: [6, 10] }, professional: { exp: [6, 15], rel: [0.88, 0.99], matches: [9, 14] } };
const SKILL_INDEX = { beginner: 0, intermediate: 1, advanced: 2, professional: 3 };
const POSITIONS = { football: ["goalkeeper","defender","midfielder","forward"], cricket: ["batter","bowler","all_rounder","wicket_keeper"], badminton: ["singles","doubles"] };
const STYLE_BY_POSITION = { goalkeeper: ["defensive","supportive","balanced"], defender: ["defensive","balanced","supportive"], midfielder: ["strategic","balanced","supportive"], forward: ["attacking","balanced","strategic"], batter: ["attacking","strategic","balanced"], bowler: ["strategic","attacking","balanced"], all_rounder: ["balanced","attacking","supportive"], wicket_keeper: ["supportive","defensive","strategic"], singles: ["attacking","strategic","defensive"], doubles: ["supportive","balanced","strategic"] };
const WINDOWS = ["weekday_morning","weekday_afternoon","weekday_evening","weekend_morning","weekend_afternoon","weekend_evening"];
const SPORT_SLOTS = [...Array(5).fill(["football","cricket"]), ...Array(5).fill(["football","badminton"]), ...Array(4).fill(["cricket","badminton"]), ...Array(2).fill(["football"]), ...Array(3).fill(["cricket"]), ...Array(3).fill(["badminton"])];
const SKILL_SLOTS = [...Array(4).fill("beginner"), ...Array(8).fill("intermediate"), ...Array(6).fill("advanced"), ...Array(4).fill("professional")];
const WINDOW_COUNT = [3, 4, 4, 4, 5, 5, 5, 5, 6, 6];

// --- players -------------------------------------------------------------------------------------------------
const players = [];
for (const d of DISTRICTS) {
  const sports = shuffle(SPORT_SLOTS), skills = shuffle(SKILL_SLOTS);
  for (let j = 0; j < PER_DISTRICT; j++) {
    let first, last, username;
    do { first = pick(FIRST); last = pick(LAST); username = `${first}${last}`.toLowerCase() + (rnd() < 0.55 ? between(1, 99) : ""); } while (taken.has(username));
    taken.add(username);
    const skill = skills[j], cfg = SKILLS[skill];
    const positions = {};
    for (const s of sports[j]) positions[s] = shuffle(POSITIONS[s]).slice(0, s === "badminton" || rnd() < 0.7 ? 1 : 2);
    const primary = positions[sports[j][0]][0];
    players.push({
      id: uuid(username), username, display: `${first} ${last}`, skill, sports: sports[j], positions,
      style: pick(STYLE_BY_POSITION[primary]), experience: between(...cfg.exp),
      reliability: Number((cfg.rel[0] + rnd() * (cfg.rel[1] - cfg.rel[0])).toFixed(3)),
      division: d.division, district: d.district, slug: d.slug,
      windows: shuffle(WINDOWS).slice(0, pick(WINDOW_COUNT)).sort(),
    });
  }
}

const out = process.argv[2]; if (!out) throw new Error("output directory required");
mkdirSync(out, { recursive: true });
const files = [];
const emit = (name, sqlText) => { writeFileSync(path.join(out, name), sqlText); files.push(name); };
const chunk = (arr, n) => { const r = []; for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n)); return r; };
const marker = (tag) => q(JSON.stringify({ provider: "email", providers: ["email"], synthetic_seed: tag }));

chunk(players, 200).forEach((rows, i) => {
  const users = rows.map((p) => `('00000000-0000-0000-0000-000000000000',${q(p.id)},'authenticated','authenticated',${q(`${p.username}@playfinder-seed.test`)},'',now(),${marker(TAG)}::jsonb,${q(JSON.stringify({ registration_role: "player", account_name: p.username, display_name: p.display }))}::jsonb,now(),now(),'','','','','','','','')`).join(",\n");
  const profiles = rows.map((p) => `(${q(p.id)}::uuid,${q(p.skill)},${q(p.style)},${p.experience},${q(p.division)},${q(p.district)},${q(JSON.stringify(p.windows))}::jsonb,${p.reliability}::numeric)`).join(",\n");
  const positions = rows.flatMap((p) => Object.entries(p.positions).flatMap(([sport, list]) => list.map((pos) => `(${q(p.id)}::uuid,${q(sport)},${q(pos)})`))).join(",\n");
  emit(`players-${String(i + 1).padStart(2, "0")}.sql`, `BEGIN;
INSERT INTO auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new,email_change_token_current,phone_change,phone_change_token,reauthentication_token) VALUES
${users}
ON CONFLICT (id) DO NOTHING;
UPDATE public.player_profiles pp SET skill_level=v.skill,playing_style=v.style,experience_years=v.exp,preferred_division=v.division,preferred_district=v.district,availability_windows=v.windows,reliability_score=v.rel,updated_at=now()
FROM (VALUES
${profiles}
) AS v(id,skill,style,exp,division,district,windows,rel)
WHERE pp.user_id=v.id AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=pp.user_id AND u.raw_app_meta_data->>'synthetic_seed'=${q(TAG)});
INSERT INTO public.player_sport_positions (player_id,sport_id,position_key)
SELECT v.id,s.id,v.pos FROM (VALUES
${positions}
) AS v(id,sport,pos) JOIN public.sports s ON s.slug=v.sport
WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v.id AND u.raw_app_meta_data->>'synthetic_seed'=${q(TAG)})
ON CONFLICT (player_id,sport_id,position_key) DO NOTHING;
COMMIT;
`);
});

// --- simulated match history ------------------------------------------------------------------------------------
const VIEWER = { id: "5e5e5e5e-0000-4000-a000-00000000f001", username: "rafsankabir", display: "Rafsan Kabir", skill: "intermediate", sports: ["football"], positions: { football: ["midfielder"] }, reliability: 0.9, experience: 3, division: "Dhaka", district: "Dhaka", legacy: true };
const everyone = [...v1Players.map((p) => ({ ...p, id: uuid1(p.username), sports: Object.keys(p.positions), legacy: true })), VIEWER, ...players];
const byId = new Map(everyone.map((p) => [p.id, p]));
const quota = new Map(everyone.map((p) => [p.id, between(...SKILLS[p.skill].matches)]));
const SIZE = { football: 10, cricket: 12, badminton: 4 };
const TITLES = { football: ["Evening football game", "Weekend football match", "Friendly football match", "Five-a-side football"], cricket: ["Weekend cricket match", "Friendly cricket match", "Evening cricket game"], badminton: ["Doubles badminton session", "Badminton doubles match", "Evening badminton game"] };
const DAY0 = Date.UTC(2025, 11, 22), DAY1 = Date.UTC(2026, 11, 10);
const matches = [], members = [];
for (const sport of ["football", "cricket", "badminton"]) {
  const pool = everyone.filter((p) => p.sports.includes(sport));
  for (const division of [...new Set(pool.map((p) => p.division))]) {
    const local = pool.filter((p) => p.division === division);
    for (let guard = 0; guard < 5000; guard++) {
      const open = local.filter((p) => quota.get(p.id) > 0);
      if (open.length < 2) break;
      const size = Math.min(SIZE[sport], open.length >= SIZE[sport] ? SIZE[sport] : open.length >= 4 ? 4 : 2);
      if (open.length < size) break;
      const anchor = open.reduce((a, b) => (quota.get(b.id) + rnd() > quota.get(a.id) + rnd() ? b : a));
      const chosen = [anchor, ...open.filter((p) => p !== anchor).map((p) => ({ p, score: Math.abs(SKILL_INDEX[p.skill] - SKILL_INDEX[anchor.skill]) + (p.district === anchor.district ? 0 : 1.2) + rnd() * 1.6 })).sort((a, b) => a.score - b.score).slice(0, size - 1).map((x) => x.p)];
      const day = DAY0 + Math.floor(rnd() * ((DAY1 - DAY0) / 86400000)) * 86400000;
      const hour = pick(sport === "badminton" ? [7, 18, 19, 20] : [8, 9, 16, 17, 18, 19, 20]);
      const startsAt = new Date(day + hour * 3600000 - 6 * 3600000), endsAt = new Date(startsAt.getTime() + (sport === "cricket" ? 3 : 2) * 3600000);
      const id = uuid(`match:${sport}:${division}:${matches.length}`);
      matches.push({ id, sport, organizer: anchor, size, startsAt, endsAt, title: pick(TITLES[sport]), skill: "any", district: anchor.district, division });
      chosen.forEach((p, k) => { members.push({ match: id, player: p.id, team: k % 2 === 0 ? "A" : "B" }); quota.set(p.id, quota.get(p.id) - 1); });
    }
  }
}
const iso = (d) => d.toISOString();
chunk(matches, 250).forEach((rows, i) => emit(`activity-1-matches-${String(i + 1).padStart(2, "0")}.sql`, `BEGIN;
INSERT INTO public.matches (id,organizer_id,sport_id,title,division,district,area,starts_at,ends_at,required_players,skill_level,status,position_requirements)
SELECT v.id,v.org,s.id,v.title,v.division,v.district,v.district,v.starts,v.ends,v.size,'any','Completed','[]'::jsonb FROM (VALUES
${rows.map((m) => `(${q(m.id)}::uuid,${q(m.organizer.id)}::uuid,${q(m.sport)},${q(m.title)},${q(m.division)},${q(m.district)},${q(iso(m.startsAt))}::timestamptz,${q(iso(m.endsAt))}::timestamptz,${m.size})`).join(",\n")}
) AS v(id,org,sport,title,division,district,starts,ends,size) JOIN public.sports s ON s.slug=v.sport
WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v.org AND u.raw_app_meta_data->>'synthetic_seed' LIKE 'synergy-%')
ON CONFLICT (id) DO NOTHING;
COMMIT;
`));
chunk(members, 1500).forEach((rows, i) => emit(`activity-2-members-${String(i + 1).padStart(2, "0")}.sql`, `BEGIN;
INSERT INTO public.match_members (match_id,player_id,status,team_label,joined_at)
SELECT v.m,v.p,'Confirmed',v.team,mt.starts_at - interval '2 days' FROM (VALUES
${rows.map((r) => `(${q(r.match)}::uuid,${q(r.player)}::uuid,${q(r.team)})`).join(",\n")}
) AS v(m,p,team) JOIN public.matches mt ON mt.id=v.m
WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v.p AND u.raw_app_meta_data->>'synthetic_seed' LIKE 'synergy-%')
ON CONFLICT (match_id,player_id) DO NOTHING;
COMMIT;
`));

// --- simulated reviews (teammates rate each other; summary values below are derived from these rows) ----------------
const EN = { high: ["Great teammate, always communicates and plays for the team.", "Reliable and positive. Happy to play with again.", "Showed up early and set the tone for the whole game.", "Very good sportsmanship even when the game got tight.", "Calm under pressure and easy to coordinate with.", "Strong on the ball and generous with passes.", "Made the match enjoyable for everyone.", "Consistent effort from start to finish."], mid: ["Solid game overall. Could talk more during play.", "Good effort and fair play. Arrived a little late.", "Decent teammate, improving each match.", "Enjoyable match. Positioning needs some work.", "Fair player, communicates when asked.", "Good attitude and steady performance."], low: ["Arrived late and the team had to wait.", "Needs to communicate more on the field.", "Got frustrated during the game but settled later.", "Inconsistent today, but willing to learn.", "Missed some assignments. Should coordinate better."] };
const BN = { high: ["দারুণ টিমমেট, সবসময় যোগাযোগ রাখে।", "নির্ভরযোগ্য ও ইতিবাচক, আবার একসাথে খেলতে চাই।", "খেলার শুরু থেকে শেষ পর্যন্ত চমৎকার সহযোগিতা।"], mid: ["মোটের উপর ভালো খেলা, মাঠে আরও কথা বলা দরকার।", "ভালো প্রচেষ্টা ও ন্যায্য খেলা।"], low: ["আসতে দেরি করেছে, দলকে অপেক্ষা করতে হয়েছে।", "মাঠে আরও যোগাযোগ করা উচিত।"] };
const quality = (p) => 0.45 * (SKILL_INDEX[p.skill] / 3) + 0.55 * ((p.reliability - 0.55) / 0.44);
const clamp = (x) => Math.max(1, Math.min(5, Math.round(x)));
const matchMembers = new Map(); for (const m of members) { if (!matchMembers.has(m.match)) matchMembers.set(m.match, []); matchMembers.get(m.match).push(m.player); }
const reviews = [];
for (const m of matches) {
  const ids = matchMembers.get(m.id) ?? [];
  for (const reviewer of ids) {
    if (rnd() < 0.15) continue;
    for (const target of shuffle(ids.filter((x) => x !== reviewer)).slice(0, Math.min(2, ids.length - 1))) {
      const t = byId.get(target); const mu = 2.5 + 2.4 * quality(t);
      const dims = [0, 1, 2, 3, 4].map(() => clamp(mu + gauss() * 0.7));
      const avg = dims.reduce((a, b) => a + b, 0) / 5;
      const band = avg >= 4 ? "high" : avg >= 3 ? "mid" : "low";
      const comment = rnd() < 0.55 ? pick(rnd() < 0.22 ? BN[band] : EN[band]) : null;
      reviews.push({ match: m.id, reviewer, target, dims, comment, at: new Date(m.endsAt.getTime() + between(1, 40) * 3600000) });
    }
  }
}
chunk(reviews, 1200).forEach((rows, i) => emit(`activity-3-reviews-${String(i + 1).padStart(2, "0")}.sql`, `BEGIN;
INSERT INTO public.reviews (match_id,reviewer_id,reviewed_player_id,teamwork,punctuality,sportsmanship,communication,reliability,comment,status,created_at)
SELECT v.m,v.r,v.t,v.a,v.b,v.c,v.d,v.e,v.comment,'Published',v.at FROM (VALUES
${rows.map((r) => `(${q(r.match)}::uuid,${q(r.reviewer)}::uuid,${q(r.target)}::uuid,${r.dims.map((x) => `${x}::smallint`).join(",")},${r.comment === null ? "NULL::text" : q(r.comment)},${q(iso(r.at))}::timestamptz)`).join(",\n")}
) AS v(m,r,t,a,b,c,d,e,comment,at)
WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v.r AND u.raw_app_meta_data->>'synthetic_seed' LIKE 'synergy-%')
  AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v.t AND u.raw_app_meta_data->>'synthetic_seed' LIKE 'synergy-%')
ON CONFLICT (match_id,reviewer_id,reviewed_player_id) DO NOTHING;
COMMIT;
`));

// --- XP: 50 per completed match plus 10 per published review received (derived from the rows above) ---------------
const played = new Map(), received = new Map();
for (const m of members) played.set(m.player, (played.get(m.player) ?? 0) + 1);
for (const r of reviews) received.set(r.target, (received.get(r.target) ?? 0) + 1);
chunk(everyone, 400).forEach((rows, i) => emit(`activity-4-xp-${String(i + 1).padStart(2, "0")}.sql`, `BEGIN;
UPDATE public.player_profiles pp SET xp_points=v.xp,updated_at=now() FROM (VALUES
${rows.map((p) => `(${q(p.id)}::uuid,${(played.get(p.id) ?? 0) * 50 + (received.get(p.id) ?? 0) * 10})`).join(",\n")}
) AS v(id,xp) WHERE pp.user_id=v.id AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=pp.user_id AND u.raw_app_meta_data->>'synthetic_seed' LIKE 'synergy-%');
COMMIT;
`));

writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ files, players: players.length, matches: matches.length, members: members.length, reviews: reviews.length }, null, 1));
console.log(JSON.stringify({ files: files.length, players: players.length, matches: matches.length, members: members.length, reviews: reviews.length }));
