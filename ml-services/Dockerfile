FROM python:3.11-slim
WORKDIR /app

# System deps for OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libgl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Python deps — ultralytics pulls in torch (CPU build ~500 MB)
RUN pip install --no-cache-dir \
    fastapi uvicorn pydantic requests \
    opencv-python-headless numpy pillow python-multipart \
    pyyaml \
    ultralytics

# Copy service code
COPY . .

# Create directory for trained model weights (volume-mountable)
RUN mkdir -p /app/models /app/runs

EXPOSE 8001
EXPOSE 8002
EXPOSE 8003

# Default CMD overridden per-service in docker-compose.yml
CMD ["uvicorn", "slot-extraction.main:app", "--host", "0.0.0.0", "--port", "8001"]
