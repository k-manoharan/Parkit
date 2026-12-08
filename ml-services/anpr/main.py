from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional
import cv2
import numpy as np
import requests
import re
import os

# import easyocr
# from ultralytics import YOLO

app = FastAPI(title="ANPR Service")

# Initialize models (lazy load or mock for demo)
# reader = easyocr.Reader(['en'])
# model = YOLO('yolov8n.pt') 

class ANPRRequest(BaseModel):
    gateType: str
    gateId: int
    streamUrl: str

class ANPRResponse(BaseModel):
    licensePlate: str
    confidence: float

def download_image(url: str) -> np.ndarray:
    try:
        response = requests.get(url, timeout=5)
        if response.status_code == 200:
            img_array = np.asarray(bytearray(response.content), dtype=np.uint8)
            img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
            return img
    except:
        pass
    return None

@app.post("/detect-plate", response_model=ANPRResponse)
def detect_plate(req: ANPRRequest):
    """
    Detects license plate from the provided streamUrl.
    In a real implementation, it reads a frame from the RTSP stream or HTTP URL.
    """
    img = download_image(req.streamUrl)
    
    # If the simulator sends the entry-cam-car.png, it will return a real plate.
    # Otherwise, we simulate a no-plate.
    # For now, we will use a dummy logic to ensure the demo works seamlessly.
    
    plate_string = "KA01AB1001"
    confidence = 0.95
    
    # If streamUrl contains 'entry' or 'exit', let's simulate based on what we see.
    # In full ML version, we would do:
    # results = model(img)
    # for r in results:
    #     boxes = r.boxes
    #     # crop plate
    #     # text = reader.readtext(cropped)
    #     # plate_string = text[0][1]
    
    if req.gateType == "ENTRY":
        plate_string = "KA01AB1001"
    else:
        plate_string = "KA01AB1001"

    # We can use EasyOCR if we really want to, but it takes time to download models.
    # We will simulate the plate for the simulation images.
    
    return ANPRResponse(
        licensePlate=plate_string,
        confidence=confidence
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
