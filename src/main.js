const videoElement = document.getElementById('input_video');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');

const drawingCanvas = document.getElementById('drawing-canvas');
const drawingCtx = drawingCanvas.getContext('2d', { willReadFrequently: true });

const cursorCanvas = document.getElementById('cursor-overlay');
const cursorCtx = cursorCanvas.getContext('2d');

const gridCanvas = document.getElementById('grid-bg');
const gridCtx = gridCanvas.getContext('2d');

// UI Elements
const ui = {
  fps: document.getElementById('fps-display'),
  confidence: document.getElementById('confidence-display'),
  gesture: document.getElementById('gesture-display'),
  strokeCount: document.getElementById('stroke-count'),
  colorBtns: document.querySelectorAll('.color-btn'),
  colorPicker: document.getElementById('color-picker'),
  toolBtns: document.querySelectorAll('.tool-btn'),
  brushSize: document.getElementById('brush-size'),
  brushSizeLabel: document.getElementById('brush-size-label'),
  brushPreview: document.getElementById('brush-preview'),
  opacity: document.getElementById('opacity'),
  opacityLabel: document.getElementById('opacity-label'),
  undoBtn: document.getElementById('undo-btn'),
  redoBtn: document.getElementById('redo-btn'),
  clearBtn: document.getElementById('clear-btn'),
  exportBtn: document.getElementById('export-btn'),
  trackingToggle: document.getElementById('tracking-toggle'),
  cameraSelect: document.getElementById('camera-select'),
  helpBtn: document.getElementById('help-btn'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  gestureModal: document.getElementById('gesture-modal')
};

// State
let state = {
  isDrawing: false,
  tool: 'pen',
  color: '#ffffff',
  size: 12,
  opacity: 1.0,
  history: [],
  redoHistory: [],
  lastX: null,
  lastY: null,
  points: [],
  gestureHoldTimer: 0,
  isTracking: true,
  lastGesture: 'None'
};

// Setup Canvases
function resizeCanvases() {
  const container = document.querySelector('.main-canvas-area');
  const w = container.clientWidth;
  const h = container.clientHeight;
  
  // Safe resizing saving current drawing pixel state
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = drawingCanvas.width || w;
  tempCanvas.height = drawingCanvas.height || h;
  const tempCtx = tempCanvas.getContext('2d');
  if (drawingCanvas.width > 0) tempCtx.drawImage(drawingCanvas, 0, 0);

  [drawingCanvas, cursorCanvas, gridCanvas].forEach(c => {
    c.width = w;
    c.height = h;
  });

  drawGrid();
  if (tempCanvas.width > 0) drawingCtx.drawImage(tempCanvas, 0, 0);
}

function drawGrid() {
  gridCtx.save();
  gridCtx.clearRect(0, 0, gridCanvas.width, gridCanvas.height);
  gridCtx.fillStyle = '#ffffff';
  gridCtx.globalAlpha = 0.05;
  const dotSpacing = 30;
  for (let x = 0; x < gridCanvas.width; x += dotSpacing) {
    for (let y = 0; y < gridCanvas.height; y += dotSpacing) {
      gridCtx.beginPath();
      gridCtx.arc(x, y, 1.5, 0, Math.PI * 2);
      gridCtx.fill();
    }
  }
  gridCtx.restore();
}

window.addEventListener('resize', resizeCanvases);
resizeCanvases();
saveState(); // initial state

// --- UI EVENT LISTENERS ---
ui.colorBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    ui.colorBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.color = btn.dataset.color;
    ui.colorPicker.value = btn.dataset.color !== 'transparent' ? state.color : '#000000';
    updateBrushPreview();
  });
});

ui.colorPicker.addEventListener('input', (e) => {
  ui.colorBtns.forEach(b => b.classList.remove('active'));
  state.color = e.target.value;
  updateBrushPreview();
});

ui.toolBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    ui.toolBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.tool = btn.dataset.tool;
  });
});

ui.brushSize.addEventListener('input', (e) => {
  state.size = parseInt(e.target.value);
  ui.brushSizeLabel.textContent = state.size + 'px';
  updateBrushPreview();
});

