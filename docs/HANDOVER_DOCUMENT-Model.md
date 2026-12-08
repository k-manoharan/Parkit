# Polygon-Defined Parking Slot Decider — Model Handover Document

> **Purpose**: This document describes the `polygon-defined-parking-slot-decider/` Python sub-project — an AI-powered parking lot occupancy detector. It is a standalone computer-vision component that can be integrated as the **slot-occupancy camera backend** for the main Smart Parking System.
>
> **Location in workspace**: `v01/polygon-defined-parking-slot-decider/`
>
> **Version**: v3.1 — *Accurate Polygon UI* (as declared in `run.py`)
>
> **Last updated**: September 2026

---

## 1. What This System Does

The system takes a **parking lot video or image** as input and determines in real time whether each defined parking slot is **free (green)** or **occupied (red)**.

Workflow in one sentence: *A human operator defines each parking slot once by clicking its four corners → the system saves those polygons → on every subsequent video frame it uses image processing + pixel counting to decide if each polygon is occupied.*

An optional YOLOv8 deep-learning model (`CarDetector`) can be triggered on demand (`D` key) to run bounding-box vehicle detection on top of the polygon occupancy map.

---

## 2. Repository File Map

```
polygon-defined-parking-slot-decider/
├── run.py                          # ← PRIMARY ENTRY POINT (CLI)
├── enhanced_parking_detector.py    # ← Core class: EnhancedParkingDetector
├── car_detector.py                 # ← YOLOv8 wrapper: CarDetector
├── config.py                       # ← All tunable parameters (single source of truth)
├── gui.py                          # ← Optional PyQt5 GUI (legacy rectangle approach)
├── main.py                         # ← Deprecated rectangle-based detector (do not use)
│
├── CarParkPos                      # ← Pickle file: saved polygon layout (binary)
├── yolov8n.pt                      # ← YOLOv8-nano weights (auto-downloaded by ultralytics)
│
├── carPark.mp4                     # Test video 1
├── carPark1.mp4                    # Test video 2
├── carParkImg.png                  # Test image 1
├── carParkImg1.jpg                 # Test image 2
├── carParkImg_fixed.png            # Test image (fixed perspective)
│
├── data/
│   └── parking_status.csv          # Appended occupancy log (timestamp, total, free, occupied)
├── reports/
│   └── parking_report_*.png/txt    # Per-run reports with stats + charts
│
├── tests/
│   ├── test_parking_detector.py    # Core detector unit tests
│   ├── test_car_detector.py        # YOLOv8 wrapper tests
│   ├── test_config.py              # Config validation tests
│   ├── test_integration.py         # End-to-end integration tests
│   └── __init__.py
│
├── requirements.txt                # Production Python dependencies
├── requirements-dev.txt            # Dev/test dependencies (pytest, black, etc.)
├── setup.cfg                       # pytest + linting configuration
├── pytest.ini                      # pytest discovery settings
├── .pre-commit-config.yaml         # black + flake8 pre-commit hooks
├── setup_directories.py            # Creates data/ reports/ models/ on first run
├── parking_detection.log           # Runtime log file
└── README.md                       # Quick-start guide
```

---

## 3. Technology Stack

| Component | Library | Version Constraint | Role |
|:---|:---|:---|:---|
| Computer Vision | `opencv-python` | ≥4.8, <5.0 | Frame capture, image processing, drawing |
| Deep Learning | `ultralytics` (YOLOv8) | ≥8.0.200, <9.0 | Vehicle bounding-box detection (on-demand) |
| Neural Net Backend | `torch` + `torchvision` | ≥2.0 | Auto-installed with ultralytics |
| Numerical | `numpy` | ≥1.24, <2.0 | Array ops, polygon masking |
| Data / CSV | `pandas` | ≥2.0, <3.0 | CSV occupancy log |
| Reporting | `matplotlib` + `seaborn` | ≥3.7 / ≥0.12 | Charts in reports |
| GUI (optional) | `PyQt5` | ≥5.15, <6.0 | Desktop GUI (legacy) |
| CV Utilities | `cvzone` | ≥1.6.1, <2.0 | Text overlays on frames |
| Image I/O | `Pillow` | ≥10.0, <11.0 | Image loading helpers |

---

## 4. Configuration (`config.py`)

All parameters are declared as `Final` typed constants. **Edit this file** to tune the system — no other files need to change.

