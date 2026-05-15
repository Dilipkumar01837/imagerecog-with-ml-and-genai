document.getElementById("ai").addEventListener("change", toggleAi);
document.getElementById("fps").addEventListener("input", changeFps);

const video = document.getElementById("video");
const c1 = document.getElementById('c1');
const ctx1 = c1.getContext('2d');
const sampleImage = document.getElementById('sampleImage');
var cameraAvailable = false;
var sampleMode = false;
var sampleReady = false;
var aiEnabled = false;
var fps = 1000 / 50;
var detectionThreshold = 0.60;
var latestDetections = [];
var themeDark = false;
var detectionInProgress = false;
var latestRawDetectionCount = 0;
var lastAnswer = '';
var detectionPulseTimer = null;

/* Setting up the constraint */
var facingMode = "environment"; // Can be 'user' or 'environment' to access back or front camera (NEAT!)
var constraints = {
    audio: false,
    video: {
        facingMode: facingMode
    }
};

/* Stream it to video element */
camera();
function camera() {
    if (!cameraAvailable) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            const loadingText = document.getElementById("loadingText");
            const camStatus = document.getElementById('cameraStatus');
            if (loadingText) loadingText.innerText = "Camera API unavailable. Use the demo image or open this app on localhost/HTTPS.";
            if (camStatus) camStatus.innerText = 'Camera unavailable';
            return;
        }
        navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
            cameraAvailable = true;
            video.srcObject = stream;
            const camStatus = document.getElementById('cameraStatus');
            if (camStatus) camStatus.innerText = 'Camera ready';
        }).catch(function (err) {
            cameraAvailable = false;
            const camStatus = document.getElementById('cameraStatus');
            if (err.name === "NotAllowedError") {
                document.getElementById("loadingText").innerText = "Camera permission denied. Use the demo image or enable camera access.";
                if (camStatus) camStatus.innerText = 'Permission denied';
            } else {
                if (modelIsLoaded) {
                    document.getElementById("loadingText").innerText = "Waiting for camera permission";
                }
                if (camStatus) camStatus.innerText = 'Camera unavailable';
                setTimeout(camera, 1000);
            }
        });
    }
}

// Update detection legend UI
function updateLegend(detections, rawCount) {
    const container = document.getElementById('legendContent');
    if (!container) return;
    const objectCount = document.getElementById('objectCount');
    if (objectCount) objectCount.innerText = detections ? detections.length : 0;
    if (!detections || !detections.length) {
        container.innerText = rawCount > 0 ? 'No confident detections above threshold' : 'No detections yet';
        return;
    }
    const counts = {};
    detections.forEach(d => { const k = (d.label||'unknown'); counts[k] = (counts[k]||0)+1; });
    const items = Object.keys(counts).sort((a,b)=>counts[b]-counts[a]).slice(0,12);
    container.innerHTML = '';
    items.forEach(k => {
        const el = document.createElement('span');
        el.className = 'legend-item';
        el.innerHTML = `<span class="legend-count">${counts[k]}</span><span class="legend-label">${escapeHtml(k)}</span>`;
        container.appendChild(el);
    });
}

function setStatusText(elementId, text) {
    const element = document.getElementById(elementId);
    if (element) element.innerText = text;
}

function toggleFullscreen() {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
        elem.requestFullscreen && elem.requestFullscreen();
    } else {
        document.exitFullscreen && document.exitFullscreen();
    }
}

function toggleTheme() {
    themeDark = !themeDark;
    if (themeDark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    const themeIcon = document.querySelector('#themeBtn .material-icons');
    if (themeIcon) themeIcon.innerText = themeDark ? 'light_mode' : 'dark_mode';
}

window.onload = function () {
    timerCallback();
    const askBtn = document.getElementById('askBtn');
    const promptInput = document.getElementById('prompt');
    const voiceBtn = document.getElementById('voiceBtn');
    const speakBtn = document.getElementById('speakBtn');

    if (askBtn) askBtn.addEventListener('click', askQuestion);
    if (promptInput) {
        promptInput.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                askQuestion();
            }
        });
    }
    if (voiceBtn) voiceBtn.addEventListener('click', toggleVoiceInput);
    if (speakBtn) speakBtn.addEventListener('click', toggleSpeechOutput);
    const thresholdInput = document.getElementById('threshold');
    if (thresholdInput) thresholdInput.addEventListener('input', changeThreshold);
    const sampleBtn = document.getElementById('sampleBtn');
    if (sampleBtn) sampleBtn.addEventListener('click', activateSampleMode);
    if (sampleImage) {
        sampleImage.addEventListener('load', function () {
            sampleReady = true;
            if (sampleMode) {
                setStatusText('cameraStatus', 'Using demo image');
            }
        });
    }
    changeFps();
    changeThreshold();
    initializeChatControls();
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const speechSupported = 'speechSynthesis' in window;
const recognitionSupported = !!SpeechRecognition;
let recognition = null;
let isRecording = false;
let speechEnabled = false;

