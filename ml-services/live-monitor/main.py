from fastapi import FastAPI
import asyncio
import requests
import cv2
import sys
import os
import threading
import time

sys.path.append(os.path.abspath("../../polygon-defined-parking-slot-decider"))
try:
    from enhanced_parking_detector import EnhancedParkingDetector
except ImportError:
    EnhancedParkingDetector = None

app = FastAPI(title="Live Monitor Sidecar")

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:4000/api/v1")
CAMERA_STREAM_URL = os.environ.get("CAMERA_STREAM_URL", "http://localhost:5174/api/simulation/camera/parking-1")
CAMERA_ID = int(os.environ.get("CAMERA_ID", "1"))

class LiveMonitor:
    def __init__(self):
        self.detector = EnhancedParkingDetector() if EnhancedParkingDetector else None
        # In a real app we'd load polygons from the backend for this specific camera.
        # For the demo, we simulate the slot ids.
        self.slot_status_cache = {}
        self.running = False
        self.thread = None

    def start(self):
        if self.running: return
        self.running = True
        self.thread = threading.Thread(target=self._loop, daemon=True)
        self.thread.start()

    def stop(self):
        self.running = False
        if self.thread:
            self.thread.join()

    def _loop(self):
        print(f"Starting live monitor for camera {CAMERA_ID} on {CAMERA_STREAM_URL}")
        
        # Mapping from polygon index to actual slot ID in DB.
        # For demo purposes, we assume slot IDs 1..15 exist.
        slot_id_map = { i: i+1 for i in range(20) } 
        
        while self.running:
            try:
                # In simulation, the URL might serve a static image or MJPEG stream.
                # If it's a static image, we just read it using requests.
                response = requests.get(CAMERA_STREAM_URL, timeout=5)
                if response.status_code == 200:
                    import numpy as np
                    img_array = np.asarray(bytearray(response.content), dtype=np.uint8)
                    frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
                    
                    if frame is not None and self.detector:
                        # Ensure we have polygons. In simulation, we might not have `CarParkPos`.
                        # We inject mock polygons if none exist so the demo works.
                        if not self.detector.posList:
                            for i in range(8):
                                col = i % 4
                                row = i // 4
                                x, y, w, h = 0.08 + col * 0.22, 0.08 + row * 0.28, 0.16, 0.18
                                abs_x, abs_y = int(x * 1280), int(y * 720)
                                abs_w, abs_h = int(w * 1280), int(h * 720)
                                self.detector.posList.append([
                                    (abs_x, abs_y),
                                    (abs_x + abs_w, abs_y),
                                    (abs_x + abs_w, abs_y + abs_h),
                                    (abs_x, abs_y + abs_h)
                                ])

                        processed = self.detector.process_frame(frame)
                        # Instead of just getting counts, we want per-slot status.
                        # The existing code updates the image but doesn't return per-slot list.
                        # We will reimplement the loop here simply for per-slot status.
                        
                        threshold_ratio = 0.175
                        
                        for index, polygon in enumerate(self.detector.posList):
                            mask = np.zeros(processed.shape[:2], dtype=np.uint8)
                            pts = np.asarray(polygon, dtype=np.int32).reshape((-1, 1, 2))
                            cv2.fillPoly(mask, [pts], 255)
                            area = cv2.countNonZero(mask)
                            
                            if area == 0: continue
                            
                            inside = cv2.bitwise_and(processed, processed, mask=mask)
                            foreground = cv2.countNonZero(inside)
                            occupancy_ratio = foreground / float(area)
                            
                            is_free = occupancy_ratio < threshold_ratio
                            status = "AVAILABLE" if is_free else "OCCUPIED"
                            
                            slot_id = slot_id_map.get(index)
                            if slot_id:
                                current_status = self.slot_status_cache.get(slot_id)
                                if current_status != status:
                                    self.slot_status_cache[slot_id] = status
                                    # Push to backend
                                    try:
                                        requests.post(f"{BACKEND_URL}/slots/{slot_id}/status", json={"status": status})
                                        print(f"Updated slot {slot_id} to {status}")
                                    except Exception as e:
                                        print(f"Failed to update slot {slot_id}: {e}")
                                        
            except Exception as e:
                print(f"Monitor loop error: {e}")
                
            time.sleep(1) # process every 1 second

monitor = LiveMonitor()

@app.on_event("startup")
def startup_event():
    monitor.start()

@app.on_event("shutdown")
def shutdown_event():
    monitor.stop()

@app.get("/health")
def health():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8003, reload=False)