| Constant | Default | Description |
|:---|:---|:---|
| `PARKING_WIDTH` | `107` | Width (px) of a default parking slot (used by legacy systems) |
| `PARKING_HEIGHT` | `48` | Height (px) of a default parking slot (used by legacy systems) |
| `OCCUPANCY_THRESHOLD` | `900` | Base pixel count used to derive `threshold_ratio` for polygon occupancy |
| `CONFIDENCE_THRESHOLD` | `0.5` | YOLOv8 minimum confidence to count a detection |
| `MODEL_PATH` | `"yolov8n.pt"` | Path to YOLO weights file |
| `CAR_CLASSES` | `[2, 3, 5, 7]` | COCO class IDs: car (2), motorcycle (3), bus (5), truck (7) |
| `POSITION_FILE` | `"CarParkPos"` | Pickle file storing polygon layout |
| `DEFAULT_VIDEO_PATH` | `"carPark.mp4"` | Default video (used by legacy `main.py` only) |
| `CSV_FILE` | `"parking_status.csv"` | Output CSV filename (placed in `DATA_DIR`) |
| `CSV_APPEND_MODE` | `True` | If True, new rows are appended; if False, file is overwritten each run |
| `REPORTS_DIR` | `"reports"` | Folder for PNG + TXT reports |
| `DATA_DIR` | `"data"` | Folder for CSV log |
| `BORDER_SIZE` | `50` | GUI border padding |
| `MIN_ZOOM` / `MAX_ZOOM` | `0.5` / `3.0` | Zoom range |

---

## 5. Core Architecture

### 5.1 The Two-Coordinate System (Critical Design Decision)

This is the most important concept in the codebase. **All polygon data is stored in original-frame coordinates**, but the OpenCV window displays a *resized* frame (max 1280×720). Mouse callbacks fire in display coordinates.

```
ORIGINAL FRAME  ─────► stored in self.posList (pickle)
      ▲                  used for all occupancy calculations
      │
  scale_x / scale_y
      │
DISPLAY FRAME  ◄─────► what the user sees and clicks on
```

The `EnhancedParkingDetector` class provides two conversion helpers:

| Method | Direction | Usage |
|:---|:---|:---|
| `_mouse_to_image(x, y)` | DISPLAY → ORIGINAL | Called in `mouse_callback` to convert every click |
| `_image_to_display(point)` | ORIGINAL → DISPLAY | Called before drawing polygons on screen |
| `_polygon_to_display(polygon)` | ORIGINAL → DISPLAY | Converts all 4 corners of a saved polygon |

`_set_display_size(image)` recomputes `scale_x`, `scale_y`, `display_width`, `display_height` on every frame so the display always fits within 1280×720 while preserving aspect ratio.

> **Why this matters for integration**: When the backend system receives a polygon layout from `CarParkPos`, the coordinates are in the **original camera resolution**. Never scale them before using with `cv2.pointPolygonTest` or mask operations.

---

### 5.2 Slot Definition & Storage

**Polygon format** stored in `CarParkPos` (Python `pickle`):

```python
# self.posList is a List[Polygon]
# A Polygon is List[Tuple[int, int]]  — exactly 4 points in clockwise/angular order

[
    [(x1, y1), (x2, y2), (x3, y3), (x4, y4)],  # Slot 1
    [(x1, y1), (x2, y2), (x3, y3), (x4, y4)],  # Slot 2
    ...
]
```

**Validation** (`_valid_polygon`):
- Must be a list/tuple of exactly 4 elements
- Each element must be a 2-element coordinate
- `cv2.contourArea()` of the 4 points must be > 20 px² (rejects accidental near-zero clicks)

**Point ordering** (`_order_polygon`): After 4 clicks, points are sorted by their angle from the polygon centroid so the polygon is always stable regardless of which corner was clicked first.

**Backward compatibility**: The old `CarParkPos` format was a `List[Tuple[int,int]]` (rectangle top-left corners). The new format is a `List[List[Tuple[int,int]]]` (polygons). `load_parking_positions()` detects the old format and rejects it silently, starting with an empty layout. **Delete the old `CarParkPos` file before the first run with the polygon system.**

---

### 5.3 Occupancy Detection Algorithm

For each saved polygon, on every frame:

