"""
Player Synergy AI v1 — FastAPI Inference Service
Model version: player-synergy-rf-prototype-1.0.0

IMPORTANT:
- Expects strictly anonymized pairwise features (no names, emails, phones, or exact addresses).
- Output is a prototype Compatibility Score (0..100), NOT a calibrated real-world probability.
"""

from __future__ import annotations

import os
import math
from functools import lru_cache
from hashlib import file_digest
from hmac import compare_digest
from pathlib import Path
from typing import Literal, Optional

import joblib
import pandas as pd
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

ARTIFACT_DIR = Path(__file__).parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "player_synergy_model.joblib"
MODEL_SHA256 = "c31ae66e2462ea657f64ecf3c4c551fc8d334d779a3ac84f59269b3b780f31ff"
MODEL_VERSION = "player-synergy-rf-prototype-1.0.0"
API_KEY = os.getenv("PLAYER_SYNERGY_API_KEY", "")
REQUIRE_API_KEY = os.getenv("VERCEL") == "1" or bool(os.getenv("VERCEL_ENV")) or os.getenv("PLAYFINDER_REQUIRE_MODEL_KEY") == "1"
MODEL_POSITIONS = {
    "football": {"goalkeeper", "defender", "midfielder", "forward"},
    "cricket": {"batter", "bowler", "all_rounder", "wicket_keeper"},
    "badminton": {"singles", "doubles"},
}
MODEL_STYLES = {"attacking", "balanced", "defensive", "strategic", "supportive"}

app = FastAPI(
    title="PlayFinder AI — Player Synergy Service",
    version="1.0.0",
)

@lru_cache(maxsize=1)
def get_model_bundle():
    with MODEL_PATH.open("rb") as artifact:
        if file_digest(artifact, "sha256").hexdigest() != MODEL_SHA256:
            raise ValueError("Unexpected model artifact")
        artifact.seek(0)
        bundle = joblib.load(artifact)
    pipeline = bundle["model"]
    columns = tuple(SynergyPredictRequest.model_fields)
    if (tuple(bundle["feature_columns"]) != columns
            or tuple(pipeline.feature_names_in_) != columns
            or list(pipeline.classes_).count(1) != 1
            or bundle["model_version"] != MODEL_VERSION):
        raise ValueError("Unexpected model contract")
    return bundle, list(pipeline.classes_).index(1)


def require_model():
    if REQUIRE_API_KEY and not API_KEY.strip():
        raise HTTPException(status_code=503, detail="Model service configuration unavailable")
    try:
        return get_model_bundle()
    except Exception as error:
        raise HTTPException(status_code=503, detail="Model unavailable") from error


class SynergyPredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)

    sport: Literal["football", "cricket", "badminton"]
    position_pair: str = Field(min_length=3, max_length=80)
    skill_gap: int = Field(ge=0, le=4)
    experience_gap_years: float = Field(ge=0, le=50)
    availability_overlap_ratio: float = Field(ge=0.0, le=1.0)
    distance_km: float = Field(ge=0.0, le=500.0)
    previous_shared_matches: int = Field(ge=0, le=1000)
    prior_teamwork_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    average_reliability_score: float = Field(ge=0.0, le=1.0)
    playing_style_pair: str = Field(min_length=3, max_length=80)

    @model_validator(mode="after")
    def validate_categories(self) -> SynergyPredictRequest:
        for value, allowed in (
            (self.position_pair, MODEL_POSITIONS[self.sport]),
            (self.playing_style_pair, MODEL_STYLES),
        ):
            pair = value.split("__")
            if len(pair) != 2 or pair != sorted(pair) or any(part not in allowed for part in pair):
                raise ValueError("Unsupported model category pair")
        return self


class SynergyPredictResponse(BaseModel):
    compatibility_score: int
    model_version: str
    score_semantics: str
    disclaimer: str


@app.get("/health")
def health() -> dict:
    require_model()
    return {
        "status": "ok",
        "model_exists": True,
        "model_version": MODEL_VERSION,
    }


@app.post("/predict", response_model=SynergyPredictResponse)
def predict(
    payload: SynergyPredictRequest,
    x_api_key: Optional[str] = Header(default=None),
) -> SynergyPredictResponse:
    if API_KEY and not compare_digest((x_api_key or "").encode(), API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized service request")

    bundle, positive_class = require_model()
    pipeline = bundle["model"]
    feature_columns = bundle["feature_columns"]

    row = pd.DataFrame(
        [{col: getattr(payload, col) for col in feature_columns}],
        columns=feature_columns,
    )
    try:
        proba = float(pipeline.predict_proba(row)[0][positive_class])
        if not math.isfinite(proba) or not 0 <= proba <= 1:
            raise ValueError("Invalid model prediction")
    except Exception as error:
        raise HTTPException(status_code=503, detail="Model inference unavailable") from error
    score = round(proba * 100)

    return SynergyPredictResponse(
        compatibility_score=score,
        model_version=str(bundle.get("model_version", "player-synergy-rf-prototype-1.0.0")),
        score_semantics=str(
            bundle.get(
                "score_semantics",
                "prototype compatibility score derived from predict_proba; not a validated real-world probability",
            )
        ),
        disclaimer=(
            "Prototype Compatibility Score trained on synthetic assumptions; "
            "not a calibrated real-world probability."
        ),
    )
