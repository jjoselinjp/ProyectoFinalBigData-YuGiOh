/**
 * ==========================================================================
 * YU-GI-OH! Card Recognizer
 * Conexión Teachable Machine & Barras de porcentaje.
 * ==========================================================================
 */

const TEACHABLE_MACHINE_MODEL_URL = "https://teachablemachine.withgoogle.com/models/rxpwruhLM/";

let model = null;
let isModelLoaded = false;
let isScanning = false;
let activeWebcamStream = null;

// Captura de IDs premium
const scanCenterButton = document.getElementById("btnScan");
const webcamVideo = document.getElementById("webcamVideo");
const selectedCardImg = document.getElementById("selectedCardImg");
const dropzoneContainer = document.getElementById("dropZone");
const laserLine = document.getElementById("laserLine");
const fileInput = document.getElementById("fileInput");

const explanationTitle = document.getElementById("explanationTitle");
const explanationBody = document.getElementById("explanationBody");

window.addEventListener("DOMContentLoaded", () => {
    initTeachableMachine();

    if (scanCenterButton) {
        scanCenterButton.addEventListener("click", handleScanTrigger);
    }
    setupDragAndDrop();
});

async function initTeachableMachine() {
    try {
        const modelURL = TEACHABLE_MACHINE_MODEL_URL + "model.json";
        const metadataURL = TEACHABLE_MACHINE_MODEL_URL + "metadata.json";

        model = await tmImage.load(modelURL, metadataURL);
        isModelLoaded = true;

        const statusText = document.getElementById("modelStatusText");
        const statusDot = document.querySelector(".status-dot");
        if (statusText) statusText.innerText = "Modelo IA Activo (En Vivo)";
        if (statusDot) {
            statusDot.style.background = "#00ffcc";
            statusDot.className = "status-dot green";
        }

        startWebcamStream();
    } catch (error) {
        console.error("Error al inicializar la IA:", error);
    }
}

async function startWebcamStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 400, height: 400, facingMode: "user" },
            audio: false
        });

        activeWebcamStream = stream;
        webcamVideo.srcObject = stream;
        webcamVideo.style.display = "block";
        if (selectedCardImg) selectedCardImg.style.display = "none";

        window.requestAnimationFrame(livePredictionLoop);
    } catch (err) {
        console.error("Error al abrir la cámara:", err);
    }
}

async function livePredictionLoop() {
    if (isModelLoaded && activeWebcamStream && !isScanning) {
        await executeAIAnalysis(webcamVideo);
    }
    window.requestAnimationFrame(livePredictionLoop);
}

async function executeAIAnalysis(visualElement) {
    if (!model) return null;

    try {
        const predictions = await model.predict(visualElement);
        let highestPrediction = { className: "", probability: 0 };

        predictions.forEach(p => {
            const pctValue = Math.round(p.probability * 100);
            const currentLabel = p.className.toLowerCase().trim();
            let targetHtmlClass = "";

            if (currentLabel.includes("trap") || currentLabel.includes("trampa")) {
                targetHtmlClass = "Trap Card";
            } else if (currentLabel.includes("spell") || currentLabel.includes("magica") || currentLabel.includes("magia")) {
                targetHtmlClass = "Spell Card";
            } else if (currentLabel.includes("normal")) {
                targetHtmlClass = "Normal Monster";
            } else if (currentLabel.includes("synchro") || currentLabel.includes("sincro") || currentLabel.includes("sincronia")) {
                targetHtmlClass = "Synchro Monster";
            } else if (currentLabel.includes("xyz")) {
                targetHtmlClass = "XYZ Monster";
            } else if (currentLabel.includes("fusion")) {
                targetHtmlClass = "Fusion Monster";
            } else if (currentLabel.includes("link") || currentLabel.includes("enlace")) {
                targetHtmlClass = "Link Monster";
            }

            if (targetHtmlClass !== "") {
                const row = document.querySelector(`.prediction-row[data-class="${targetHtmlClass}"]`);
                if (row) {
                    const pctText = row.querySelector(".prediction-pct");
                    const bar = row.querySelector(".progress-bar");

                    if (pctText && bar) {
                        pctText.innerText = `${pctValue}%`;
                        bar.style.width = `${pctValue}%`;
                    }
                }
            }

            if (p.probability > highestPrediction.probability) {
                highestPrediction = p;
            }
        });

        return highestPrediction;
    } catch (e) {
        return null;
    }
}

function handleScanTrigger() {
    if (!isModelLoaded || isScanning) return;

    isScanning = true;
    scanCenterButton.innerText = "ANALYZING...";
    if (laserLine) laserLine.style.animation = "scan-anim 2s infinite linear";

    setTimeout(async () => {
        scanCenterButton.innerText = "SCAN";
        isScanning = false;
        if (laserLine) laserLine.style.animation = "none";

        let elementToAnalyze = activeWebcamStream ? webcamVideo : selectedCardImg;
        const result = await executeAIAnalysis(elementToAnalyze);

        if (result && result.probability > 0.15) {
            const pct = (result.probability * 100).toFixed(0);
            const classNameUpper = result.className.toUpperCase();

            let descripcion = `La Inteligencia Artificial ha identificado esta firma visual como de tipo <strong>${result.className}</strong> con un un nivel de confianza del <strong>${pct}%</strong>.`;

            if (classNameUpper.includes("TRAP")) {
                descripcion += " Las cartas de Trampa contrarrestan las jugadas del rival de manera reactiva.";
            } else if (classNameUpper.includes("SPELL")) {
                descripcion += " Las cartas Mágicas te permiten activar efectos especiales para tomar la ventaja en tu turno.";
            } else {
                descripcion += " Carta de Monstruo diseñada para la ofensiva, defensiva y activación de efectos de campo durante el duelo.";
            }

            if (explanationTitle) explanationTitle.innerText = `DETECTED: ${classNameUpper}.`;
            if (explanationBody) explanationBody.innerHTML = descripcion;
        } else {
            if (explanationTitle) explanationTitle.innerText = "❓ ANÁLISIS INCONCLUSO";
            if (explanationBody) explanationBody.innerText = "Por favor, enfoca mejor la carta en el centro de la retícula e intenta de nuevo.";
        }
    }, 2200);
}

function setupDragAndDrop() {
    if (!dropzoneContainer) return;
    dropzoneContainer.addEventListener("click", () => { if (!activeWebcamStream && fileInput) fileInput.click(); });
    if (fileInput) {
        fileInput.addEventListener("change", (e) => { handleFileSelect(e.target.files[0]); });
    }
}

function handleFileSelect(file) {
    if (!file || !file.type.startsWith("image/")) return;
    if (activeWebcamStream) {
        activeWebcamStream.getTracks().forEach(track => track.stop());
        activeWebcamStream = null;
        webcamVideo.style.display = "none";
    }
    const reader = new FileReader();
    reader.onload = (event) => {
        selectedCardImg.src = event.target.result;
        selectedCardImg.style.display = "block";
        if (explanationTitle) explanationTitle.innerText = "📸 IMAGEN MONTADA";
        if (explanationBody) explanationBody.innerText = "Presiona el botón central SCAN para iniciar el análisis neuronal.";
        setTimeout(() => executeAIAnalysis(selectedCardImg), 300);
    };
    reader.readAsDataURL(file);
}