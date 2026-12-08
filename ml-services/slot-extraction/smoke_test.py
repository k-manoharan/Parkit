import requests, json

for cid, cam in [(1, 'parking-1'), (2, 'parking-2')]:
    r = requests.post('http://localhost:8001/extract-slots', json={
        'imageUrl': f'http://sim_server:5174/api/simulation/camera/{cam}/snapshot',
        'cameraId': cid, 'facilityId': 1
    })
    data = r.json()
    print(f'Camera {cid}: {len(data)} slots, HTTP {r.status_code}')
    for b in data:
        bb = b['boundingBox']
        code = b['suggestedCode']
        print(f'  {code}: x={bb["x"]:.2f} y={bb["y"]:.2f} w={bb["width"]:.2f} h={bb["height"]:.2f} conf={b["confidence"]}')
    print()