```python
# 1. Create a binary mask the same size as the frame
mask = np.zeros(frame.shape[:2], dtype=np.uint8)
cv2.fillPoly(mask, [polygon_points], 255)         # Fill polygon area white

# 2. Count how many pixels in the mask are non-zero (polygon area)
polygon_area = cv2.countNonZero(mask)

# 3. Bitwise-AND the preprocessed (threshold) frame with the mask
inside = cv2.bitwise_and(img_processed, img_processed, mask=mask)

# 4. Count "foreground" pixels inside the polygon
foreground = cv2.countNonZero(inside)

# 5. Compute occupancy ratio
occupancy_ratio = foreground / polygon_area

# 6. Compare against adaptive threshold
threshold_ratio = clip(OCCUPANCY_THRESHOLD / (PARKING_WIDTH * PARKING_HEIGHT), 0.05, 0.35)
is_free = occupancy_ratio < threshold_ratio
```

**Preprocessing pipeline** (applied before occupancy check):
```
BGR frame
  → cv2.cvtColor(BGR2GRAY)
  → cv2.GaussianBlur(kernel=(3,3), sigma=1)
  → cv2.adaptiveThreshold(ADAPTIVE_THRESH_GAUSSIAN_C, THRESH_BINARY_INV, blockSize=25, C=16)
  → cv2.medianBlur(5)
  → cv2.dilate(kernel=3×3, iterations=1)
```

