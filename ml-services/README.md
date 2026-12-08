# ParkIt ML Microservices

This directory contains three Python-based AI microservices that power the ParkIt backend.

## Services

1. **`slot-extraction`** (Port 8001): 
   - YOLOv8-based automated parking space detection for onboarding empty lots.
2. **`live-monitor`** (Port 8003 per camera or generalized to one service handling streams):
   - Real-time occupancy sidecar reusing `polygon-defined-parking-slot-decider`.
3. **`anpr`** (Port 8002):
   - YOLOv8-based License Plate Localization and OCR for Gate Entry/Exit scanning.

## Installation

Ensure you have Python 3.8+ installed.

```bash
cd ml-services
python -m venv venv

# Windows
venv\Scripts\activate
# Linux/Mac
source venv/bin/activate

pip install -r requirements.txt
```

## Running the Services

To run all services, open separate terminals and run:

```bash
# Terminal 1: Slot Extraction
uvicorn slot-extraction.main:app --port 8001 --reload

# Terminal 2: ANPR
uvicorn anpr.main:app --port 8002 --reload

# Terminal 3: Live Monitor Sidecar
uvicorn live-monitor.main:app --port 8003 --reload
```
