// === DOM References ===
const $ = (id) => document.getElementById(id);
const bpmDisplay = $("bpmDisplay");
const tapCount = $("tapCount");
const tapBtn = $("tapBtn");
const resetBtn = $("resetBtn");
const saveBtn = $("saveBtn");
const copyBtn = $("copyBtn");
const exportBtn = $("exportBtn");
const plusBtn = $("plusBtn");
const minusBtn = $("minusBtn");
const startMetronomeBtn = $("startMetronomeBtn");
const stopMetronomeBtn = $("stopMetronomeBtn");
const historyList = $("historyList");
const clearHistoryBtn = $("clearHistoryBtn");
const songName = $("songName");
const metronomeVisual = $("metronomeVisual");
const metronomeBar = $("metronomeBar");
const metronomeControls = $("metronomeControls");
const beatIndicators = $("beatIndicators");
const volumeSlider = $("volumeSlider");

// === State ===
let taps = [];
let intervals = [];
let metronomeInterval = null;
let audioCtx = null;
let inactivityTimer = null;
let currentBeat = 0;
let beatsPerMeasure = 4;
let beatType = 4;
let metronomeSound = "click";
let metronomeVolume = 0.5;

const BPM_MIN = 40;
const BPM_MAX = 250;
const INACTIVITY_MS = 30000;
const MAX_TAP_GAP_MS = 3000;
const MAX_TAPS = 50;
const MAX_INTERVALS = 49;
const MAX_HISTORY = 100;

// === Toast System ===
function showToast(message, type) {
    type = type || "success";
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = "toast toast-" + type;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
    }, 3000);
}

// === Utility ===
function getBPMValue() {
    const val = parseInt(bpmDisplay.textContent);
    return isNaN(val) ? 0 : val;
}

function setBPM(value) {
    const clamped = Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(value)));
    bpmDisplay.textContent = clamped;
}

// === Inactivity Auto-Reset ===
function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(function () {
        if (getBPMValue() > 0 || taps.length > 0 || metronomeInterval) {
            taps = [];
            intervals = [];
            bpmDisplay.textContent = "0";
            tapCount.textContent = "Taps: 0";
            stopMetronome();
            showToast("Reinicio automático por inactividad", "warning");
        }
    }, INACTIVITY_MS);
}

function clearInactivityTimer() {
    clearTimeout(inactivityTimer);
}

// === Tap Logic ===
tapBtn.addEventListener("click", () => {
    const now = Date.now();

    // Reset if gap between taps > 3000ms
    if (taps.length > 0) {
        const gap = now - taps[taps.length - 1];
        if (gap > MAX_TAP_GAP_MS) {
            taps = [];
            intervals = [];
            tapCount.textContent = "Taps: 0";
            showToast("Nueva medición iniciada", "info");
        }
    }

    taps.push(now);
    // Trim taps array to prevent memory leak
    if (taps.length > MAX_TAPS) taps.shift();

    tapCount.textContent = "Taps: " + taps.length;

    if (taps.length > 1) {
        const interval = now - taps[taps.length - 2];
        intervals.push(interval);
        // Trim intervals array
        if (intervals.length > MAX_INTERVALS) intervals.shift();
        const sum = intervals.reduce((a, b) => a + b, 0);
        const average = sum / intervals.length;
        const bpm = Math.round(60000 / average);
        if (bpm < BPM_MIN || bpm > BPM_MAX) return;
        bpmDisplay.textContent = bpm;
    }
    resetInactivityTimer();
});

// === Reset ===
function stopMetronome() {
    clearInterval(metronomeInterval);
    metronomeInterval = null;
    metronomeControls.classList.remove("active");
    metronomeVisual.classList.remove("active");
    var bf = $("barFill");
    if (bf) bf.style.width = "0%";
}

resetBtn.addEventListener("click", () => {
    taps = [];
    intervals = [];
    bpmDisplay.textContent = "0";
    tapCount.textContent = "Taps: 0";
    clearInactivityTimer();
    stopMetronome();
    showToast("Reiniciado", "info");
});

// === BPM +/- ===
plusBtn.addEventListener("click", () => {
    let bpm = getBPMValue();
    if (bpm === 0) bpm = BPM_MIN;
    else bpm++;
    setBPM(bpm);
});