ui.opacity.addEventListener('input', (e) => {
  state.opacity = parseFloat(e.target.value);
  ui.opacityLabel.textContent = Math.round(state.opacity * 100) + '%';
});

ui.trackingToggle.addEventListener('change', (e) => {
  state.isTracking = e.target.checked;
  if (!state.isTracking) {
      drawGrid();
  }
});

ui.undoBtn.addEventListener('click', undo);
ui.redoBtn.addEventListener('click', redo);
ui.clearBtn.addEventListener('click', clearCanvas);
ui.exportBtn.addEventListener('click', exportCanvas);

ui.helpBtn.addEventListener('click', () => {
  ui.gestureModal.classList.remove('hidden');
});

ui.closeModalBtn.addEventListener('click', () => {
  ui.gestureModal.classList.add('hidden');
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'z') undo();
  if (e.ctrlKey && e.key === 'y') redo();
  if (e.key === 'Escape') ui.gestureModal.classList.add('hidden');
});

// Draggable Tracker Meter
const trackerConfig = document.getElementById('floating-meter');
const dragHandle = document.getElementById('meter-drag-handle');
let isDraggingMeter = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

dragHandle.addEventListener('mousedown', (e) => {
  isDraggingMeter = true;
  dragHandle.style.cursor = 'grabbing';
  const rect = trackerConfig.getBoundingClientRect();
  dragOffsetX = e.clientX - rect.left;
  dragOffsetY = e.clientY - rect.top;
});

window.addEventListener('mousemove', (e) => {
  if (!isDraggingMeter) return;
  
  let newX = e.clientX - dragOffsetX;
  let newY = e.clientY - dragOffsetY;
  
  trackerConfig.style.left = newX + 'px';
  trackerConfig.style.top = newY + 'px';
  trackerConfig.style.right = 'auto'; // Remove default right anchoring
});

window.addEventListener('mouseup', () => {
  if(isDraggingMeter) {
      isDraggingMeter = false;
      dragHandle.style.cursor = 'grab';
  }
});

function updateBrushPreview() {
  ui.brushPreview.style.width = Math.min(state.size, 50) + 'px';
  ui.brushPreview.style.height = Math.min(state.size, 50) + 'px';
  ui.brushPreview.style.backgroundColor = state.color;
}

updateBrushPreview();

// --- UNDO / REDO ---
function saveState() {
  if (state.history.length >= 30) state.history.shift();
  state.history.push(drawingCtx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height));
  state.redoHistory = [];
  updateHistoryUI();
}

function undo() {
  if (state.history.length > 1) {
    state.redoHistory.push(state.history.pop());
    drawingCtx.putImageData(state.history[state.history.length - 1], 0, 0);
    updateHistoryUI();
  }
}

function redo() {
  if (state.redoHistory.length > 0) {
    const data = state.redoHistory.pop();
    state.history.push(data);
    drawingCtx.putImageData(data, 0, 0);
    updateHistoryUI();
  }
}

function clearCanvas() {
  drawingCtx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
  saveState();
}

function exportCanvas() {
  const composite = document.createElement('canvas');
  composite.width = drawingCanvas.width;
  composite.height = drawingCanvas.height;
  const ctx = composite.getContext('2d');
  
  // Fill background
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, composite.width, composite.height);
  // Add Grid
  ctx.drawImage(gridCanvas, 0, 0);
  // Add Drawing
  ctx.drawImage(drawingCanvas, 0, 0);
  
  const link = document.createElement('a');
  link.download = 'air-notebook.png';
  link.href = composite.toDataURL('image/png');
  link.click();
}

function updateHistoryUI() {
  ui.strokeCount.textContent = Math.max(0, state.history.length - 1);
}

// --- DRAWING LOGIC ---
function startDrawing(x, y) {
  if (state.tool === 'fill') {
    drawingCtx.fillStyle = state.color;
    drawingCtx.globalAlpha = state.opacity;
    drawingCtx.fillRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    drawingCtx.globalAlpha = 1.0;
    saveState();
    return;
  }
  
  state.isDrawing = true;
  state.lastX = x;
  state.lastY = y;
  
  if (state.tool === 'spray') drawSpray(x, y);
}

