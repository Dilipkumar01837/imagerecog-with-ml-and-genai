document.getElementById("ai").addEventListener("change", toggleAi)
document.getElementById("fps").addEventListener("input", changeFps)

const video = document.getElementById("video");
const c1 = document.getElementById('c1');
const ctx1 = c1.getContext('2d');
var cameraAvailable = false;
var aiEnabled = false;
var fps = 16;
var latestDetections = [];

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
        console.log("camera")
        navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
            cameraAvailable = true;
            video.srcObject = stream;
            const cameraStatus = document.getElementById("cameraStatus");
            if (cameraStatus) cameraStatus.innerText = "Camera ready";
        }).catch(function (err) {
            cameraAvailable = false;
            if (modelIsLoaded) {
                if (err.name === "NotAllowedError") {
                    document.getElementById("loadingText").innerText = "Waiting for camera permission";
                    const cameraStatus = document.getElementById("cameraStatus");
                    if (cameraStatus) cameraStatus.innerText = "Camera access required";
                }
            }
            setTimeout(camera, 1000);
        });
    }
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
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const speechSupported = 'speechSynthesis' in window;
const recognitionSupported = !!SpeechRecognition;
let recognition = null;
let isRecording = false;
let speechEnabled = false;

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

    let response = '';
    if (!latestDetections.length) {
        response = 'I cannot describe anything until the AI has detected objects. Please enable AI and wait for a moment.';
    } else {
        response = generateResponse(question, latestDetections);
    }

    if (aiAnswer) aiAnswer.innerText = response;
    if (chatHistory) appendChatMessage('ai', response);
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
    }

    if (isRecording) {
        recognition.stop();
        isRecording = false;
    } else {
        recognition.start();
        isRecording = true;
    }
    updateVoiceButton();
}

function updateVoiceButton() {
    const voiceBtn = document.getElementById('voiceBtn');
    if (!voiceBtn) return;
    voiceBtn.innerText = isRecording ? '🎙️ Listening...' : '🎙️ Start Voice Input';
}

function toggleSpeechOutput() {
    if (!speechSupported) {
        alert('Speech synthesis is not supported in this browser.');
        return;
    }
    speechEnabled = !speechEnabled;
    const speakBtn = document.getElementById('speakBtn');
    if (speakBtn) speakBtn.innerText = speechEnabled ? '🔊 Speaking On' : '🔊 Speak Answers';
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

    // Default: scene description
    if (!itemCount) {
        return `I don't detect any objects in your camera feed right now. Please ensure the camera is pointed at your desk or workspace, and that AI detection is enabled. Try asking me something else in the meantime!`;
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

    return 'scene'; // Default to scene description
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
        setResolution();
        ctx1.drawImage(video, 0, 0, c1.width, c1.height);
        if (aiEnabled) {
            ai();
        }
    }
    setTimeout(timerCallback, fps);
}

function isReady() {
    if (modelIsLoaded && cameraAvailable) {
        document.getElementById("loadingText").style.display = "none";
        document.getElementById("ai").disabled = false;
        const cameraStatus = document.getElementById("cameraStatus");
        if (cameraStatus) cameraStatus.innerText = "Ready";
        return true;
    } else {
        return false;
    }
}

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
};

function toggleAi() {
    aiEnabled = document.getElementById("ai").checked;
}

function changeFps() {
    fps = 1000 / document.getElementById("fps").value;
}

function ai() {
    objectDetector.detect(c1, (err, results) => {
        if (err) {
            console.error('Detection error:', err);
            return;
        }

        latestDetections = results || [];
        console.log(results); // Will output bounding boxes of detected objects

        for (let index = 0; index < latestDetections.length; index++) {
            const element = latestDetections[index];
            ctx1.font = "15px Arial";
            ctx1.fillStyle = "red";
            ctx1.fillText(element.label + " - " + (element.confidence * 100).toFixed(2) + "%", element.x + 10, element.y + 15);
            ctx1.beginPath();
            ctx1.strokeStyle = "red";
            ctx1.rect(element.x, element.y, element.width, element.height);
            ctx1.stroke();
            console.log(element.label);
        }
    });
}