function initializeChatControls() {
    const voiceBtn = document.getElementById('voiceBtn');
    const speakBtn = document.getElementById('speakBtn');

    if (voiceBtn && !recognitionSupported) {
        voiceBtn.disabled = true;
        voiceBtn.title = 'Voice input is not supported in this browser';
        voiceBtn.innerHTML = '<i class="material-icons">mic_off</i><span>Unavailable</span>';
    }

    if (speakBtn && !speechSupported) {
        speakBtn.disabled = true;
        speakBtn.title = 'Speech output is not supported in this browser';
        speakBtn.innerHTML = '<i class="material-icons">volume_off</i><span>Unavailable</span>';
    }
}

function askQuestion() {
    const promptInput = document.getElementById('prompt');
    const aiAnswer = document.getElementById('aiAnswer');
    const chatHistory = document.getElementById('chatHistory');
    const question = promptInput ? promptInput.value.trim() : '';

    if (!question) {
        if (aiAnswer) aiAnswer.innerText = 'Please type a question first.';
        return;
    }

    if (chatHistory) appendChatMessage('user', question);

    const response = generateResponse(question, latestDetections);
    lastAnswer = response;

    if (aiAnswer) aiAnswer.innerText = response;
    if (chatHistory) appendChatMessage('ai', response);
    if (promptInput) promptInput.value = '';
    speakText(response);
}

function toggleVoiceInput() {
    if (!recognitionSupported) {
        alert('Voice input is not supported in this browser.');
        return;
    }

    if (!recognition) {
        recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.addEventListener('result', function (event) {
            const transcript = event.results[0][0].transcript;
            const promptInput = document.getElementById('prompt');
            if (promptInput) promptInput.value = transcript;
            askQuestion();
        });

        recognition.addEventListener('end', function () {
            isRecording = false;
            updateVoiceButton();
        });

        recognition.addEventListener('error', function (event) {
            isRecording = false;
            updateVoiceButton();
            const aiAnswer = document.getElementById('aiAnswer');
            if (aiAnswer) aiAnswer.innerText = getVoiceErrorMessage(event.error);
        });
    }

    if (isRecording) {
        recognition.stop();
        isRecording = false;
    } else {
        try {
            recognition.start();
            isRecording = true;
            const aiAnswer = document.getElementById('aiAnswer');
            if (aiAnswer) aiAnswer.innerText = 'Listening... speak your question now.';
        } catch (error) {
            isRecording = false;
            const aiAnswer = document.getElementById('aiAnswer');
            if (aiAnswer) aiAnswer.innerText = 'The microphone is already starting. Please try again in a moment.';
        }
    }
    updateVoiceButton();
}

function updateVoiceButton() {
    const voiceBtn = document.getElementById('voiceBtn');
    if (!voiceBtn) return;
    voiceBtn.classList.toggle('is-active', isRecording);
    voiceBtn.innerHTML = isRecording
        ? '<i class="material-icons">mic</i><span>Listening</span>'
        : '<i class="material-icons">mic</i><span>Voice</span>';
}

function toggleSpeechOutput() {
    if (!speechSupported) {
        alert('Speech synthesis is not supported in this browser.');
        return;
    }
    speechEnabled = !speechEnabled;
    const speakBtn = document.getElementById('speakBtn');
    if (speakBtn) {
        speakBtn.classList.toggle('is-active', speechEnabled);
        speakBtn.innerHTML = speechEnabled
            ? '<i class="material-icons">volume_up</i><span>On</span>'
            : '<i class="material-icons">volume_up</i><span>Speak</span>';
    }
    if (!speechEnabled) {
        window.speechSynthesis.cancel();
        return;
    }
    if (lastAnswer) speakText(lastAnswer);
}