minusBtn.addEventListener("click", () => {
    let bpm = getBPMValue();
    if (bpm === 0) bpm = BPM_MIN;
    else bpm--;
    setBPM(bpm);
});

// === History (LocalStorage) ===
function getHistory() {
    try {
        return JSON.parse(localStorage.getItem("bpmHistory")) || [];
    } catch (e) {
        return [];
    }
}

function saveHistory(history) {
    try {
        // Enforce max 100 records (remove oldest)
        while (history.length > MAX_HISTORY) {
            history.shift();
        }
        localStorage.setItem("bpmHistory", JSON.stringify(history));
    } catch (e) {
        showToast("Error al guardar el historial", "error");
    }
}

function updateStats() {
    const history = getHistory();
    const section = $("statsSection");
    if (history.length === 0) {
        section.style.display = "none";
        return;
    }
    section.style.display = "block";
    const bpmValues = history.map(function (item) { return parseInt(item.bpm); }).filter(function (v) { return !isNaN(v); });
    if (bpmValues.length === 0) return;
    var total = history.length;
    var max = Math.max.apply(null, bpmValues);
    var min = Math.min.apply(null, bpmValues);
    var sum = bpmValues.reduce(function (a, b) { return a + b; }, 0);
    var avg = Math.round(sum / bpmValues.length);
    var last = history[history.length - 1];
    $("statTotal").textContent = total;
    $("statMax").textContent = max;
    $("statMin").textContent = min;
    $("statAvg").textContent = avg;
    $("statLast").textContent = last.bpm || "--";
    $("statLastDate").textContent = last.date || "--";
}

function loadHistory() {
    const history = getHistory();
    historyList.innerHTML = "";
    updateStats();
    if (history.length === 0) {
        historyList.innerHTML = "<p>No hay registros guardados</p>";
        return;
    }
    history.slice().reverse().forEach((item, index) => {
        const div = document.createElement("div");
        div.classList.add("history-item");
        const realIndex = history.length - 1 - index;
        div.innerHTML =
            "<h3>" + escapeHtml(item.song) + "</h3>" +
            "<p><strong>" + escapeHtml(item.bpm) + " BPM</strong></p>" +
            "<p>" + escapeHtml(item.date) + "</p>" +
            "<button class=\"deleteBtn\" data-index=\"" + realIndex + "\">\uD83D\uDDD1 Eliminar</button>";
        historyList.appendChild(div);
    });
}

function escapeHtml(str) {
    var d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
}

// Delete individual (event delegation)
historyList.addEventListener("click", function (e) {
    var btn = e.target.closest(".deleteBtn");
    if (!btn) return;
    var index = parseInt(btn.dataset.index);
    var history = getHistory();
    history.splice(index, 1);
    saveHistory(history);
    loadHistory();
    showToast("Registro eliminado", "info");
});

// Clear all history
clearHistoryBtn.addEventListener("click", function () {
    var history = getHistory();
    if (history.length === 0) {
        showToast("No hay historial para limpiar", "warning");
        return;
    }
    if (!confirm("¿Eliminar todo el historial?")) return;
    localStorage.removeItem("bpmHistory");
    loadHistory();
    showToast("Historial limpiado", "success");
});

// === Save BPM ===
saveBtn.addEventListener("click", function () {
    var currentBPM = bpmDisplay.textContent;
    if (currentBPM === "0" || currentBPM === "--") {
        showToast("Primero calcula un BPM", "error");
        return;
    }
    var history = getHistory();
    history.push({
        song: songName.value.trim() || "Sin nombre",
        bpm: currentBPM,
        date: new Date().toLocaleString()
    });
    saveHistory(history);
    songName.value = "";
    loadHistory();
    showToast("BPM guardado", "success");
});

// === Copy BPM ===
copyBtn.addEventListener("click", function () {
    var currentBPM = bpmDisplay.textContent;
    if (currentBPM === "0" || currentBPM === "--") {
        showToast("No hay BPM para copiar", "error");
        return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentBPM + " BPM").then(function () {
            showToast("BPM copiado al portapapeles", "success");
        }, function () {
            showToast("Error al copiar", "error");
        });
    } else {
        // Fallback
        var ta = document.createElement("textarea");
        ta.value = currentBPM + " BPM";
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand("copy");
            showToast("BPM copiado al portapapeles", "success");
        } catch (e) {
            showToast("Error al copiar", "error");
        }
        document.body.removeChild(ta);
    }
});

