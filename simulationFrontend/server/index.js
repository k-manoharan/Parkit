const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const mockfilesDir = path.resolve(__dirname, '../../../mockfiles');

const SHOTS = {
  'Normal': {
    entry: 'entry-cam.png',
    exit: 'exit-cam.png',
    parking1: 'cam-1-setup.mp4',
    parking2: 'cam-2-setup.mp4'
  },
  'Parking Entry': {
    entry: 'entry-cam-car.png',
    exit: 'exit-cam.png',
    parking1: 'cam-1-setup.mp4',
    parking2: 'cam-2-setup.mp4'
  },
  'Parking Exit': {
    entry: 'entry-cam.png',
    exit: 'exit-cam-car.png',
    parking1: 'cam-1-setup.mp4',
    parking2: 'cam-2-setup.mp4'
  },
  'Correctly Parked': {
    entry: 'entry-cam.png',
    exit: 'exit-cam.png',
    parking1: 'correct-parking-img.png',
    parking2: 'cam-2-setup.mp4'
  },
  'Wrongly Parked': {
    entry: 'entry-cam.png',
    exit: 'exit-cam.png',
    parking1: 'cam-1-setup.mp4',
    parking2: 'wrong-parking-img.png'
  }
};

const SCENARIOS = {
  'Idle': [
    { shot: 'Normal', gate: false }
  ],
  'Correct Parking Entry': [
    { shot: 'Parking Entry', gate: true },
    { shot: 'Correctly Parked', gate: false }
  ],
  'Wrong Parking Entry': [
    { shot: 'Parking Entry', gate: true },
    { shot: 'Wrongly Parked', gate: false }
  ],
  'Correct Parking Exit': [
    { shot: 'Correctly Parked', gate: false },
    { shot: 'Normal', gate: false },
    { shot: 'Parking Exit', gate: true },
    { shot: 'Normal', gate: false }
  ],
  'Wrong Parking Exit': [
    { shot: 'Wrongly Parked', gate: false },
    { shot: 'Normal', gate: false },
    { shot: 'Parking Exit', gate: true },
    { shot: 'Normal', gate: false }
  ]
};

let state = {
  scenario: 'Idle',
  stepIndex: 0,
  activeShot: 'Normal',
  waitingForGate: false
};

function emitState() {
  io.emit('state', state);
}

app.get('/api/simulation/state', (req, res) => {
  res.json(state);
});

app.post('/api/simulation/scenario/:name/start', (req, res) => {
  const name = req.params.name;
  if (!SCENARIOS[name]) {
    return res.status(404).json({ error: 'Scenario not found' });
  }
  
  state.scenario = name;
  state.stepIndex = 0;
  
  const step = SCENARIOS[name][0];
  state.activeShot = step.shot;
  state.waitingForGate = step.gate;
  
  emitState();
  res.json(state);
});

app.post('/api/simulation/advance', (req, res) => {
  const steps = SCENARIOS[state.scenario];
  if (!steps) return res.status(400).json({ error: 'No active scenario' });
  
  if (state.stepIndex < steps.length - 1) {
    state.stepIndex++;
    const step = steps[state.stepIndex];
    state.activeShot = step.shot;
    state.waitingForGate = step.gate;
  } else {
    // End of scenario, maybe loop or just clear gate wait
    state.waitingForGate = false;
  }
  
  emitState();
  res.json(state);
});

app.post('/api/simulation/reset', (req, res) => {
  state.scenario = 'Idle';
  state.stepIndex = 0;
  state.activeShot = 'Normal';
  state.waitingForGate = false;
  
  emitState();
  res.json(state);
});

// Helper to serve media
function serveMedia(res, filename) {
  const filepath = path.join(mockfilesDir, filename);
  if (!fs.existsSync(filepath)) {
    return res.status(404).send('Not found');
  }
  
  const stat = fs.statSync(filepath);
  const fileSize = stat.size;
  const ext = path.extname(filename).toLowerCase();
  let contentType = 'image/png';
  if (ext === '.mp4') contentType = 'video/mp4';
  
  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType
  });
  
  fs.createReadStream(filepath).pipe(res);
}

app.get('/api/simulation/camera/entry', (req, res) => {
  const filename = SHOTS[state.activeShot].entry;
  serveMedia(res, filename);
});

app.get('/api/simulation/camera/exit', (req, res) => {
  const filename = SHOTS[state.activeShot].exit;
  serveMedia(res, filename);
});

app.get('/api/simulation/camera/parking-1', (req, res) => {
  const filename = SHOTS[state.activeShot].parking1;
  serveMedia(res, filename);
});

app.get('/api/simulation/camera/parking-2', (req, res) => {
  const filename = SHOTS[state.activeShot].parking2;
  serveMedia(res, filename);
});

io.on('connection', (socket) => {
  socket.emit('state', state);
});

server.listen(5174, () => {
  console.log('Simulation Server running on http://localhost:5174');
});
