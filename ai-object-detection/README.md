# AI Object Detection

A browser-based object detection app using ML5.js and the COCO-SSD model. It can analyze a live camera feed or a bundled demo image, draw object labels on the canvas, and answer simple natural-language questions about the detected scene.

## Features

- Live object detection with COCO-SSD in the browser
- Camera fallback with a demo image (`sample.jpg`)
- Confidence threshold and frame-rate controls
- Detection legend with object counts
- Scene chat that summarizes detected objects
- Voice input and spoken answers where the browser supports them
- Light/dark theme toggle and fullscreen mode
- Responsive layout for desktop and mobile

## How to Run

Open `index.html` from a local server so the browser can load the model and request camera access.

```bash
python -m http.server 8000
```

Then visit:

```text
http://localhost:8000/ai-object-detection/
```

If you start the server from inside the `ai-object-detection` folder, visit `http://localhost:8000/` instead.

If camera permission is blocked, use the **Use Demo Image** button.

## Tech Stack

- HTML, CSS, JavaScript
- ML5.js `0.12.2`
- COCO-SSD object detection model
- HTML5 Canvas
- MediaDevices camera API
- Web Speech API for optional voice input/output

## Notes

All object detection runs client-side in the browser. Camera frames are drawn to the local canvas and are not uploaded by this app.
