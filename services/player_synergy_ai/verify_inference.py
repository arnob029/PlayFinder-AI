"""Verify the pinned model through local FastAPI and Next.js HTTP boundaries."""

import json
import os
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from main import MODEL_VERSION


def call(path, payload=None, key=None):
    headers = {"Content-Type": "application/json"}
    if key:
        headers["X-API-Key"] = key
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    try:
        with urlopen(Request(path, data=body, headers=headers), timeout=30) as response:
            return response.status, json.load(response)
    except HTTPError as response:
        with response:
            return response.code, json.load(response)


model = "http://127.0.0.1:8421"
gateway = "http://127.0.0.1:3142/api/ai/synergy"
key = os.environ["PLAYER_SYNERGY_API_KEY"]
assert call(f"{model}/health") == (200, {"status": "ok", "model_exists": True, "model_version": MODEL_VERSION})
features = {
    "sport": "football",
    "position_pair": "defender__forward",
    "skill_gap": 1,
    "experience_gap_years": 3,
    "availability_overlap_ratio": 0.5,
    "distance_km": 8,
    "previous_shared_matches": 0,
    "prior_teamwork_rating": None,
    "average_reliability_score": 0.9,
    "playing_style_pair": "attacking__balanced",
}
contrast = features | {"skill_gap": 4, "availability_overlap_ratio": 0.05, "distance_km": 150}
assert call(f"{model}/predict", features)[0] == 401
assert call(f"{model}/predict", features | {"skill_gap": "1"}, key)[0] == 422
assert call(gateway, {"features": features | {"unknown": "synthetic"}})[0] == 400

scores = []
for vector in (features, contrast):
    status, result = call(f"{model}/predict", vector, key)
    assert status == 200 and result["model_version"] == MODEL_VERSION
    score = result["compatibility_score"]
    assert type(score) is int and 0 <= score <= 100
    status, response = call(gateway, {"features": vector})
    assert status == 200 and response["source"] == "fastapi" and response["modelVersion"] == MODEL_VERSION
    assert response["compatibilityScore"] == score
    scores.append(score)
assert scores[0] != scores[1], scores
print(f"PASS: exact FastAPI and Next.js model score parity {scores}; health, key rejection, and validation passed.")