// === Export CSV ===
exportBtn.addEventListener("click", function () {
    var history = getHistory();
    if (history.length === 0) {
        showToast("No hay historial para exportar", "error");
        return;
    }
    var csv = "\uFEFFNombre;BPM;Fecha\n";
    for (var i = 0; i < history.length; i++) {
        var item = history[i];
        var song = (item.song || "").replace(/;/g, ",");
        var bpm = item.bpm || "";
        var date = (item.date || "").replace(/;/g, ",");
        csv += song + ";" + bpm + ";" + date + "\n";
    }
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "Historial_BPM.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Historial exportado", "success");
});

// === Metronome ===
function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }
    return audioCtx;
}

function buildBeatIndicators() {
    beatIndicators.innerHTML = "";
    for (var i = 0; i < beatsPerMeasure; i++) {
        var dot = document.createElement("div");
        dot.className = "beat-dot";
        if (i === 0) dot.classList.add("accent");
        beatIndicators.appendChild(dot);
    }
}

function updateBeatIndicator(beat) {
    var dots = beatIndicators.querySelectorAll(".beat-dot");
    for (var i = 0; i < dots.length; i++) {
        dots[i].classList.remove("active");
    }
    if (dots[beat]) dots[beat].classList.add("active");
}

function playClick() {
    var ctx = getAudioContext();
    var now = ctx.currentTime;
    var vol = metronomeVolume;
    var isAccent = (currentBeat === 0);
    var freq, type, dur;

    switch (metronomeSound) {
        case "beep":
            freq = isAccent ? 1200 : 880;
            type = "sine";
            dur = 0.08;
            break;
        case "wood":
            freq = 600;
            type = "square";
            dur = 0.03;
            break;
        default: // click
            freq = isAccent ? 1200 : 1000;
            type = "sine";
            dur = 0.025;
            break;
    }

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    // Visual: tap button pulse
    tapBtn.classList.add("metronome-pulse");
    setTimeout(function () { tapBtn.classList.remove("metronome-pulse"); }, 100);

    // Visual: progress bar
    var fill = $("barFill");
    fill.style.width = "100%";
    setTimeout(function () { fill.style.width = "0%"; }, 50);

    // Visual: beat indicators
    updateBeatIndicator(currentBeat);
    currentBeat = (currentBeat + 1) % beatsPerMeasure;

    osc.start(now);
    osc.stop(now + dur);
    // Cleanup audio nodes to prevent memory leaks
    osc.onended = function () {
        osc.disconnect();
        gain.disconnect();
    };
}

// Metronome controls
document.querySelectorAll("[data-sound]").forEach(function (btn) {
    btn.addEventListener("click", function () {
        document.querySelectorAll("[data-sound]").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        metronomeSound = btn.dataset.sound;
    });
});

document.querySelectorAll("[data-beats]").forEach(function (btn) {
    btn.addEventListener("click", function () {
        document.querySelectorAll("[data-beats]").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        beatsPerMeasure = parseInt(btn.dataset.beats);
        beatType = parseInt(btn.dataset.beattype);
        currentBeat = 0;
        buildBeatIndicators();
        if (metronomeInterval) {
            // Restart with new time signature
            clearInterval(metronomeInterval);
            metronomeInterval = setInterval(playClick, 60000 / getBPMValue());
        }
    });
});

volumeSlider.addEventListener("input", function () {
    metronomeVolume = parseInt(this.value) / 100;
});

startMetronomeBtn.addEventListener("click", function () {
    var bpm = getBPMValue();
    if (bpm <= 0) {
        showToast("Primero calcula un BPM", "error");
        return;
    }
    clearInterval(metronomeInterval);
    currentBeat = 0;
    metronomeControls.classList.add("active");
    metronomeVisual.classList.add("active");
    buildBeatIndicators();
    playClick();
    metronomeInterval = setInterval(playClick, 60000 / bpm);
    showToast("Metrónomo iniciado - " + bpm + " BPM", "success");
});

stopMetronomeBtn.addEventListener("click", function () {
    stopMetronome();
    showToast("Metrónomo detenido", "info");
});

// === Advanced Features ===
var audioFileBuffer = null;

