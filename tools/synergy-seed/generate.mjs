// Deterministic generator for 45 synthetic Player profiles (staging only).
// Usage: node tools/synergy-seed/generate.mjs > seed.sql   (then review and apply to STAGING only)
// Records are identified internally by auth.users.raw_app_meta_data.synthetic_seed = 'synergy-v1'
// and a reserved ".test" email address. Nothing here is shown in the user interface.
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const SEED_TAG = "synergy-v1";
let state = 20261220;
const rnd = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

const FIRST = ["Rafi","Tanvir","Sabbir","Nabil","Imran","Fahim","Zahid","Mahir","Shafin","Rakib","Tasnim","Nusrat","Farhana","Sadia","Mim","Jannat","Tahmid","Arif","Sakib","Rony","Hasan","Nayeem","Siam","Shuvo","Antor","Orpita","Lamia","Ishrat","Raisa","Priya","Tonmoy","Emon","Sohan","Yeasin","Mehedi","Rifat","Kabir","Aninda","Shormi","Nishat","Tuhin","Rubel","Habib","Munna","Sumon","Ayaan","Rifa","Tamim","Zubair","Sayma"];
const LAST = ["Ahmed","Hossain","Rahman","Islam","Chowdhury","Karim","Sarker","Mondal","Khan","Uddin","Biswas","Das","Roy","Talukder","Majumder","Sheikh","Miah","Paul","Bhuiyan","Haque","Sultana","Akter","Begum","Khatun","Siddique"];

const DISTRICTS = [["Dhaka","Dhaka",14],["Dhaka","Gazipur",5],["Dhaka","Narayanganj",4],["Chattogram","Chattogram",7],["Sylhet","Sylhet",4],["Rajshahi","Rajshahi",4],["Khulna","Khulna",4],["Chattogram","Cumilla",3]];
const DISTRICT_POOL = DISTRICTS.flatMap(([div, d, w]) => Array(w).fill([div, d]));
const SKILLS = { beginner: { exp: [0, 1], rel: [0.55, 0.85], xp: [0, 250] }, intermediate: { exp: [1, 4], rel: [0.7, 0.93], xp: [200, 1200] }, advanced: { exp: [3, 8], rel: [0.8, 0.97], xp: [1000, 3200] }, professional: { exp: [6, 15], rel: [0.88, 0.99], xp: [3000, 7500] } };
const SKILL_POOL = [...Array(10).fill("beginner"), ...Array(17).fill("intermediate"), ...Array(12).fill("advanced"), ...Array(6).fill("professional")];
const POSITIONS = { football: ["goalkeeper","defender","midfielder","forward"], cricket: ["batter","bowler","all_rounder","wicket_keeper"], badminton: ["singles","doubles"] };
const STYLE_BY_POSITION = { goalkeeper: ["defensive","supportive","balanced"], defender: ["defensive","balanced","supportive"], midfielder: ["strategic","balanced","supportive"], forward: ["attacking","balanced","strategic"], batter: ["attacking","strategic","balanced"], bowler: ["strategic","attacking","balanced"], all_rounder: ["balanced","attacking","supportive"], wicket_keeper: ["supportive","defensive","strategic"], singles: ["attacking","strategic","defensive"], doubles: ["supportive","balanced","strategic"] };
const WINDOWS = ["weekday_morning","weekday_afternoon","weekday_evening","weekend_morning","weekend_afternoon","weekend_evening"];
const SPORT_POOL = [...Array(25).fill(["football"]), ...Array(10).fill(["cricket"]), ...Array(5).fill(["badminton"]), ["football","cricket"],["football","cricket"],["football","badminton"],["cricket","badminton"],["football","cricket"]];

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const uuid = (key) => { const h = createHash("md5").update(`playfinder-synergy-seed-v1:${key}`).digest("hex"); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`; };

const used = new Set(); const players = [];
const skillOrder = shuffle(SKILL_POOL).slice(0, 45);
const sportOrder = shuffle(SPORT_POOL).slice(0, 45);
const districtOrder = shuffle(DISTRICT_POOL);
for (let i = 0; i < 45; i++) {
  let first, last, username;
  do { first = pick(FIRST); last = pick(LAST); username = `${first}${last}`.toLowerCase().replace(/[^a-z]/g, "") + (rnd() < 0.5 ? between(1, 99) : ""); } while (used.has(username));
  used.add(username);
  const skill = skillOrder[i], cfg = SKILLS[skill];
  const sports = sportOrder[i];
  const positions = {};
  for (const s of sports) positions[s] = shuffle(POSITIONS[s]).slice(0, s === "badminton" ? 1 : between(1, 2));
  const primary = positions[sports[0]][0];
  const experience = between(...cfg.exp);
  const reliability = Number((cfg.rel[0] + rnd() * (cfg.rel[1] - cfg.rel[0])).toFixed(3));
  const xp = Math.min(cfg.xp[1], Math.max(cfg.xp[0], cfg.xp[0] + Math.round(((experience - cfg.exp[0] + 1) / (cfg.exp[1] - cfg.exp[0] + 1)) * (cfg.xp[1] - cfg.xp[0]) * (0.7 + rnd() * 0.3))));
  const [division, district] = districtOrder[i % districtOrder.length];
  const windows = shuffle(WINDOWS).slice(0, between(2, 5)).sort();
  players.push({ username, display: `${first} ${last}`, skill, style: pick(STYLE_BY_POSITION[primary]), experience, reliability, xp, division, district, windows, positions });
}

export const v1Players = players;
export { uuid, q, SEED_TAG };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
const out = ["BEGIN;"];
for (const p of players) {
  const id = uuid(p.username);
  out.push(`INSERT INTO auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new,email_change_token_current,phone_change,phone_change_token,reauthentication_token)
VALUES ('00000000-0000-0000-0000-000000000000',${q(id)},'authenticated','authenticated',${q(`${p.username}@playfinder-seed.test`)},'',now(),
 ${q(JSON.stringify({ provider: "email", providers: ["email"], synthetic_seed: SEED_TAG }))}::jsonb,
 ${q(JSON.stringify({ registration_role: "player", account_name: p.username, display_name: p.display }))}::jsonb,now(),now(),'','','','','','','','')
ON CONFLICT (id) DO NOTHING;`);
  out.push(`UPDATE public.player_profiles pp SET skill_level=${q(p.skill)}, playing_style=${q(p.style)}, experience_years=${p.experience}, preferred_division=${q(p.division)}, preferred_district=${q(p.district)}, availability_windows=${q(JSON.stringify(p.windows))}::jsonb, reliability_score=${p.reliability}, xp_points=${p.xp}, updated_at=now()
WHERE pp.user_id=${q(id)} AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=pp.user_id AND u.raw_app_meta_data->>'synthetic_seed'=${q(SEED_TAG)});`);
  for (const [sport, list] of Object.entries(p.positions)) for (const pos of list) {
    out.push(`INSERT INTO public.player_sport_positions (player_id,sport_id,position_key) SELECT ${q(id)},s.id,${q(pos)} FROM public.sports s WHERE s.slug=${q(sport)} AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=${q(id)} AND u.raw_app_meta_data->>'synthetic_seed'=${q(SEED_TAG)}) ON CONFLICT (player_id,sport_id,position_key) DO NOTHING;`);
  }
}
out.push("COMMIT;");
if (process.argv[2] === "--summary") console.error(JSON.stringify(players.map(({ username, skill, style, experience, reliability, xp, district }) => ({ username, skill, style, experience, reliability, xp, district })), null, 1));
console.log(out.join("\n"));

}
