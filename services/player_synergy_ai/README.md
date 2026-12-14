# Player Synergy AI Service (`player-synergy-rf-prototype-1.0.0`)

Isolated Python FastAPI inference service for PlayFinder AI.

The owner-supplied `player_synergy_ai_v1.zip` contains the exact bundled pipeline already installed at `artifacts/player_synergy_model.joblib`. The model SHA-256 is `c31ae66e2462ea657f64ecf3c4c551fc8d334d779a3ac84f59269b3b780f31ff`. The service checks the bytes, ordered input features, model version and positive class before reporting readiness. The archive records a synthetic training label and supplies the fitted preprocessing pipeline. It requires no external inference API. Keep the ZIP and dataset out of the browser bundle.

## Setup & Run Locally

```bash
cd services/player_synergy_ai
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8001
```

For local gateway use, configure `PLAYER_SYNERGY_API_URL=http://127.0.0.1:8001` in the Next.js server environment. Set the same private `PLAYER_SYNERGY_API_KEY` for both service processes when enabling authentication. The local acceptance run used a disposable key and verified direct FastAPI predictions against `/api/ai/synergy`. [Inference evidence](../../dist/playfinder-ai-local-acceptance/ai-end-to-end.log)

## Security & Privacy Rules
- Never place `.joblib` artifacts inside `public/` or the Next.js client bundle.
- Only anonymized 10-feature vectors are accepted (`extra="forbid"` rejects PII fields).
- Set `PLAYER_SYNERGY_API_KEY` and `PLAYER_SYNERGY_API_URL=http://127.0.0.1:8001` in Next.js server environment variables for authenticated server-to-server calls.
- Always label output as **Compatibility Score** (prototype synthetic score, not a calibrated real-world probability).