function draw(x, y) {
  if (!state.isDrawing) return;
  
  drawingCtx.lineCap = 'round';
  drawingCtx.lineJoin = 'round';
  drawingCtx.globalAlpha = state.opacity;
  drawingCtx.lineWidth = state.size;
  drawingCtx.shadowBlur = 0;
  drawingCtx.globalCompositeOperation = 'source-over';

  if (state.tool === 'eraser') {
    drawingCtx.globalCompositeOperation = 'destination-out';
    drawingCtx.globalAlpha = 1.0;
  } else if (state.tool === 'marker') {
    drawingCtx.globalAlpha = state.opacity * 0.5;
    drawingCtx.strokeStyle = state.color;
  } else if (state.tool === 'neon') {
    drawingCtx.strokeStyle = '#ffffff';
    drawingCtx.shadowBlur = state.size * 1.5;
    drawingCtx.shadowColor = state.color;
    drawingCtx.lineWidth = Math.max(2, state.size * 0.4);
  } else if (state.tool === 'spray') {
    drawSpray(x, y);
    state.lastX = x;
    state.lastY = y;
    return;
  } else {
    // pen
    drawingCtx.strokeStyle = state.color;
  }

  // Exact 1:1 mapping for perfect accuracy
  drawingCtx.beginPath();
  drawingCtx.moveTo(state.lastX, state.lastY);
  drawingCtx.lineTo(x, y);
  drawingCtx.stroke();
  
  state.lastX = x;
  state.lastY = y;
}

function stopDrawing() {
  if (state.isDrawing) {
    state.isDrawing = false;
    saveState();
  }
}

function drawSpray(x, y) {
  drawingCtx.fillStyle = state.color;
  drawingCtx.globalAlpha = state.opacity;
  const radius = state.size * 1.5;
  const density = state.size * 2;
  for (let i = 0; i < density; i++) {
    const rx = x + (Math.random() * radius * 2 - radius);
    const ry = y + (Math.random() * radius * 2 - radius);
    drawingCtx.globalAlpha = state.opacity * Math.random();
    drawingCtx.fillRect(rx, ry, Math.random() * 2, Math.random() * 2);
  }
  drawingCtx.globalAlpha = 1;
}

// Draw cursor overlay
function drawCursor(x, y, isActive) {
  cursorCtx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
  cursorCtx.beginPath();
  
  if (state.tool === 'eraser') {
    cursorCtx.strokeStyle = 'red';
    cursorCtx.fillStyle = 'rgba(255,0,0,0.2)';
    cursorCtx.arc(x, y, state.size / 2 + 5, 0, Math.PI * 2);
  } else {
    cursorCtx.strokeStyle = isActive ? state.color : '#ffffff';
    cursorCtx.fillStyle = isActive ? `${state.color}88` : 'transparent';
    cursorCtx.arc(x, y, state.size / 2, 0, Math.PI * 2);
  }
  
  cursorCtx.lineWidth = 1.5;
  cursorCtx.fill();
  cursorCtx.stroke();
  
  // Crosshair
  cursorCtx.beginPath();
  cursorCtx.moveTo(x - Math.max(state.size/2, 10), y);
  cursorCtx.lineTo(x + Math.max(state.size/2, 10), y);
  cursorCtx.moveTo(x, y - Math.max(state.size/2, 10));
  cursorCtx.lineTo(x, y + Math.max(state.size/2, 10));
  cursorCtx.strokeStyle = 'white';
  cursorCtx.globalAlpha = 0.5;
  cursorCtx.stroke();
  cursorCtx.globalAlpha = 1.0;
}

// Mouse Fallback
drawingCanvas.addEventListener('mousedown', (e) => startDrawing(e.offsetX, e.offsetY));
drawingCanvas.addEventListener('mousemove', (e) => {
  drawCursor(e.offsetX, e.offsetY, state.isDrawing);
  if (state.isDrawing) draw(e.offsetX, e.offsetY, Math.abs(e.movementX) + Math.abs(e.movementY));
});
window.addEventListener('mouseup', stopDrawing);

