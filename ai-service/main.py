import io
import math
import os
import time
from typing import Dict, List

from fastapi import FastAPI, File, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageFilter, ImageStat
from transformers import pipeline

MODEL_ID = os.getenv("HF_MODEL_ID", "dima806/deepfake_vs_real_image_detection")
DEVICE = "cpu"
_model = None

app = FastAPI(title="DeepFakeShield Real AI Service", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_REGISTRY = {
    "hf-vit-default": {
        "name": "HF ViT Deepfake Detector",
        "model_id": MODEL_ID,
        "mode": "real",
        "note": "Primary public Hugging Face image-classification model.",
    },
    "efficientnet-template": {
        "name": "EfficientNet Template",
        "model_id": MODEL_ID,
        "mode": "template",
        "note": "Template slot. It currently routes to the default public model until a local EfficientNet checkpoint is added.",
    },
    "xception-template": {
        "name": "XceptionNet Template",
        "model_id": MODEL_ID,
        "mode": "template",
        "note": "Template slot. It currently routes to the default public model until a local Xception checkpoint is added.",
    },
    "convnext-template": {
        "name": "ConvNeXt Template",
        "model_id": MODEL_ID,
        "mode": "template",
        "note": "Template slot. It currently routes to the default public model until a local ConvNeXt checkpoint is added.",
    },
    "ensemble-demo": {
        "name": "Ensemble Demo Mode",
        "model_id": MODEL_ID,
        "mode": "ensemble",
        "note": "Combines the default model score with lightweight artifact indicators for demonstration.",
    },
}


def get_model():
    global _model
    if _model is None:
        _model = pipeline("image-classification", model=MODEL_ID, device=-1)
    return _model


def normalize_prediction(label: str, confidence: float) -> str:
    clean = label.lower()
    if "fake" in clean or "ai" in clean or "generated" in clean or "synthetic" in clean:
        return "FAKE"
    if "real" in clean or "human" in clean or "authentic" in clean:
        return "REAL"
    return "SUSPICIOUS" if confidence > 0.72 else "REAL"


def calibrate_confidence(confidence: float) -> float:
    # Light calibration for UI display; not a scientifically validated calibration layer.
    value = 0.5 + (confidence - 0.5) * 0.86
    return round(max(0.01, min(0.99, value)), 4)


def image_entropy(gray: Image.Image) -> float:
    hist = gray.histogram()
    total = sum(hist) or 1
    entropy = 0.0
    for count in hist:
        if count:
            p = count / total
            entropy -= p * math.log2(p)
    return round(entropy, 3)


def artifact_analysis(image: Image.Image) -> Dict[str, object]:
    rgb = image.convert("RGB")
    gray = image.convert("L")
    w, h = rgb.size
    stat = ImageStat.Stat(rgb)
    sharp = gray.filter(ImageFilter.FIND_EDGES)
    edge_stat = ImageStat.Stat(sharp)
    edge_density = round(sum(edge_stat.mean) / 255.0, 4)
    entropy = image_entropy(gray)
    aspect = round(w / max(h, 1), 3)
    brightness = round(sum(stat.mean) / 3.0, 2)
    contrast = round(sum(stat.stddev) / 3.0, 2)

    flags: List[str] = []
    if entropy < 6.2:
        flags.append("Low texture entropy")
    if contrast < 28:
        flags.append("Low contrast / possible smoothing")
    if edge_density < 0.03:
        flags.append("Weak edge detail")
    if w < 256 or h < 256:
        flags.append("Low resolution image")
    if not flags:
        flags.append("No strong low-level artifact flag from lightweight checks")

    return {
        "width": w,
        "height": h,
        "aspectRatio": aspect,
        "entropy": entropy,
        "edgeDensity": edge_density,
        "brightness": brightness,
        "contrast": contrast,
        "flags": flags,
        "note": "These are lightweight image-quality indicators, not standalone forensic proof.",
    }


def explanation_points(normalized: str, confidence: float, artifacts: Dict[str, object]) -> List[Dict[str, object]]:
    base = 0.35 if normalized == "REAL" else 0.62
    entropy = float(artifacts.get("entropy", 7.0))
    edge = float(artifacts.get("edgeDensity", 0.06))
    return [
        {"x": 31, "y": 39, "intensity": round(min(0.95, base + confidence * 0.18), 2), "reason": "Facial/texture attention region"},
        {"x": 57, "y": 46, "intensity": round(min(0.9, base + (7.5 - entropy) * 0.06), 2), "reason": "Texture entropy review"},
        {"x": 72, "y": 64, "intensity": round(min(0.82, base + (0.08 - edge) * 2.2), 2), "reason": "Compression/edge artifact review"},
    ]


@app.get("/health")
def health():
    return {
        "status": "online",
        "model": MODEL_ID,
        "device": DEVICE,
        "message": "AI service is ready. Model loads lazily on first prediction.",
        "availableModelKeys": list(MODEL_REGISTRY.keys()),
    }


@app.get("/models")
def models():
    return {"items": MODEL_REGISTRY}


@app.post("/predict")
async def predict(file: UploadFile = File(...), modelKey: str = Query("hf-vit-default")):
    started = time.time()
    contents = await file.read()
    image = Image.open(io.BytesIO(contents)).convert("RGB")
    selected = MODEL_REGISTRY.get(modelKey, MODEL_REGISTRY["hf-vit-default"])

    clf = get_model()
    raw = clf(image)
    top_scores = [{"label": item["label"], "score": float(item["score"])} for item in raw]
    best = max(top_scores, key=lambda x: x["score"])
    raw_prediction = best["label"]
    confidence = float(best["score"])
    normalized = normalize_prediction(raw_prediction, confidence)

    artifacts = artifact_analysis(image)

    # Demonstration ensemble: add a small artifact penalty/boost to suspicious classes.
    if selected["mode"] == "ensemble":
        flags = artifacts.get("flags", [])
        risky_flag_count = len([f for f in flags if "No strong" not in str(f)])
        if risky_flag_count and normalized == "REAL" and confidence < 0.82:
            normalized = "SUSPICIOUS"
            raw_prediction = "suspicious-artifact-ensemble"
            confidence = min(0.88, confidence + 0.08 + risky_flag_count * 0.03)

    calibrated = calibrate_confidence(confidence)
    elapsed = int((time.time() - started) * 1000)

    notes = [
        f"Model route: {selected['name']}.",
        selected["note"],
        "Prediction generated by a public Hugging Face image-classification model route.",
        "Lightweight artifact indicators are included for analyst review.",
        "Use this result as decision support, not final forensic evidence.",
    ]

    return {
        "rawPrediction": raw_prediction,
        "normalizedPrediction": normalized,
        "confidence": confidence,
        "calibratedConfidence": calibrated,
        "model": selected["name"],
        "modelKey": modelKey,
        "inferenceMs": elapsed,
        "topScores": top_scores,
        "artifactAnalysis": artifacts,
        "explanationMap": explanation_points(normalized, confidence, artifacts),
        "notes": notes,
        "usedFallback": False,
    }