The adaptive threshold highlights edges/texture (which correlates with a parked car's surface) against a smooth empty asphalt background.

---

### 5.4 YOLOv8 Integration (`CarDetector`)

`CarDetector` is a **thin wrapper** around `ultralytics.YOLO`. It is **not** used for the per-frame occupancy decision — it is an on-demand supplement.

```python
class CarDetector:
    def __init__(self):
        self.model = YOLO(config.MODEL_PATH)       # loads yolov8n.pt
        self.car_classes = config.CAR_CLASSES      # [2, 3, 5, 7]
        self.confidence_threshold = config.CONFIDENCE_THRESHOLD  # 0.5

    def detect_cars(self, image: np.ndarray) -> Results:
        return self.model(image, conf=self.confidence_threshold)[0]
```

Trigger: Press `D` during video detection. Each detected bounding box whose `class_id` is in `car_classes` is drawn in **orange** over the display frame.

---

### 5.5 History / Undo System

`self.history: List[List[Polygon]]` is a simple append-only snapshot stack.

| Action | Behaviour |
|:---|:---|
| Start drawing a new polygon (first click) | Current layout pushed to `history` |
| `Z` key (or `undo_last_selection()`) | If in-progress polygon → removes last point; else pops `history` → restores previous layout |
| `R` key (or `clear_all_markings()`) | Current layout pushed to `history`, then `posList` cleared |
| Right-click on a slot | Current layout pushed to `history`, then that slot removed |

The history is **in-memory only** — it is not persisted to disk.

---

## 6. Entry Points

### 6.1 `run.py` — CLI (Primary)

```bash
python run.py --video carPark.mp4          # Polygon setup then detection
python run.py --image carParkImg.png       # Polygon setup on image + YOLO
python run.py --video carPark.mp4 --reuse-layout  # Skip setup, use saved CarParkPos
python run.py --verbose                    # DEBUG-level logging
python run.py --version                    # "v3.1 - Accurate Polygon UI"
```

**Video flow**:
1. Opens video, reads first frame
2. If `posList` is empty (or `--reuse-layout` not set), opens polygon setup UI on first frame
3. User marks all slots → presses `S` to save + start detection
4. Detection loop runs; supports `Q` (quit), `R` (redraw), `S` (save), `D` (YOLO)

**Image flow**:
1. Opens image, runs polygon setup UI
2. After `S`, runs YOLO on the same image and shows results

### 6.2 `gui.py` — PyQt5 Desktop GUI (Optional / Legacy)

A full-featured PyQt5 application:

| UI Section | Controls |
|:---|:---|
| **File Controls** | Load Video, Load Image (file dialogs) |
| **Detection Controls** | Start/Stop Detection (toggle), Save Layout, Reset Layout |
| **Settings** | Confidence threshold spin box, Space Width/Height spin boxes, Apply |
| **Zoom Controls** | Zoom In/Out/Reset buttons + slider (50%–200%) |
| **Keyboard Shortcuts** | R, Z, D, S, Space, Esc |
| **Video/Image Tab** | Live frame with polygon overlays |
| **Statistics Tab** | Matplotlib 2×2 chart grid: occupancy bar, vehicle types, confidence histogram, occupancy over time |

> ⚠️ **Note**: `gui.py` uses the old rectangle-based detection internally (grid fill on mouse drag). It is **not** compatible with the 4-corner polygon format used by `enhanced_parking_detector.py`. Do not use the GUI's saved layout with `run.py` and vice versa.

### 6.3 `main.py` — Deprecated

Rectangle-based detector using top-left corner positions. Still functional but does not use the polygon coordinate system. **Do not use for new work.** The `CarParkPos` format it writes is incompatible with the polygon system.

---

## 7. Output Formats

### 7.1 CSV Log (`data/parking_status.csv`)

Appended on each `generate_csv_report()` call:

```csv
Total Slots,Occupied Slots,Available Slots,Timestamp
22,16,6,2026-08-30 11:24:06
```

### 7.2 Text Report (`reports/parking_report_<timestamp>.txt`)

```
Parking Lot Analysis Report
Generated on: 2026-08-30 11:24:06

Space Distribution:
  Total Parking Spaces: 22
  Special Parking Spaces: 0
  Regular Parking Spaces: 22

Occupancy Status:
  Total Occupied Spaces: 16
  Total Available Spaces: 6
  Overall Occupancy: 72.7%
```

### 7.3 Image Report (`reports/parking_report_<timestamp>.png`)

Matplotlib figure (15×10 inches, 300 DPI) showing charts of occupancy statistics.

---

## 8. Keyboard Controls (during detection / setup)

### Polygon Setup UI
| Key | Action |
|:---|:---|
| Left click ×4 | Define 4 corners of one parking slot |
| Right click | Delete the slot under the cursor |
| `Z` | Undo last point (if drawing) or last completed slot |
| `R` | Reset all slots (clears layout) |
| `S` | Save layout to `CarParkPos` + start detection |
| `Q` | Quit without starting detection |

### Video Detection Loop
| Key | Action |
|:---|:---|
| `Q` | Stop detection and exit |
| `R` | Pause → redraw polygons on first frame → resume |
| `S` | Save current polygon layout |
| `D` | Run YOLO on current frame (visual only, shown for 500ms) |

---

## 9. Installation & Setup

### Prerequisites
- Python 3.8+ (3.11 confirmed working — venv present uses CPython 3.11)
- A GPU is optional but recommended for real-time YOLO; CPU-only works with `yolov8n.pt`

### Install

```bash
cd polygon-defined-parking-slot-decider

# Create and activate virtualenv
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate    # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Dev dependencies (for running tests)
pip install -r requirements-dev.txt
```

### First Run

```bash
# Delete old rectangle-format CarParkPos if present
del CarParkPos   # Windows

# Start with a test video
python run.py --video carPark.mp4
```

On the first frame:
1. Click 4 corners of each parking slot (cyan dots appear, polygon closes after 4th click)
2. Repeat for every slot
3. Press `S` to save and start detection

---

## 10. Running Tests

```bash
cd polygon-defined-parking-slot-decider
pytest                          # All tests
pytest tests/test_parking_detector.py -v  # Specific file with verbose output
pytest --tb=short               # Short traceback on failure
```

Test coverage:
- `test_parking_detector.py` — `EnhancedParkingDetector`: initialization, add/remove/clear slots, undo, frame processing, empty detection, save/load, dimension config, invalid path, zoom
- `test_car_detector.py` — `CarDetector`: model loading, detect call, class filtering
- `test_config.py` — All config constants have expected types and valid ranges
- `test_integration.py` — End-to-end detector creation + process_frame on synthetic frames

---

## 11. Integration with the Main Smart Parking System

This repository serves as the **proof-of-concept camera occupancy layer** for the main backend (`v01/backend/`). Here is how they fit together:

### Current State (Mock)
The main backend uses `MockAiAdapter` which returns fake slot detections. No live camera feed is wired in.

### Integration Path
The `EnhancedParkingDetector.check_parking_space()` method returns `(available: int, occupied: int)` and updates `self.last_available_slots` / `self.last_occupied_slots`. To integrate:

1. **Run this system as a sidecar process** alongside the backend, pointed at each camera's RTSP stream (replace `cv2.VideoCapture("carPark.mp4")` with `cv2.VideoCapture("rtsp://...")`).
2. **On each frame**, call `check_parking_space()` to get per-slot status.
3. **Push status updates** via HTTP `POST /api/v1/slots/:id/status` (or a Socket.IO emit) to the main backend.
4. **Replace `MockAiAdapter`** in `backend/src/ai-mock/` with a real adapter that calls this system's output.

### Slot ID Mapping
The polygon `CarParkPos` stores slot geometries as positional indices (slot #1, #2, …). A mapping file (not yet implemented) would need to associate each index with the corresponding `slot_id` in the PostgreSQL database.

### Gate ANPR Integration
`CarDetector` uses YOLOv8 for generic vehicle bounding boxes. For **license plate recognition** at gates, a separate ANPR model would be needed — `CarDetector` currently cannot read plates.

---

## 12. Known Limitations & Issues

| Issue | Details |
|:---|:---|
| **Old CarParkPos format** | If the pickle file was saved by `main.py` (rectangle format), the polygon system silently discards it and starts empty. Delete `CarParkPos` before first polygon run. |
| **No RTSP support out of the box** | The code uses `cv2.VideoCapture(video_path)`. Replace `video_path` with an RTSP URL string for live camera feeds. |
| **GUI incompatibility** | `gui.py` uses the old rectangle grid approach and writes incompatible `CarParkPos` entries. Do not mix GUI-saved layouts with `run.py`. |
| **Single camera per run** | Each `EnhancedParkingDetector` instance handles one video source. Multi-camera setups need multiple processes. |
| **No plate reading** | `CarDetector` detects vehicle bounding boxes but cannot read license plates. Gate ANPR needs a separate model. |
| **In-memory history** | Undo history is lost when the process exits. |
| **test_zoom_functionality** | Test references `detector.zoom_level` which does not exist on `EnhancedParkingDetector` (it lives in the GUI). Test will fail. |
| **`test_invalid_image_path`** | Tests expect `FileNotFoundError` but the constructor doesn't immediately load the image — the exception only fires in `process_image()`. Test may not behave as expected. |

---

## 13. Key Algorithms at a Glance

```
┌─────────────────────────────────────────────────────────────────────┐
│  FRAME PROCESSING PIPELINE                                          │
│                                                                     │
│  Raw BGR frame                                                      │
│       │                                                             │
│       ▼  cv2.cvtColor(BGR2GRAY)                                     │
│  Grayscale                                                          │
│       │                                                             │
│       ▼  GaussianBlur(3×3, σ=1)                                     │
│  Blurred                                                            │
│       │                                                             │
│       ▼  adaptiveThreshold(GAUSSIAN_C, BINARY_INV, block=25, C=16)  │
│  Binary edges                                                       │
│       │                                                             │
│       ▼  medianBlur(5)                                              │
│  Noise removed                                                      │
│       │                                                             │
│       ▼  dilate(3×3, iter=1)                                        │
│  Processed frame ──► check_parking_space()                          │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  PER-SLOT OCCUPANCY DECISION                                        │
│                                                                     │
│  For each polygon in posList:                                       │
│    1. mask = fillPoly(zeros, polygon)                               │
│    2. area = countNonZero(mask)                                     │
│    3. inside = bitwise_and(processed_frame, mask)                   │
│    4. foreground = countNonZero(inside)                             │
│    5. ratio = foreground / area                                     │
│    6. threshold = clip(900 / (107×48), 0.05, 0.35) ≈ 0.175        │
│    7. FREE if ratio < threshold, else OCCUPIED                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 14. AI Agent Guidelines (for Future Sessions)

When working on this sub-project:

1. **Never modify coordinates without accounting for `scale_x`/`scale_y`**. All mouse input comes from the display frame; all storage and occupancy logic uses original-frame coordinates.

2. **`CarParkPos` is binary pickle** — it cannot be inspected as JSON. To debug the layout, `pickle.load(open('CarParkPos','rb'))` and print the list.

3. **Occupancy is ratio-based, not absolute pixel count** — the threshold is normalized by polygon area so differently-sized polygons have comparable thresholds.

4. **`CarDetector` is optional** — the system works without YOLO. Only `check_parking_space()` (classical CV) runs on every frame; `detect_cars()` is on-demand.

5. **`gui.py` is a separate mode** with a different selection mechanism (drag-rectangle grid fill). Changes to `EnhancedParkingDetector` must be tested with `run.py`, not the GUI.

6. **Format break**: Any code that writes `CarParkPos` must write a `List[List[Tuple[int,int]]]` with exactly 4 points per polygon. A flat `List[Tuple[int,int]]` will be silently discarded by `load_parking_positions()`.

7. **The threshold formula** is `clip(OCCUPANCY_THRESHOLD / (PARKING_WIDTH * PARKING_HEIGHT), 0.05, 0.35)`. If you change `PARKING_WIDTH`/`PARKING_HEIGHT` in `config.py`, the effective occupancy threshold also changes.
