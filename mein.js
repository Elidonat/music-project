// Import the specific class we need from the pitchy.js module
import { PitchDetector } from "./pitchy.js";

// Since this is a module, we don't need the DOMContentLoaded wrapper.
// Modules are deferred by default and execute after the document is parsed.
    // --- DOM Elements ---
    const micButton = document.getElementById('micButton');
    const statusMessage = document.getElementById('statusMessage');
    const canvas = document.getElementById('scaleCanvas');
    const ctx = canvas.getContext('2d');

    // --- Audio & State Variables ---
    let audioContext;
    let mediaStream;
    let analyserNode;
    let animationFrameId;
    let childPosition = -1; // -1 means the child is off the scale

    // --- Musical Scale Definition ---
    const scale = ["C", "D", "E", "F", "G", "A", "B"];
    const stepHeight = canvas.height / (scale.length + 1);

    // --- Main Control Logic ---
    micButton.addEventListener('click', toggleMicrophone);

    function toggleMicrophone() {
        console.log("Microphone button clicked.");
        // If the audio context is active, stop it. Otherwise, start it.
        if (audioContext && audioContext.state === 'running') {
            console.log("Stopping microphone.");
            stopMicrophone();
        } else {
            console.log("Starting microphone.");
            startMicrophone();
        }
    }

    async function startMicrophone() {
        console.log("--- startMicrophone: function entered ---");
        updateStatus("Requesting microphone access...", 'black');
        try {
            console.log("1. Initializing AudioContext...");
            // Initialize Web Audio API
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            console.log("   AudioContext created:", audioContext);

            console.log("2. Requesting user media (microphone)...");
            mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            console.log("   MediaStream received:", mediaStream);
            
            console.log("3. Creating audio nodes...");
            // Create audio nodes
            const source = audioContext.createMediaStreamSource(mediaStream);
            analyserNode = audioContext.createAnalyser();
            analyserNode.fftSize = 2048;
            console.log("   Source and Analyser nodes created.");

            // Connect nodes: microphone -> analyser
            source.connect(analyserNode);
            console.log("   Nodes connected.");

            console.log("4. Initializing pitch detector...");
            // Initialize pitch detector from the pitchy library
            const detector = PitchDetector.forFloat32Array(analyserNode.fftSize);
            const input = new Float32Array(detector.inputLength);
            console.log("   Pitch detector initialized:", detector);

            console.log("5. Starting visualization loop...");
            // Start the visualization loop
            updatePitch(detector, input, audioContext.sampleRate);
            
            updateStatus("Microphone active. Start singing!", 'green');
            micButton.textContent = "Stop";
            console.log("--- startMicrophone: successfully completed ---");

        } catch (err) {
            // Provide specific error feedback to the user
            handleError(err);
        }
    }

    function stopMicrophone() {
        if (mediaStream) {
            // Stop all tracks in the media stream (turns off the mic indicator)
            mediaStream.getTracks().forEach(track => track.stop());
        }
        if (audioContext) {
            // Close the audio context to release system resources
            audioContext.close();
        }
        if (animationFrameId) {
            // Stop the animation loop
            cancelAnimationFrame(animationFrameId);
        }

        childPosition = -1; // Reset child position
        drawInitialState(); // Redraw the canvas to its initial state
        updateStatus("Click 'Start' to begin.", 'black');
        micButton.textContent = "Start";
    }

    // --- Real-time Pitch Detection and Animation ---
    function updatePitch(detector, input, sampleRate) {
        analyserNode.getFloatTimeDomainData(input);
        const [pitch, clarity] = detector.findPitch(input, sampleRate);

        if (clarity > 0.95) { // Use a slightly higher clarity threshold
            const note = getNoteFromPitch(pitch);
            const noteIndex = scale.indexOf(note);
            childPosition = noteIndex; // Will be -1 if note is not in the scale
        }

        // Draw the scene
        drawScale();
        drawChild();

        // Continue the loop
        animationFrameId = requestAnimationFrame(() => updatePitch(detector, input, sampleRate));
    }

    // --- Drawing Functions ---
    function drawScale() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = "24px Arial";
        ctx.fillStyle = "black";
        ctx.textAlign = "left";

        for (let i = 0; i < scale.length; i++) {
            const y = canvas.height - (i + 1) * stepHeight;
            ctx.fillText(scale[i], 50, y + 30);
            ctx.fillRect(100, y, canvas.width - 150, 10);
        }
    }

    function drawChild() {
        if (childPosition >= 0) {
            const y = canvas.height - (childPosition + 1) * stepHeight;
            ctx.beginPath();
            ctx.arc(150, y - 20, 20, 0, Math.PI * 2);
            ctx.fillStyle = "blue";
            ctx.fill();
        }
    }

    function drawInitialState() {
        drawScale(); // Just draw the empty scale
    }

    // --- Helper Functions ---
    function getNoteFromPitch(frequency) {
        const noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
        return noteStrings[(Math.round(noteNum) + 69) % 12];
    }

    function updateStatus(message, color) {
        statusMessage.textContent = message;
        statusMessage.style.color = color;
    }

    function handleError(err) {
        console.error("ERROR:", err); // Log the full error for debugging
        let message;
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            message = "Microphone access was denied. Please enable it in your browser settings.";
        } else if (err.name === 'NotFoundError') {
            message = "No microphone was found. Please ensure one is connected.";
        } else {
            message = "An unknown error occurred. See console for details.";
        }
        updateStatus(message, 'red');
        micButton.textContent = "Start";
    }

    // --- Initial State ---
    drawInitialState();
