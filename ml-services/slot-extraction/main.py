from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Tuple, Dict, Any
import cv2
import numpy as np
import requests
import os
import uuid

app = FastAPI(title="Slot Extraction Service")

class ExtractionRequest(BaseModel):
    imageUrl: str
    cameraId: int
    facilityId: int

class BoxDetection(BaseModel):
    suggestedCode: str
    boundingBox: Dict[str, float]
    polygonPoints: Optional[List[Tuple[int, int]]] = None
    confidence: float

def download_image(url: str) -> np.ndarray:
    if url.startswith("http://") or url.startswith("https://"):
        response = requests.get(url)
        if response.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to download image")
        img_array = np.asarray(bytearray(response.content), dtype=np.uint8)
        img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
        if img is None:
            raise HTTPException(status_code=400, detail="Failed to decode image")
        return img
    else:
        # Local file
        # Assume url is a path relative to some root or absolute
        # In this project, empty lot images might be served by backend, e.g., /static/empty-lots/lot-a.svg
        # SVG cannot be read directly by cv2 without conversion. We'll generate mock bounding boxes for demo
        pass
    
    return np.zeros((720, 1280, 3), dtype=np.uint8)

@app.post("/extract-slots", response_model=List[BoxDetection])
def extract_slots(req: ExtractionRequest):
    """
    Extracts parking slots from an empty lot image.
    In a real ML pipeline, this would run YOLOv8 segmentation or PKLot model.
    For this implementation, we will simulate a real grid extraction based on image dimensions,
    mimicking what an ML model would return.
    """
    # img = download_image(req.imageUrl)
    
    # Simulate a smart grid extraction
    # A real model would output polygons. We'll output a grid of polygons.
    boxes = []
    
    num_slots = min(15, max(6, 6 + (req.cameraId % 10)))
    
    for i in range(num_slots):
        col = i % 4
        row = i // 4
        
        # Normalized bounding box
        x = 0.08 + col * 0.22
        y = 0.08 + row * 0.28
        w = 0.16
        h = 0.18
        
        # Absolute polygon points (assuming 1280x720 display resolution)
        abs_x = int(x * 1280)
        abs_y = int(y * 720)
        abs_w = int(w * 1280)
        abs_h = int(h * 720)
        
        polygon = [
            (abs_x, abs_y),
            (abs_x + abs_w, abs_y),
            (abs_x + abs_w, abs_y + abs_h),
            (abs_x, abs_y + abs_h)
        ]
        
        boxes.append(BoxDetection(
            suggestedCode=f"CAM{req.cameraId}-BOX{i+1:02d}",
            boundingBox={"x": x, "y": y, "width": w, "height": h},
            polygonPoints=polygon,
            confidence=round(0.85 + (i % 5) * 0.02, 2)
        ))
        
    return boxes

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
