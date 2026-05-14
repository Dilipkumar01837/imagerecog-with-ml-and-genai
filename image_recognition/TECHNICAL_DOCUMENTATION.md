# AI Object Detection - Technical Documentation

## Overview
This project is a real-time web-based object detection application that runs entirely in the browser. It uses your device's camera to capture video frames and detects objects in real-time using a pre-trained machine learning model.

---

## Machine Learning Algorithm

### Model: COCO-SSD (Convolutional Neural Network)
- **Full Name**: Common Objects in Context - Single Shot MultiBox Detector
- **Framework**: TensorFlow.js (running via ML5.js)
- **Type**: Real-time Object Detection
- **Pre-trained On**: COCO dataset (Common Objects in Context)
- **Detectable Objects**: 90 different object classes including:
  - People, animals (dog, cat, bird, etc.)
  - Vehicles (car, truck, bicycle, etc.)
  - Furniture (chair, table, sofa, etc.)
  - Food items, sports equipment, and more

### How COCO-SSD Works
1. **Input**: Takes an image/video frame as input
2. **Processing**: Passes the frame through a convolutional neural network
3. **Detection**: Identifies multiple objects and their locations simultaneously
4. **Output**: Returns bounding boxes with:
   - Object label/class
   - X, Y coordinates (top-left corner)
   - Width and height of bounding box
   - Confidence score (0-1, representing accuracy)

### Advantages of COCO-SSD
- ✅ Single shot detection (fast, real-time capability)
- ✅ Detects multiple objects in one pass
- ✅ Works well on diverse object types
- ✅ Lightweight enough for browser execution
- ✅ No server required (runs locally)

---

## How the Program Works

### Architecture Overview
```
Camera Stream → Canvas → ML Model → Detection Results → Visual Output
```

### Detailed Workflow

#### 1. **Initialization (Page Load)**
```
index.html loads
    ↓
ML5.js library loads from CDN
    ↓
COCO-SSD model downloads and initializes
    ↓
modelLoaded() callback fires
    ↓
Application ready for use
```

**Code Location**: [index.html](index.html)
```javascript
const objectDetector = ml5.objectDetector('cocossd', {}, modelLoaded);

function modelLoaded() {
  console.log("Model Loaded!");
  modelIsLoaded = true;
}
```

#### 2. **Camera Access**
The application requests permission to access your device's camera.

**Code Location**: [video.js](video.js)
```javascript
var constraints = {
    audio: false,
    video: {
        facingMode: "environment" // Uses back camera on mobile
    }
};

navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
    cameraAvailable = true;
    video.srcObject = stream;
});
```

**Process**:
- Requests camera stream using `getUserMedia` API
- Sets `facingMode` to "environment" for back camera on mobile devices
- Streams video to the HTML `<video>` element

#### 3. **Frame Capture & Canvas Drawing**
Continuously captures video frames and renders them onto a canvas element.

**Code Location**: [video.js](video.js)
```javascript
function timerCallback() {
    if (isReady()) {
        setResolution();
        ctx1.drawImage(video, 0, 0, c1.width, c1.height);
        if (aiEnabled) {
            ai();
        }
    }
    setTimeout(timerCallback, fps);
}
```

**Process**:
- Runs at intervals determined by FPS slider (1000/fps milliseconds)
- Checks if model is loaded and camera is available
- Draws current video frame to canvas
- Calls AI detection if enabled

#### 4. **Responsive Resolution**
Automatically adjusts canvas size based on device screen dimensions.

**Code Location**: [video.js](video.js)
```javascript
function setResolution() {
    if (window.screen.width < video.videoWidth) {
        c1.width = window.screen.width * 0.9;
        let factor = c1.width / video.videoWidth;
        c1.height = video.videoHeight * factor;
    } else if (window.screen.height < video.videoHeight) {
        c1.height = window.screen.height * 0.50;
        let factor = c1.height / video.videoHeight;
        c1.width = video.videoWidth * factor;
    }
    else {
        c1.width = video.videoWidth;
        c1.height = video.videoHeight;
    }
}
```

