import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
if (existsSync(path.join(root, ".env.local"))) process.loadEnvFile(path.join(root, ".env.local"));
const production = process.argv.includes("--production");
const nextArgs = process.argv.slice(2).filter((value) => value !== "--production");
if (process.env.VERCEL && !process.env.PLAYER_SYNERGY_API_URL) throw new Error("Hosted startup requires the configured model service URL.");
const base = new URL(process.env.PLAYER_SYNERGY_API_URL || "http://127.0.0.1:8421");
const local = base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname);
const environment = { ...process.env, PLAYER_SYNERGY_API_URL: base.href.replace(/\/$/, "") };
const children = [];
if (local) {
  environment.PLAYER_SYNERGY_API_KEY ||= randomBytes(32).toString("hex");
  const healthy = async () => {
    try {
      const response = await fetch(`${base.origin}/predict`, { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": environment.PLAYER_SYNERGY_API_KEY }, body: JSON.stringify({ sport: "football", position_pair: "defender__forward", skill_gap: 1, experience_gap_years: 3, availability_overlap_ratio: .5, distance_km: 8, previous_shared_matches: 0, prior_teamwork_rating: null, average_reliability_score: .9, playing_style_pair: "attacking__balanced" }), signal: AbortSignal.timeout(1500) });
      const data = await response.json();
      return response.ok && data.model_version === "player-synergy-rf-prototype-1.0.0" && Number.isInteger(data.compatibility_score);
    } catch { return false; }
  };
  if (!(await healthy())) {
    const candidates = [process.env.PLAYFINDER_MODEL_PYTHON, ".venv/Scripts/python.exe", "dist/playfinder-ai-local-acceptance/ai-venv/Scripts/python.exe", ".venv/bin/python", ".venv-model/Scripts/python.exe"].filter(Boolean);
    const python = candidates.map((candidate) => path.resolve(root, candidate)).find(existsSync);
    if (!python) throw new Error("Model Python runtime missing. Create .venv and install services/player_synergy_ai/requirements.txt, or set PLAYFINDER_MODEL_PYTHON.");
    const model = spawn(python, ["-m", "uvicorn", "main:app", "--host", base.hostname, "--port", base.port || "8421"], { cwd: path.join(root, "services/player_synergy_ai"), env: { ...environment, PLAYFINDER_REQUIRE_MODEL_KEY: "1" }, stdio: "inherit", windowsHide: true });
    children.push(model);
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (model.exitCode !== null) break;
      if (await healthy()) { ready = true; break; }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (!ready) { model.kill(); throw new Error("The pinned model did not become ready. Check Python dependencies or a conflicting model port/key."); }
  }
  console.log("Pinned Player Synergy model ready. Starting website with the same private model configuration.");
}
const next = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), production ? "start" : "dev", ...nextArgs], { cwd: root, env: environment, stdio: "inherit", windowsHide: true });
children.push(next);
const stop = () => { for (const child of children) if (child.exitCode === null) child.kill(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", (code) => { stop(); process.exitCode = code ?? 1; });
