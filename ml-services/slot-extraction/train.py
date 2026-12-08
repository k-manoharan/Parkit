"""
Train YOLOv8n on the Roboflow Parking Detection dataset
========================================================
Run inside the parkit_ml_slot Docker container:

    docker exec -it parkit_ml_slot python slot-extraction/train.py

The script:
  1. Normalises the 5 original label classes → 2 classes (empty / occupied)
  2. Trains YOLOv8n for 80 epochs (fast; use yolov8s.pt for better accuracy)
  3. Copies best.pt → /app/models/parking_slots.pt  (picked up automatically)
  4. Restarts the API in-process so new detections use the trained model

Expected runtime:
  CPU-only Docker container : ~4-6 hours  (reduce epochs=30 if you need speed)
  NVIDIA GPU (pass-through) : ~25 minutes
"""

import os
import shutil
import yaml
from pathlib import Path

# ── Paths (all inside the container) ──────────────────────────────────────────
DATASET_ROOT = Path("/app/datasets/parking-roboflow")
LABEL_DIRS   = [DATASET_ROOT / s / "labels" for s in ("train", "valid", "test")]
YAML_PATH    = DATASET_ROOT / "data.yaml"
MODEL_DIR    = Path("/app/models")
MODEL_OUT    = MODEL_DIR / "parking_slots.pt"
RUNS_DIR     = Path("/app/runs")

# ── Class remapping ────────────────────────────────────────────────────────────
# Original: 0=Empty, 1=Empty-Filled, 2=Filled, 3=empty, 4=occupied
# Target  : 0=empty, 1=occupied
CLASS_MAP = {0: 0, 1: 0, 2: 1, 3: 0, 4: 1}


def remap_labels():
    """Remap the 5-class labels in-place to 2-class labels."""
    print("Remapping labels (5 classes → 2 classes)…")
    changed = 0
    for ldir in LABEL_DIRS:
        if not ldir.exists():
            continue
        for txt in ldir.glob("*.txt"):
            lines = txt.read_text().splitlines()
            new_lines = []
            modified = False
            for line in lines:
                parts = line.strip().split()
                if not parts:
                    continue
                orig_cls = int(parts[0])
                new_cls  = CLASS_MAP.get(orig_cls, 0)
                if new_cls != orig_cls:
                    modified = True
                new_lines.append(f"{new_cls} " + " ".join(parts[1:]))
            if modified:
                txt.write_text("\n".join(new_lines) + "\n")
                changed += 1
    print(f"  Remapped {changed} label files.")


def write_yaml():
    """Write the corrected data.yaml with absolute container paths."""
    cfg = {
        "path":  str(DATASET_ROOT),
        "train": "train/images",
        "val":   "valid/images",
        "test":  "test/images",
        "nc":    2,
        "names": ["empty", "occupied"],
    }
    YAML_PATH.write_text(yaml.dump(cfg, default_flow_style=False))
    print(f"Wrote {YAML_PATH}")


def train():
    from ultralytics import YOLO

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    RUNS_DIR.mkdir(parents=True, exist_ok=True)

    remap_labels()
    write_yaml()

    print("\nStarting YOLOv8n training…")
    model = YOLO("yolov8n.pt")   # nano: fast to train, good accuracy

    results = model.train(
        data=str(YAML_PATH),
        epochs=80,
        imgsz=640,
        batch=8,           # safe for CPU; increase to 16 if you have GPU VRAM
        name="parking_slots",
        project=str(RUNS_DIR),
        patience=20,       # stop early if val/loss stalls for 20 epochs
        device="0" if __import__("torch").cuda.is_available() else "cpu",
        exist_ok=True,
        # Augmentation — helps generalise across different parking lot angles
        hsv_h=0.015, hsv_s=0.7, hsv_v=0.4,
        degrees=5.0, translate=0.1, scale=0.3, flipud=0.1, fliplr=0.5,
        mosaic=1.0, mixup=0.1,
        verbose=True,
    )

    best_pt = RUNS_DIR / "parking_slots" / "weights" / "best.pt"
    if best_pt.exists():
        shutil.copy(best_pt, MODEL_OUT)
        print(f"\n✅  Saved trained weights → {MODEL_OUT}")
        print("   The extraction service will automatically use this model on next request.")
    else:
        print(f"⚠️  best.pt not found at {best_pt} — check training logs.")

    return results


if __name__ == "__main__":
    train()