// === Microphone State ===
var micStream = null;        // MediaStream del micrófono
var micAnalyser = null;      // AnalyserNode para procesar audio
var micDataArray = null;     // Buffer de datos de audio
var micAnimationId = null;   // ID de requestAnimationFrame
var micBeatCount = 0;        // Contador de golpes detectados
var micLastBeatTime = 0;     // Timestamp del último golpe
var micBpmHistory = [];      // Historial de intervalos entre golpes
var isMicActive = false;     // Flag de estado activo

// Referencias DOM del micrófono
var micStatusBar = $("micStatus");
var micBpmDisplay = $("micBpmDisplay");
var micBpmValue = $("micBpmValue");

/**
 * Actualiza el estado visual del micrófono con color, texto y dot indicador.
 * @param {string} state - idle | requesting | connected | denied | notfound | unsupported | error
 * @param {string} message - Texto a mostrar
 */
function setMicState(state, message) {
    // Limpia todas las clases de estado
    micStatusBar.className = "mic-status-bar " + state;
    // Construye el contenido con el dot indicador de color
    var dotColors = {
        requesting: "yellow",
        connected: "green",
        denied: "red",
        notfound: "red",
        unsupported: "red",
        error: "red"
    };
    var dotColor = dotColors[state] || "";
    var dotHtml = dotColor ? '<span class="mic-status-dot ' + dotColor + '"></span>' : "";
    micStatusBar.innerHTML = dotHtml + " " + message;
}

// === Auto BPM from tap intervals ===
$("autoDetectBtn").addEventListener("click", function () {
    if (intervals.length < 3) {
        showToast("Haz al menos 3 taps primero", "warning");
        return;
    }
    // Agrupa intervalos en buckets de 10ms para encontrar el más común
    var bucket = {};
    for (var i = 0; i < intervals.length; i++) {
        var key = Math.round(intervals[i] / 10) * 10;
        bucket[key] = (bucket[key] || 0) + 1;
    }
    var bestKey = 0;
    var bestCount = 0;
    for (var k in bucket) {
        if (bucket[k] > bestCount) {
            bestCount = bucket[k];
            bestKey = parseInt(k);
        }
    }
    if (bestKey > 0) {
        var autoBpm = Math.round(60000 / bestKey);
        if (autoBpm >= BPM_MIN && autoBpm <= BPM_MAX) {
            setBPM(autoBpm);
            showToast("BPM detectado: " + autoBpm, "success");
        } else {
            showToast("No se pudo determinar un BPM válido", "error");
        }
    } else {
        showToast("No se pudo determinar el BPM", "error");
    }
});

// === Microphone BPM Detector ===
/**
 * Inicia la detección de BPM por micrófono.
 * 1. Verifica soporte del navegador
 * 2. Solicita permisos con getUserMedia
 * 3. Conecta el stream al AnalyserNode
 * 4. Inicia el loop de análisis con requestAnimationFrame
 */