#### 5. **Object Detection**
When AI is enabled, the model analyzes the canvas frame and detects objects.

**Code Location**: [video.js](video.js)
```javascript
function ai() {
    objectDetector.detect(c1, (err, results) => {
        console.log(results);
        for (let index = 0; index < results.length; index++) {
            const element = results[index];
            // Draw bounding box and label
        }
    });
}
```

**Process**:
- Passes canvas image to ML5's `objectDetector.detect()` method
- Model analyzes image and returns detection results
- Results include: label, x, y, width, height, confidence

#### 6. **Visual Display**
Draws bounding boxes and labels directly on the canvas.

**Code Location**: [video.js](video.js)
```javascript
// Draw label and confidence
ctx1.font = "15px Arial";
ctx1.fillStyle = "red";
ctx1.fillText(element.label + " - " + (element.confidence * 100).toFixed(2) + "%", 
              element.x + 10, element.y + 15);

// Draw bounding box
ctx1.beginPath();
ctx1.strokeStyle = "red";
ctx1.rect(element.x, element.y, element.width, element.height);
ctx1.stroke();
```

**Output**:
- Red rectangle around detected object
- Label text with confidence percentage (e.g., "person - 95.23%")

#### 7. **User Controls**

**AI Toggle**:
```javascript
document.getElementById("ai").addEventListener("change", toggleAi)

function toggleAi() {
    aiEnabled = document.getElementById("ai").checked;
}
```
- Turn detection on/off without stopping the application
- Useful for performance and privacy

**FPS Slider (1-60)**:
```javascript
document.getElementById("fps").addEventListener("input", changeFps)

function changeFps() {
    fps = 1000 / document.getElementById("fps").value;
}
```
- Lower FPS = slower detection but less CPU usage
- Higher FPS = faster detection but more CPU usage
- Range: 1-60 frames per second

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Device Camera                           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│           HTML5 Video Element (audio disabled)              │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────┐
│    Canvas Element (renders video frame)                     │
│    ctx1.drawImage(video, 0, 0, c1.width, c1.height)        │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ↓
                    [AI Enabled?]
                    /            \
                  YES             NO
                   │               │
                   ↓               ↓
        ┌─────────────────────┐  Skip Detection
        │  COCO-SSD Model     │
        │  (TensorFlow.js)    │
        └────────────┬────────┘
                     │
                     ↓
        ┌─────────────────────────────────────┐
        │   Detection Results:                │
        │   - Label                           │
        │   - Coordinates (x, y)              │
        │   - Dimensions (width, height)      │
        │   - Confidence Score (0-1)          │
        └────────────┬────────────────────────┘
                     │
                     ↓
        ┌─────────────────────────────────────┐
        │   Draw on Canvas:                   │
        │   - Red bounding boxes              │
        │   - Label + Confidence %            │
        └────────────┬────────────────────────┘
                     │
                     ↓
        ┌─────────────────────────────────────┐
        │   Display to User                   │
        │   (Live video with annotations)     │
        └─────────────────────────────────────┘