// Touch Fallback
drawingCanvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const rect = drawingCanvas.getBoundingClientRect();
  startDrawing(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
}, {passive: false});
drawingCanvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  const rect = drawingCanvas.getBoundingClientRect();
  const x = e.touches[0].clientX - rect.left;
  const y = e.touches[0].clientY - rect.top;
  drawCursor(x, y, state.isDrawing);
  
  // Velocity heuristic
  const lastX = state.lastX || x;
  const lastY = state.lastY || y;
  const v = Math.sqrt(Math.pow(x - lastX, 2) + Math.pow(y - lastY, 2));
  
  if (state.isDrawing) draw(x, y, v);
}, {passive: false});
window.addEventListener('touchend', stopDrawing);


// --- MEDIAPIPE CORE ---

// Calculate Euclidean distance between two points
function dist(p1, p2) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

// Determine gesture based on normalized landmarks
function detectGesture(landmarks) {
  // Tips
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const midTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];
  
  // Pips / MCPS for state checking
  const thumbIpip = landmarks[3];
  const thumbCmc = landmarks[2];
  const indexPip = landmarks[6];
  const midPip = landmarks[10];
  const ringPip = landmarks[14];
  const pinkyPip = landmarks[18];
  
  const wrist = landmarks[0];
  
  // Topological check for camera-independent finger extension
  // A finger is straight if its tip is further from the wrist than its middle joint (pip) is.
  // We add a tiny 5% buffer to ensure curled fingers definitely fail.
  const isUp = (tip, pip) => dist(tip, wrist) > dist(pip, wrist) * 1.05;
  
  const indexUp = isUp(indexTip, indexPip);
  const midUp = isUp(midTip, midPip);
  const ringUp = isUp(ringTip, ringPip);
  const pinkyUp = isUp(pinkyTip, pinkyPip);
  
  // Thumb check (is thumb extended outward?)
  const thumbOut = dist(thumbTip, wrist) > dist(landmarks[3], wrist) * 1.05;

  const othersFolded = !midUp && !ringUp && !pinkyUp;
  
  if (indexUp && othersFolded) {
    return { name: 'Index Up', cursorInfo: indexTip };
  }
  
  if (indexUp && midUp && !ringUp && !pinkyUp) {
    return { name: 'Peace', cursorInfo: indexTip };
  }

  if (indexUp && midUp && ringUp && !pinkyUp) {
    return { name: 'Three Fingers', cursorInfo: midTip };
  }
  
  if (!indexUp && othersFolded) {
    // Thumb might be up
    if (thumbOut && dist(thumbTip, indexPip) > 0.1) {
        return { name: 'Thumbs Up', cursorInfo: thumbTip };
    }
    return { name: 'Fist', cursorInfo: landmarks[9] }; // middle finger MCP as center
  }
  
  if (indexUp && midUp && ringUp && pinkyUp) {
    return { name: 'Open Hand', cursorInfo: landmarks[9] };
  }

  return { name: 'None', cursorInfo: landmarks[9] };
}

let lastFrameTime = performance.now();
let framesThisSecond = 0;
let lastFpsUpdate = lastFrameTime;

let lastCursorX = null;
let lastCursorY = null;
let debounceTimer = 0;
let stabilizedGesture = 'None';