function startMicDetection() {
    // 1. Verificar compatibilidad del navegador
    //    Chrome Android, Samsung Internet, Chrome Desktop, Edge y Firefox
    //    soportan navigator.mediaDevices.getUserMedia (requiere HTTPS)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicState("unsupported", "❌ Navegador no compatible");
        showToast("Micrófono no soportado en este navegador", "error");
        return;
    }

    // 2. Mostrar estado "Solicitando permiso..."
    setMicState("requesting", "🟡 Solicitando permiso...");
    $("micBtn").textContent = "⏹ Detener";
    $("micBtn").classList.add("active");

    // 3. Solicitar acceso al micrófono
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        // Permiso concedido - configurar análisis
        micStream = stream;
        var ctx = getAudioContext();
        var source = ctx.createMediaStreamSource(stream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 256;
        source.connect(micAnalyser);
        micDataArray = new Uint8Array(micAnalyser.frequencyBinCount);

        // Reiniciar contadores
        isMicActive = true;
        micBeatCount = 0;
        micLastBeatTime = Date.now();
        micBpmHistory = [];

        // Mostrar estado conectado
        setMicState("connected", "🟢 Micrófono conectado - toca un ritmo");
        showToast("Micrófono activado", "success");

        // Ocultar resultado de BPM anterior
        micBpmDisplay.style.display = "none";

        // Iniciar loop de análisis
        analyzeMicFrame();

    }).catch(function (err) {
        // 4. Manejar errores específicos según el tipo
        var errorName = err.name || "UnknownError";

        if (errorName === "NotAllowedError" || errorName === "PermissionDeniedError") {
            // Usuario denegó el permiso o el navegador bloqueó la solicitud
            setMicState("denied", "❌ Permiso denegado - concede acceso al micrófono e inténtalo de nuevo");
            showToast("Permiso de micrófono denegado", "error");
        } else if (errorName === "NotFoundError") {
            // No se encontró ningún dispositivo de micrófono
            setMicState("notfound", "🔴 Dispositivo no encontrado - conecta un micrófono");
            showToast("No se encontró un micrófono", "error");
        } else if (errorName === "NotSupportedError") {
            // El navegador no soporta la solicitud
            setMicState("unsupported", "❌ Navegador no compatible");
            showToast("Tu navegador no soporta esta función", "error");
        } else if (errorName === "NotReadableError") {
            // El dispositivo está siendo usado por otra aplicación
            setMicState("error", "🔴 Error de lectura - el micrófono está siendo usado por otra app");
            showToast("Error al leer el micrófono", "error");
        } else if (errorName === "AbortError") {
            // La solicitud fue abortada
            setMicState("error", "🔴 Solicitud cancelada - inténtalo de nuevo");
            showToast("Solicitud cancelada", "error");
        } else {
            // Error desconocido
            setMicState("error", "🔴 Error desconocido: " + errorName);
            showToast("Error al acceder al micrófono: " + errorName, "error");
        }

        // Restaurar botón a estado inicial
        $("micBtn").textContent = "🎤 Activar Micrófono";
        $("micBtn").classList.remove("active");
    });
}

/**
 * Detiene la detección de BPM por micrófono.
 * Libera el stream, el loop de animación y restaura la UI.
 */
function stopMicDetection() {
    isMicActive = false;

    // Liberar el stream del micrófono
    if (micStream) {
        micStream.getTracks().forEach(function (t) { t.stop(); });
        micStream = null;
    }

    // Cancelar el loop de análisis
    if (micAnimationId) {
        cancelAnimationFrame(micAnimationId);
        micAnimationId = null;
    }

    // Liberar referencia al analizador
    micAnalyser = null;
    micDataArray = null;

    // Restaurar UI
    $("micBtn").textContent = "🎤 Activar Micrófono";
    $("micBtn").classList.remove("active");
    setMicState("idle", "🔴 Micrófono desconectado");
}

/**
 * Loop principal de análisis de audio del micrófono.
 * Captura la forma de onda, detecta picos de volumen (golpes),
 * calcula el intervalo entre golpes y estima el BPM.
 */
function analyzeMicFrame() {
    if (!isMicActive || !micAnalyser) return;

    // Obtener datos de la forma de onda (valores 0-255, centro en 128)
    micAnalyser.getByteTimeDomainData(micDataArray);

    // Calcular el nivel promedio de la señal (desviación del centro)
    var sum = 0;
    for (var i = 0; i < micDataArray.length; i++) {
        sum += Math.abs(micDataArray[i] - 128);
    }
    var avg = sum / micDataArray.length;

    // Umbral de detección de golpe: si el volumen supera este nivel
    // se considera un golpe (ajustable para sensibilidad)
    var threshold = 30;

    if (avg > threshold) {
        var now = Date.now();
        var delta = now - micLastBeatTime;

        // Ignorar golpes muy seguidos (menos de 200ms) para evitar falsos positivos
        if (delta > 200) {
            micLastBeatTime = now;
            micBeatCount++;

            // Guardar intervalo en el historial (máximo 20)
            micBpmHistory.push(delta);
            if (micBpmHistory.length > 20) micBpmHistory.shift();

            // Mostrar estado visual de golpe detectado
            setMicState("connected", "🟢 ¡Golpe detectado! (" + micBeatCount + ")");

            // Calcular BPM cuando tengamos al menos 4 intervalos
            if (micBpmHistory.length >= 4) {
                var total = 0;
                for (var j = 0; j < micBpmHistory.length; j++) total += micBpmHistory[j];
                var avgInterval = total / micBpmHistory.length;
                var bpm = Math.round(60000 / avgInterval);

                if (bpm >= BPM_MIN && bpm <= BPM_MAX) {
                    // Mostrar BPM detectado en el display grande
                    micBpmValue.textContent = bpm;
                    micBpmDisplay.style.display = "block";

                    // Actualizar también el BPM principal de la app
                    bpmDisplay.textContent = bpm;

                    // Actualizar status bar
                    setMicState("connected", "🟢 BPM: " + bpm + " (golpes: " + micBeatCount + ")");
                }
            }
        }
    }

    // Continuar el loop en el siguiente frame
    micAnimationId = requestAnimationFrame(analyzeMicFrame);
}

