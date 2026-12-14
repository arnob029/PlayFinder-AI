"""Run the model acceptance against an isolated local ASGI process."""

import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


SERVICE = Path(__file__).resolve().parents[2] / "services" / "player_synergy_ai"
FEATURES = {
    "sport": "football", "position_pair": "defender__forward", "playing_style_pair": "attacking__balanced",
    "skill_gap": 1, "experience_gap_years": 3, "availability_overlap_ratio": 0.5, "distance_km": 8,
    "previous_shared_matches": 0, "prior_teamwork_rating": None, "average_reliability_score": 0.9,
}


def verify(enabled):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    key = secrets.token_hex(20) if enabled else ""
    environment = dict(os.environ, VERCEL="1", PLAYER_SYNERGY_API_KEY=key)
    started = time.monotonic()
    child = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=SERVICE, env=environment, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    def request(path, data=None, auth=None):
        headers = {"Content-Type": "application/json"}
        if auth:
            headers["X-API-Key"] = auth
        body = None if data is None else json.dumps(data).encode()
        req = Request(f"http://127.0.0.1:{port}{path}", data=body, headers=headers)
        try:
            with urlopen(req, timeout=15) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            with error:
                return error.code, json.load(error)

    try:
        for _ in range(100):
            try:
                health = request("/health")
                break
            except URLError:
                if child.poll() is not None:
                    raise RuntimeError("The local model process stopped.")
                time.sleep(0.1)
        else:
            raise RuntimeError("The local model process never became reachable.")

        if enabled:
            assert health[0] == 200 and health[1]["model_exists"]
            print(f"PASS: Python {sys.version_info.major}.{sys.version_info.minor} first process start and model readiness: {time.monotonic() - started:.2f}s")
            assert request("/predict", FEATURES)[0] == 401
            assert request("/predict", FEATURES | {"skill_gap": "1"}, key)[0] == 422
            first = request("/predict", FEATURES, key)
            second = request("/predict", FEATURES | {"skill_gap": 4, "availability_overlap_ratio": 0.05, "distance_km": 150}, key)
            assert first[0] == second[0] == 200
            assert [first[1]["compatibility_score"], second[1]["compatibility_score"]] == [45, 10]
            print("PASS: protected inference scores 45 and 10; missing-key and invalid requests were rejected.")
        else:
            assert health[0] == 503 and request("/predict", FEATURES)[0] == 503
            print("PASS: hosted mode without a model key fails closed.")
    finally:
        child.terminate()
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


if __name__ == "__main__":
    verify(True)
    verify(False)