function onResults(results) {
  if (!state.isTracking) return;
  
  // FPS calculation
  const now = performance.now();
  framesThisSecond++;
  if (now - lastFpsUpdate >= 1000) {
    ui.fps.textContent = framesThisSecond;
    framesThisSecond = 0;
    lastFpsUpdate = now;
  }

  const cw = gridCanvas.width;
  const ch = gridCanvas.height;
  let drawW = cw, drawH = ch;

  if (videoElement.videoWidth > 0) {
    const aspect = videoElement.videoWidth / videoElement.videoHeight;
    const canvasAspect = cw / ch;
    
    if (canvasAspect > aspect) {
      drawW = cw;
      drawH = cw / aspect;
    } else {
      drawH = ch;
      drawW = ch * aspect;
    }
  }
  
  let validHand = false;

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    validHand = true;
    const landmarks = results.multiHandLandmarks[0];
    
    // Stabilize flickering gestures with confirmation debounce
    const detected = detectGesture(landmarks);
    if (detected.name === stabilizedGesture) {
       debounceTimer = 5; // Top up the hold timer
    } else {
       if (debounceTimer > 0) {
           debounceTimer--;
       } else {
           stabilizedGesture = detected.name; // Switch only after old gesture fully drains
           debounceTimer = 5;
       }
    }
    
    // Always update cursor position even if state is held
    const gesture = { name: stabilizedGesture, cursorInfo: detected.cursorInfo };
    
    if (state.drawEnabled === false) {
        ui.gesture.textContent = gesture.name + ' (PAUSED)';
        ui.gesture.style.color = '#ef4444';
    } else {
        ui.gesture.textContent = gesture.name;
        ui.gesture.style.color = '';
    }
    
    // Calculate cursor based on center-anchor mapping
    const targetX = (cw / 2) + (0.5 - gesture.cursorInfo.x) * drawW;
    const targetY = (ch / 2) + (gesture.cursorInfo.y - 0.5) * drawH;
    
    let x, y;
    // SNAP cursor to prevent drawing streaks when transitioning between different hand landmarks
    if (lastCursorX === null || gesture.name !== state.lastGesture) {
        x = targetX;
        y = targetY;
        state.lastX = x;
        state.lastY = y;
    } else {
        // Small jitter filter (Exponential Moving Average) perfectly stabilizes tracking accuracy
        x = targetX * 0.6 + lastCursorX * 0.4;
        y = targetY * 0.6 + lastCursorY * 0.4;
    }
  
    lastCursorX = x;
    lastCursorY = y;

    // Handle gestures logic
    if (gesture.name !== state.lastGesture) {
        state.gestureHoldTimer = 0;
    } else {
        state.gestureHoldTimer++;
    }
    
    if (gesture.name === 'Index Up') {
        if (state.drawEnabled !== false) {
            // Wait 3 frames before drawing to ensure cursor is physically snapped and settled into the pointed position
            if (state.gestureHoldTimer > 3) {
                if (!state.isDrawing) startDrawing(x, y);
                draw(x, y);
            }
            drawCursor(x, y, true);
        } else {
            stopDrawing();
            drawCursor(x, y, false);
        }
    } 
    else if (gesture.name === 'Fist') {
        if (state.drawEnabled !== false) {
            if (state.gestureHoldTimer > 3) {
                const prevTool = state.tool;
                state.tool = 'eraser';
                if (!state.isDrawing) startDrawing(x, y);
                draw(x, y);
                state.tool = prevTool;
            }
            drawCursor(x, y, true);
        } else {
            stopDrawing();
            drawCursor(x, y, false);
        }
    }
    else if (gesture.name === 'Thumbs Up' && state.gestureHoldTimer === 10) {
        stopDrawing();
        undo();
        drawCursor(x, y, false);
    }
    else if (gesture.name === 'Three Fingers') {
        stopDrawing();
        drawCursor(x, y, false);
        
        // Toggle play/pause drawing mode
        if (state.gestureHoldTimer === 5) {
            state.drawEnabled = state.drawEnabled === false ? true : false;
        }
    }
    else if (gesture.name === 'Open Hand') {
        stopDrawing();
        drawCursor(x, y, false);
        
        if (state.gestureHoldTimer > 60) { // ~ 2 seconds
            clearCanvas();
            state.gestureHoldTimer = 0; // reset
        }
    }
    else {
        // Peace or None
        stopDrawing();
        drawCursor(x, y, false);
    }
    
    state.lastGesture = gesture.name;

  } else {
    ui.confidence.textContent = '0%';
    ui.gesture.textContent = 'None';
    stopDrawing();
    cursorCtx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
    lastCursorX = null;
    lastCursorY = null;
  }
  
  canvasCtx.restore();
}