// === Evento del botón de micrófono ===
$("micBtn").addEventListener("click", function () {
    if (isMicActive) {
        stopMicDetection();
    } else {
        startMicDetection();
    }
});

// === Key Detector ===
var NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

$("keyDetectBtn").addEventListener("click", function () {
    if (!audioFileBuffer) {
        showToast("Primero carga un archivo de audio", "warning");
        return;
    }
    showToast("Analizando tonalidad...", "info");
    var data = audioFileBuffer.getChannelData(0);
    var blockSize = 4096;
    var numBlocks = Math.floor(data.length / blockSize);
    var chroma = new Array(12).fill(0);
    for (var b = 0; b < Math.min(numBlocks, 100); b++) {
        var offset = b * blockSize;
        var fft = [];
        for (var i = 0; i < blockSize; i++) {
            var windowed = data[offset + i] * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (blockSize - 1)));
            fft.push(windowed);
        }
        // Simplified chroma: map frequency bins to pitch classes
        var sampleRate = audioFileBuffer.sampleRate;
        for (var bin = 1; bin < blockSize / 2; bin++) {
            var freq = bin * sampleRate / blockSize;
            if (freq < 80 || freq > 2000) continue;
            var noteNum = Math.round(12 * Math.log2(freq / 440)) + 69;
            var pitchClass = ((noteNum % 12) + 12) % 12;
            var magnitude = Math.abs(fft[bin]);
            chroma[pitchClass] += magnitude;
        }
    }
    var maxIdx = 0;
    for (var c = 1; c < 12; c++) {
        if (chroma[c] > chroma[maxIdx]) maxIdx = c;
    }
    var detectedKey = NOTES[maxIdx];
    // Determine major/minor
    var thirdIdx = (maxIdx + 4) % 12;
    var minorThirdIdx = (maxIdx + 3) % 12;
    var likelyMajor = chroma[thirdIdx] > chroma[minorThirdIdx];
    var mode = likelyMajor ? "Mayor" : "Menor";
    $("keyResult").textContent = "Tonalidad detectada: " + detectedKey + " " + mode;
    $("keyResult").classList.add("active");
    showToast("Tonalidad: " + detectedKey + " " + mode, "success");
});

// === Audio File Loader & Waveform ===
$("audioFileInput").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
        var ctx = getAudioContext();
        ctx.decodeAudioData(ev.target.result).then(function (buffer) {
            audioFileBuffer = buffer;
            var duration = buffer.duration;
            var minutes = Math.floor(duration / 60);
            var seconds = Math.floor(duration % 60);
            $("audioInfo").textContent = file.name + " | " + minutes + ":" + (seconds < 10 ? "0" : "") + seconds + " | " + buffer.numberOfChannels + "ch";
            showToast("Audio cargado: " + file.name, "success");
            drawWaveform(buffer);
        }, function () {
            showToast("Error al decodificar el audio", "error");
        });
    };
    reader.readAsArrayBuffer(file);
});

function drawWaveform(buffer) {
    var canvas = $("waveformCanvas");
    var ctx = canvas.getContext("2d");
    var width = canvas.clientWidth || canvas.parentElement.clientWidth || 400;
    var height = canvas.clientHeight || 80;
    canvas.width = width;
    canvas.height = height;
    var data = buffer.getChannelData(0);
    var step = Math.ceil(data.length / width);
    ctx.fillStyle = "#1e1e1e";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#FFD600";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x < width; x++) {
        var sum = 0;
        for (var j = 0; j < step; j++) {
            sum += Math.abs(data[x * step + j] || 0);
        }
        var avg = sum / step;
        var y = height / 2 - avg * height;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

// === Init ===
loadHistory();