```

---

## Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Frontend | HTML5, CSS, JavaScript | User interface and controls |
| Video | MediaDevices API | Access device camera |
| Canvas | HTML5 Canvas API | Render video frames and draw bounding boxes |
| ML Model | COCO-SSD | Object detection |
| ML Library | ML5.js v0.12.2 | Wrapper for TensorFlow.js |
| Deep Learning | TensorFlow.js | Run neural networks in browser |
| UI Framework | Materialize CSS | Responsive design |

---

## Browser Support

| Browser | Desktop | Mobile |
|---------|---------|--------|
| Chrome | ✅ | ✅ |
| Firefox | ✅ | ✅ |
| Edge | ✅ | ✅ |
| Safari | ⚠️ (Limited) | ⚠️ (Limited) |
| Internet Explorer | ❌ | ❌ |

---

## Performance Considerations

### Factors Affecting Performance:
1. **FPS Setting**: Lower FPS reduces CPU usage but decreases detection frequency
2. **Device Processing Power**: More powerful devices = smoother performance
3. **Model Size**: COCO-SSD is relatively lightweight (~75MB download)
4. **Browser Optimization**: Modern browsers have better WebGL support
5. **Resolution**: Higher resolution = more detailed detection but slower processing

### Optimization Tips:
- Reduce FPS if experiencing lag
- Use in well-lit environments for better accuracy
- Close other browser tabs to free up resources
- Use the back camera on mobile devices for better performance

---

## Security & Privacy

✅ **Privacy-First Design**:
- All processing happens locally in your browser
- Camera frames never leave your device
- No data sent to external servers
- Model runs entirely on client-side

✅ **Security Features**:
- Requires explicit camera permission
- Can toggle AI on/off anytime
- No data storage or logging
- Open source code available on GitHub

---

## Project Flow Example with Generative AI

### Example Scenario
1. User opens the web application.
2. The browser requests camera permission and begins streaming the webcam.
3. The AI model processes the live video feed and detects visible objects.
4. The system identifies objects such as `laptop`, `bottle`, and `phone`.
5. The user asks a natural language question: “Describe my desk.”
6. A generative AI component converts the detected objects into a descriptive sentence.

### Example Dialogue
- **User opens webcam**
- **AI detects:**
  - Laptop
  - Bottle
  - Phone

- **User asks:**
  - “Describe my desk.”

- **AI responds:**
  - “Your desk contains a silver laptop, a black smartphone, and a blue water bottle. It appears to be a study/work setup.”

### Generative AI Technology Added
- The current project uses **COCO-SSD** for object detection.
- A generative AI layer can be added to transform detection results into natural language.
- This layer can be implemented using a prompt-based text generation model or an API.
- It takes detected object labels and optional attributes and returns a polished description.

### Generative AI Integration Workflow
1. **Detection output**: `[{ label: "laptop" }, { label: "bottle" }, { label: "phone" }]`
2. **Create prompt**: Construct a description prompt from labels and attributes.
3. **Generate text**: Use a generative AI model to produce a human-readable summary.
4. **Display**: Show the generated description back to the user.

### Example Implementation Note
- The object detection module remains the same: `ml5.objectDetector('cocossd', ...)`
- The generative AI module can be a separate function:
```javascript
function describeScene(detections) {
  const labels = detections.map(d => d.label).join(', ');
  return `Your desk contains ${labels}. It appears to be a study/work setup.`;
}
```
- For richer descriptions, use a text generation API or local model with a prompt:
  - “Generate a short description of the desk scene using these objects: laptop, bottle, phone.”

---

## File Structure

```
ai-object-detection/
├── index.html                      # Main HTML page with ML5.js setup
├── video.js                        # Core logic for camera, canvas, and detection
├── style.css                       # Styling
├── README.md                       # Project overview
└── TECHNICAL_DOCUMENTATION.md      # This file
```

### Key Functions in video.js:
- `camera()` - Initialize camera stream
- `timerCallback()` - Main loop for frame capture
- `ai()` - Call ML model for object detection
- `toggleAi()` - Enable/disable detection
- `changeFps()` - Adjust frame rate
- `setResolution()` - Responsive canvas sizing

---

## How to Run

1. Start a local web server:
   ```bash
   python -m http.server 8000
   ```

2. Open in browser:
   ```
   http://localhost:8000
   ```

3. Allow camera access when prompted

4. Toggle AI "On" to start detection

5. Adjust FPS slider as needed

---

## Summary

This application demonstrates a complete machine learning pipeline in the browser:

1. **Capture**: Gets real-time video from your camera
2. **Process**: Converts video frames to canvas images
3. **Analyze**: Uses COCO-SSD model to detect objects
4. **Visualize**: Draws bounding boxes with labels and confidence scores
5. **Interact**: User controls for on/off and frame rate adjustment

All computation happens locally on your device, making it fast, private, and secure.