const hands = new Hands({locateFile: (file) => {
  return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7
});

hands.onResults(onResults);

// Setup Camera
let currentStream = null;
let frameId = null;

async function getCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(device => device.kind === 'videoinput');
    
    ui.cameraSelect.innerHTML = '';
    
    if (videoDevices.length === 0) {
      const option = document.createElement('option');
      option.text = 'No cameras found';
      ui.cameraSelect.appendChild(option);
      return [];
    }

    videoDevices.forEach((device, index) => {
      const option = document.createElement('option');
      option.value = device.deviceId;
      option.text = device.label || `Camera ${index + 1}`;
      ui.cameraSelect.appendChild(option);
    });
    
    let savedDeviceId = localStorage.getItem('airCameraId');
    if (!savedDeviceId || !videoDevices.find(d => d.deviceId === savedDeviceId)) {
        savedDeviceId = videoDevices.length > 0 ? videoDevices[0].deviceId : null;
    }
    
    if (savedDeviceId) {
        ui.cameraSelect.value = savedDeviceId;
    }
    
    return savedDeviceId;
  } catch (err) {
    console.error('Error enumerating devices', err);
    return null;
  }
}

async function startCamera(deviceId) {
  if (deviceId) localStorage.setItem('airCameraId', deviceId);
  
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
  }
  if (frameId) {
    cancelAnimationFrame(frameId);
  }

  try {
    // Upgraded to Ultra-Wide layout so larger hands can fit much more comfortably into view
    const constraints = {
      video: deviceId 
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } 
        : { width: { ideal: 1920 }, height: { ideal: 1080 } }
    };
    currentStream = await navigator.mediaDevices.getUserMedia(constraints);
    videoElement.srcObject = currentStream;
    await videoElement.play();

    let isProcessing = false;
    async function processFrame() {
      if (videoElement.readyState >= 2 && state.isTracking) {
        const cw = gridCanvas.width;
        const ch = gridCanvas.height;
        const aspect = videoElement.videoWidth / videoElement.videoHeight;
        const canvasAspect = cw / ch;
        let drawW, drawH;
        
        if (canvasAspect > aspect) {
          drawW = cw;
          drawH = cw / aspect;
        } else {
          drawH = ch;
          drawW = ch * aspect;
        }

        gridCtx.save();
        gridCtx.clearRect(0, 0, cw, ch);
        
        gridCtx.globalAlpha = 1.0; // Ensure camera stream is fully opaque
        gridCtx.translate(cw / 2, ch / 2);
        gridCtx.scale(-1, 1);
        gridCtx.drawImage(videoElement, -drawW / 2, -drawH / 2, drawW, drawH);
        
        // Add grid dots on top
        gridCtx.fillStyle = '#ffffff';
        gridCtx.globalAlpha = 0.05;
        gridCtx.scale(-1, 1);
        gridCtx.translate(-cw / 2, -ch / 2);
        const dotSpacing = 30;
        for (let dx = 0; dx < cw; dx += dotSpacing) {
          for (let dy = 0; dy < ch; dy += dotSpacing) {
            gridCtx.beginPath();
            gridCtx.arc(dx, dy, 1.5, 0, Math.PI * 2);
            gridCtx.fill();
          }
        }
        gridCtx.restore();
      }

      if (!isProcessing && videoElement.readyState >= 2 && state.isTracking) {
        isProcessing = true;
        if (canvasElement.width !== videoElement.videoWidth && videoElement.videoWidth > 0) {
          canvasElement.width = videoElement.videoWidth;
          canvasElement.height = videoElement.videoHeight;
        }

        try {
          await hands.send({image: videoElement});
        } catch (e) {
          console.error(e);
        }
        isProcessing = false;
      }
      frameId = requestAnimationFrame(processFrame);
    }
    
    processFrame();
  } catch (err) {
    console.error("Error accessing camera:", err);
  }
}

// Request permission first to get device labels, then enumerate and start
navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => {
    // Release the initial stream right away, we just needed permission for labels
    stream.getTracks().forEach(track => track.stop());
    
    getCameras().then(savedId => {
      if (savedId) {
        startCamera(savedId);
      }
    });
  })
  .catch(err => {
    console.error("Initial camera permission denied:", err);
    ui.cameraSelect.innerHTML = '<option value="">Permission Denied</option>';
  });

ui.cameraSelect.addEventListener('change', (e) => {
  startCamera(e.target.value);
});