function appendChatMessage(role, text) {
    const chatHistory = document.getElementById('chatHistory');
    if (!chatHistory) return;

    const message = document.createElement('div');
    message.className = `chat-message ${role}`;

    const label = document.createElement('span');
    label.className = 'label';
    label.innerText = role === 'user' ? 'You' : 'AI';

    const content = document.createElement('div');
    content.innerText = text;

    message.appendChild(label);
    message.appendChild(content);
    chatHistory.appendChild(message);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

function speakText(text) {
    if (!speechEnabled || !speechSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
}

function getVoiceErrorMessage(errorType) {
    const messages = {
        'not-allowed': 'Microphone permission was blocked. Allow microphone access in the browser and try again.',
        'no-speech': 'I did not hear anything. Press Voice and speak clearly after the listening state appears.',
        'audio-capture': 'No microphone was found. Check that your microphone is connected and enabled.',
        'network': 'Voice recognition needs browser speech services. Check your connection and try again.'
    };
    return messages[errorType] || 'Voice input stopped. Please try again.';
}

function generateResponse(question, detections) {
    const objects = summarizeDetections(detections);
    const itemCount = objects.length;

    // Handle different question types intelligently
    const questionType = analyzeQuestionType(question);

    if (questionType === 'time') {
        return `The current time is ${new Date().toLocaleTimeString()}. I can also describe what I see in your camera feed if you'd like.`;
    }

    if (questionType === 'weather') {
        return `I'm sorry, I don't have access to weather data. However, I can analyze your current environment through the camera. Would you like me to describe what I see?`;
    }

    if (questionType === 'general') {
        return `I'm an AI assistant focused on real-time object detection. I can describe objects I see in your camera feed, answer questions about your workspace, or help with visual analysis. What would you like to know?`;
    }

    if (questionType === 'greeting') {
        return `Hello! I'm ready to analyze your environment. I can see ${itemCount > 0 ? itemCount + ' object' + (itemCount > 1 ? 's' : '') : 'nothing yet'}. Ask me anything about what I detect!`;
    }

    if (questionType === 'help') {
        return `I can help you with: describing your workspace, identifying objects, analyzing your setup, or answering questions about what I see. Try asking "Describe my desk" or "What objects do you see?"`;
    }

    if (questionType === 'count') {
        if (!itemCount) {
            return getNoDetectionResponse();
        }
        const detectionCount = detections.length;
        return `I currently see ${detectionCount} confident detection${detectionCount > 1 ? 's' : ''} across ${itemCount} object type${itemCount > 1 ? 's' : ''}: ${formatList(objects.map(item => item.phrase))}.`;
    }

    // Default: scene description
    if (!itemCount) {
        return getNoDetectionResponse();
    }

    let response = `Based on my real-time analysis of your camera feed, I can identify ${itemCount} distinct item${itemCount > 1 ? 's' : ''}: ${formatList(objects.map(item => item.phrase))}.`;

    const sceneMood = inferSceneMood(objects);
    const sceneDetail = inferSceneContext(objects);
    response += ` This appears to be ${sceneMood}${sceneDetail ? ', ' + sceneDetail : ''}.`;

    if (/describe|what do you see|tell me/i.test(question)) {
        response += ` I've analyzed the live video feed and provided the most relevant details I can detect.`;
    }

    if (/desk|workspace|study|office/i.test(question)) {
        response += ` This setup looks well-organized and functional for productivity.`;
    }

    if (/how many|count/i.test(question)) {
        response += ` For reference, I counted ${itemCount} recognizable object${itemCount > 1 ? 's' : ''} in total.`;
    }

    return response;
}

function analyzeQuestionType(question) {
    const lowerQuestion = question.toLowerCase();

    if (/time|what time/i.test(lowerQuestion)) return 'time';
    if (/weather|temperature|forecast/i.test(lowerQuestion)) return 'weather';
    if (/hello|hi|hey|greetings/i.test(lowerQuestion)) return 'greeting';
    if (/help|what can you do|how do you work/i.test(lowerQuestion)) return 'help';
    if (/who are you|what are you/i.test(lowerQuestion)) return 'general';
    if (/how many|count|result|detect|object/i.test(lowerQuestion)) return 'count';

    return 'scene'; // Default to scene description
}

function getNoDetectionResponse() {
    if (!aiEnabled) {
        return 'AI detection is currently off. Turn on the Vision Settings switch, or use the demo image, then ask me again.';
    }
    if (latestRawDetectionCount > 0) {
        return 'The model found possible objects, but none met the current confidence threshold. Try lowering the Confidence slider.';
    }
    return 'I do not have confident detections yet. Point the camera at an object, wait a moment, or use the demo image.';
}

function summarizeDetections(detections) {
    const unique = {};
    detections.forEach(d => {
        const key = d.label.toLowerCase();
        if (!unique[key]) {
            unique[key] = { count: 0, label: key, boxes: [] };
        }
        unique[key].count++;
        if (d.x !== undefined && d.y !== undefined) {
            unique[key].boxes.push({ x: d.x, y: d.y });
        }
    });

    return Object.values(unique).map(item => {
        const location = inferLocation(item.boxes);
        const phrase = buildObjectPhrase(item.label, item.count, location);
        return { ...item, phrase, location };
    });
}

function inferLocation(boxes) {
    if (!boxes.length) return '';
    const center = boxes[0];
    if (center.x < c1.width * 0.33) return 'toward the left';
    if (center.x > c1.width * 0.66) return 'toward the right';
    return 'near the center';
}

function buildObjectPhrase(label, count, location) {
    const mapping = {
        'laptop': 'a sleek laptop computer',
        'keyboard': 'a mechanical keyboard',
        'mouse': 'a wireless computer mouse',
        'cell phone': 'a mobile smartphone',
        'mobile phone': 'a mobile smartphone',
        'phone': 'a mobile smartphone',
        'bottle': 'a reusable drinking bottle',
        'cup': 'a ceramic coffee mug',
        'book': 'a reference book or notebook',
        'chair': 'an office chair',
        'monitor': 'a computer display monitor',
        'remote': 'a television remote control',
        'backpack': 'a travel backpack',
        'person': 'a person',
        'handbag': 'a handbag or purse',
        'dog': 'a dog',
        'cat': 'a cat',
        'tv': 'a television set',
        'sofa': 'a sofa or couch',
        'table': 'a table',
        'car': 'a vehicle',
        'bicycle': 'a bicycle',
        'truck': 'a truck'
    };

    const labelPhrase = mapping[label] || `a ${label}`;
    const locationText = location ? ` positioned ${location}` : '';

    if (count > 1) {
        const pluralPhrase = pluralizeLabel(label);
        return `${count} ${pluralPhrase}${locationText}`;
    }

    return `${labelPhrase}${locationText}`;
}

function pluralizeLabel(label) {
    const special = {
        'mouse': 'wireless mice',
        'person': 'people',
        'cell phone': 'cell phones',
        'mobile phone': 'mobile phones',
        'phone': 'phones',
        'book': 'books',
        'bottle': 'bottles',
        'cup': 'cups'
    };
    return special[label] || `${label}s`;
}

function inferSceneMood(objects) {
    const labels = objects.map(item => item.label);
    const hasTech = labels.some(l => ['laptop', 'phone', 'monitor', 'keyboard', 'mouse'].includes(l));
    const hasComfort = labels.some(l => ['cup', 'bottle', 'chair', 'sofa'].includes(l));
    const hasLearning = labels.some(l => ['book'].includes(l));
    const hasPets = labels.some(l => ['dog', 'cat'].includes(l));

    if (hasTech && hasComfort && labels.length >= 3) {
        return 'a well-equipped modern workspace';
    }
    if (hasTech && labels.includes('laptop') && labels.includes('phone')) {
        return 'a productive digital workstation';
    }
    if (hasLearning && hasComfort) {
        return 'a comfortable study environment';
    }
    if (hasPets && hasComfort) {
        return 'a cozy living space';
    }
    if (hasTech) {
        return 'a technology-focused area';
    }
    return 'a functional everyday space';
}

function inferSceneContext(objects) {
    const labels = objects.map(item => item.label);
    const locations = objects.map(item => item.location);

    if (labels.includes('laptop') && labels.includes('bottle') && labels.includes('phone')) {
        return 'optimized for extended work sessions with essential tools readily accessible';
    }
    if (labels.includes('monitor') && labels.includes('keyboard')) {
        return 'configured as a traditional desktop computing setup';
    }
    if (labels.includes('book') && labels.includes('cup')) {
        return 'ideal for focused reading or research activities';
    }
    if (locations.some(loc => loc.includes('left')) && locations.some(loc => loc.includes('right'))) {
        return 'with items thoughtfully arranged across the visible area';
    }
    return 'designed for practical daily use';
}

function formatList(items) {
    if (!items.length) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, items.length - 1).join(', ')}, and ${items[items.length - 1]}`;
}

function timerCallback() {
    if (isReady()) {
        if (!setResolution()) {
            setTimeout(timerCallback, fps);
            return;
        }
        if (sampleMode && sampleReady) {
            ctx1.drawImage(sampleImage, 0, 0, c1.width, c1.height);
        } else {
            ctx1.drawImage(video, 0, 0, c1.width, c1.height);
        }
        drawDetections(latestDetections);
        if (aiEnabled) {
            ai();
        }
    }
    setTimeout(timerCallback, fps);
}

function isReady() {
    const ready = modelIsLoaded && objectDetector && (cameraAvailable || (sampleMode && sampleReady));
    const loadingTextEl = document.getElementById("loadingText");
    if (ready) {
        if (loadingTextEl) loadingTextEl.style.display = "none";
        document.getElementById("ai").disabled = false;
        return true;
    }
    if (loadingTextEl) loadingTextEl.style.display = "inline-block";
    return false;
}

function setResolution() {
    let sourceWidth = video.videoWidth;
    let sourceHeight = video.videoHeight;
    if (sampleMode && sampleReady && sampleImage) {
        sourceWidth = sampleImage.naturalWidth;
        sourceHeight = sampleImage.naturalHeight;
    }
    if (!sourceWidth || !sourceHeight) {
        return false;
    }
    if (window.screen.width < sourceWidth) {
        c1.width = window.screen.width * 0.9;
        let factor = c1.width / sourceWidth;
        c1.height = sourceHeight * factor;
    } else if (window.screen.height < sourceHeight) {
        c1.height = window.screen.height * 0.50;
        let factor = c1.height / sourceHeight;
        c1.width = sourceWidth * factor;
    }
    else {
        c1.width = sourceWidth;
        c1.height = sourceHeight;
    }
    return true;
};

function toggleAi() {
    aiEnabled = document.getElementById("ai").checked;
    if (!aiEnabled) {
        latestDetections = [];
        latestRawDetectionCount = 0;
        updateLegend([], 0);
    }
}

function changeFps() {
    const v = document.getElementById("fps").value;
    fps = 1000 / v;
    const fpsValue = document.getElementById('fpsValue');
    if (fpsValue) fpsValue.innerText = v;
    const activeFps = document.getElementById('activeFps');
    if (activeFps) activeFps.innerText = v;
}

function changeThreshold() {
    const value = parseInt(document.getElementById('threshold').value, 10);
    detectionThreshold = value / 100;
    const thresholdValue = document.getElementById('thresholdValue');
    if (thresholdValue) thresholdValue.innerText = `${value}%`;
}

function ai() {
    if (detectionInProgress || !objectDetector) return;
    detectionInProgress = true;
    objectDetector.detect(c1, (err, results) => {
        detectionInProgress = false;
        if (err) {
            console.error('Detection error:', err);
            return;
        }

        const rawResults = results || [];
        latestRawDetectionCount = rawResults.length;
        latestDetections = rawResults
            .filter(r => r.confidence >= detectionThreshold)
            .sort((a, b) => b.confidence - a.confidence);

        updateLegend(latestDetections, rawResults.length);
        if (latestDetections.length) {
            c1.classList.add('detection-pulse');
            clearTimeout(detectionPulseTimer);
            detectionPulseTimer = setTimeout(() => c1.classList.remove('detection-pulse'), 900);
        }

    });
}

function drawDetections(detections) {
    for (let index = 0; index < detections.length; index++) {
        const element = detections[index];
        const confidence = (element.confidence * 100).toFixed(1);
        const label = `${element.label} - ${confidence}%`;
        const labelX = Math.max(8, element.x + 8);
        const labelY = Math.max(26, element.y + 22);

        ctx1.font = "600 15px Inter, Arial";
        const labelWidth = ctx1.measureText(label).width + 18;
        ctx1.fillStyle = "rgba(5, 7, 10, 0.78)";
        ctx1.fillRect(labelX - 6, labelY - 18, labelWidth, 24);
        ctx1.fillStyle = "#5eead4";
        ctx1.fillText(label, labelX, labelY);
        ctx1.beginPath();
        ctx1.strokeStyle = "#5eead4";
        ctx1.lineWidth = 3;
        ctx1.rect(element.x, element.y, element.width, element.height);
        ctx1.stroke();
    }
}

function activateSampleMode() {
    sampleMode = true;
    if (sampleImage && sampleImage.complete) {
        sampleReady = true;
    }
    setStatusText('cameraStatus', sampleReady ? 'Using demo image' : 'Loading demo image');
    if (modelIsLoaded && objectDetector && sampleReady) {
        const loadingText = document.getElementById('loadingText');
        if (loadingText) loadingText.style.display = 'none';
        document.getElementById('ai').disabled = false;
    } else {
        setStatusText('loadingText', modelIsLoaded ? 'Loading demo image...' : 'Loading model...');
    }
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Theme and fullscreen handlers (attach after DOM ready)
document.addEventListener('DOMContentLoaded', () => {
    const fsBtn = document.getElementById('fsBtn');
    const themeBtn = document.getElementById('themeBtn');
    if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
});
