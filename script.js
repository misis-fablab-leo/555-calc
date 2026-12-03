const LN2 = Math.LN2;

function assertPositiveFinite(values) {
    if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
        throw new RangeError("All inputs must be positive finite values.");
    }
}

function calculateAstable(ra, rb, capacitance) {
    assertPositiveFinite([ra, rb, capacitance]);

    const highTime = LN2 * (ra + rb) * capacitance;
    const lowTime = LN2 * rb * capacitance;
    const period = highTime + lowTime;
    const frequency = 1 / period;
    const dutyCycle = highTime / period * 100;
    assertPositiveFinite([highTime, lowTime, period, frequency, dutyCycle]);
    return { highTime, lowTime, period, frequency, dutyCycle };
}

function calculateResistances(frequency, dutyCycle, capacitance) {
    assertPositiveFinite([frequency, dutyCycle, capacitance]);
    if (dutyCycle <= 50 || dutyCycle >= 100) {
        throw new RangeError("Duty cycle must be between 50% and 100%.");
    }

    const fraction = dutyCycle / 100;
    const denominator = LN2 * frequency * capacitance;
    const ra = (2 * fraction - 1) / denominator;
    const rb = (1 - fraction) / denominator;
    assertPositiveFinite([ra, rb]);
    return { ra, rb };
}

// Mode switch
function setMode(mode) {
    const forwardForm = document.querySelector("#forward-form");
    const reverseForm = document.querySelector("#reverse-form");
    const btnForward = document.querySelector("#btn-forward");
    const btnReverse = document.querySelector("#btn-reverse");
    const results = document.querySelector("#results");
    const error = document.querySelector("#error");

    error.textContent = "";
    results.style.display = "none";

    if (mode === "forward") {
        forwardForm.style.display = "block";
        reverseForm.style.display = "none";
        btnForward.classList.add("active");
        btnReverse.classList.remove("active");
    } else {
        forwardForm.style.display = "none";
        reverseForm.style.display = "block";
        btnForward.classList.remove("active");
        btnReverse.classList.add("active");
    }
}


// Forward calculation
function onForwardClick(event) {
    event.preventDefault();

    let ra = parseFloat(document.querySelector("#ra").value) * parseFloat(document.querySelector("#ra-unit").value);
    let rb = parseFloat(document.querySelector("#rb").value) * parseFloat(document.querySelector("#rb-unit").value);
    let c = parseFloat(document.querySelector("#c").value) * parseFloat(document.querySelector("#c-unit").value);

    let results = document.querySelector("#results");
    let error = document.querySelector("#error");

    if (!Number.isFinite(ra) || !Number.isFinite(rb) || !Number.isFinite(c) || ra <= 0 || rb <= 0 || c <= 0) {
        error.textContent = "Please enter valid positive values!";
        results.style.display = "none";
        return;
    }

    let calculation;
    try {
        calculation = calculateAstable(ra, rb, c);
    } catch (calculationError) {
        error.textContent = "Values are outside the supported range!";
        results.style.display = "none";
        return;
    }
    const { highTime, lowTime, period, frequency, dutyCycle } = calculation;

    document.querySelector("#result1-label").textContent = "Frequency";
    document.querySelector("#result2-label").textContent = "Duty Cycle";
    document.querySelector("#result3-label").textContent = "Period";

    let unit = "Hz";
    let freqDisplay = frequency;
    if (frequency >= 1000000) {
        freqDisplay /= 1000000;
        unit = "MHz";
    } else if (frequency >= 1000) {
        freqDisplay /= 1000;
        unit = "kHz";
    }

    document.querySelector("#result1").textContent = `${freqDisplay.toFixed(2)} ${unit}`;
    document.querySelector("#result2").textContent = `${dutyCycle.toFixed(2)}%`;
    document.querySelector("#result3").textContent = formatTime(period);
    document.querySelector("#high-time").textContent = formatTime(highTime);
    document.querySelector("#low-time").textContent = formatTime(lowTime);

    error.textContent = "";
    results.style.display = "block";

    setTimeout(() => updateWaveform(dutyCycle, period), 50);
}


// Reverse calculation
function onReverseClick(event) {
    event.preventDefault();

    let f = parseFloat(document.querySelector("#f").value) * parseFloat(document.querySelector("#f-unit").value);
    let dPercent = parseFloat(document.querySelector("#d").value);
    let c = parseFloat(document.querySelector("#c-rev").value) * parseFloat(document.querySelector("#c-rev-unit").value);

    let results = document.querySelector("#results");
    let error = document.querySelector("#error");

    if (!Number.isFinite(f) || !Number.isFinite(dPercent) || !Number.isFinite(c) || f <= 0 || c <= 0 || dPercent <= 50 || dPercent >= 100) {
        error.textContent = "Please enter valid values! Duty cycle must be greater than 50% and less than 100%.";
        results.style.display = "none";
        return;
    }

    let resistors;
    try {
        resistors = calculateResistances(f, dPercent, c);
    } catch (calculationError) {
        error.textContent = "Values are outside the supported range!";
        results.style.display = "none";
        return;
    }
    const { ra, rb } = resistors;

    let timing;
    try {
        timing = calculateAstable(ra, rb, c);
    } catch (calculationError) {
        error.textContent = "Values are outside the supported range!";
        results.style.display = "none";
        return;
    }
    const { highTime, lowTime, period } = timing;

    document.querySelector("#result1-label").textContent = "Ra";
    document.querySelector("#result2-label").textContent = "Rb";
    document.querySelector("#result3-label").textContent = "Period";

    document.querySelector("#result1").textContent = formatResistance(ra);
    document.querySelector("#result2").textContent = formatResistance(rb);
    document.querySelector("#result3").textContent = formatTime(period);
    document.querySelector("#high-time").textContent = formatTime(highTime);
    document.querySelector("#low-time").textContent = formatTime(lowTime);

    error.textContent = "";
    results.style.display = "block";

    setTimeout(() => updateWaveform(dPercent, period), 50);
}


function formatTime(time) {
    if (time >= 1) return `${time.toFixed(2)} s`;
    if (time >= 0.001) return `${(time * 1000).toFixed(2)} ms`;
    if (time >= 0.000001) return `${(time * 1000000).toFixed(2)} µs`;
    return `${(time * 1000000000).toFixed(2)} ns`;
}


function formatResistance(r) {
    if (r >= 1000000) return `${(r / 1000000).toFixed(2)} MΩ`;
    if (r >= 1000) return `${(r / 1000).toFixed(2)} kΩ`;
    return `${r.toFixed(2)} Ω`;
}


// ===== p5 Waveform =====
let waveDuty = 50;
let wavePeriod = 0.001;
let waveOffset = 0;
let wavePlaying = true;
let waveSketch = null;

function updateWaveform(duty, period) {
    waveDuty = Math.max(50, Math.min(100, duty));
    wavePeriod = period || 0.001;

    if (!waveSketch) {
        startWaveform();
    } else {
        const container = document.getElementById("waveform-canvas");
        if (container) {
            waveSketch.resizeCanvas(container.clientWidth, 180);
        }
        waveSketch.loop();
    }
}

function startWaveform() {
    const container = document.getElementById("waveform-canvas");
    if (!container || waveSketch) return;

    waveSketch = new p5((p) => {
        p.setup = () => {
            const canvas = p.createCanvas(container.clientWidth || 500, 180);
            canvas.parent(container);
            p.frameRate(60);
        };

        p.draw = () => {
            const isDark = document.body.classList.contains("dark-theme");
            p.background(isDark ? 42 : 255);

            // Grid
            p.stroke(isDark ? 70 : 210);
            p.strokeWeight(1);
            for (let x = 0; x < p.width; x += 40) p.line(x, 0, x, p.height);
            for (let y = 0; y < p.height; y += 36) p.line(0, y, p.width, y);

            const highY = 36;
            const lowY = 144;
            const periodPx = 180;
            const highPx = periodPx * (waveDuty / 100);

            // Wave (continuous scrolling)
            p.stroke(101, 21, 232);
            p.strokeWeight(3);
            p.noFill();

            p.beginShape();
            for (let i = -2; i < 6; i++) {
                let x = i * periodPx - (waveOffset % periodPx);
                p.vertex(x, lowY);
                p.vertex(x, highY);
                p.vertex(x + highPx, highY);
                p.vertex(x + highPx, lowY);
            }
            p.endShape();

            // Soft fill
            p.fill(101, 21, 232, 25);
            p.noStroke();
            p.beginShape();
            for (let i = -2; i < 6; i++) {
                let x = i * periodPx - (waveOffset % periodPx);
                p.vertex(x, lowY);
                p.vertex(x, highY);
                p.vertex(x + highPx, highY);
                p.vertex(x + highPx, lowY);
            }
            p.vertex(p.width + 50, lowY);
            p.vertex(-50, lowY);
            p.endShape(p.CLOSE);

            // Interactive cursor
            if (p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height) {
                p.stroke(220, 60, 60);
                p.strokeWeight(1.5);
                p.line(p.mouseX, 0, p.mouseX, p.height);

                // Calculate local phase
                const localX = (p.mouseX + waveOffset) % periodPx;
                const isHigh = localX < highPx;
                const timeInPeriod = (localX / periodPx) * wavePeriod;

                p.noStroke();
                p.fill(isDark ? 255 : 30);
                p.textSize(12);
                p.textAlign(p.LEFT, p.TOP);
                const label = isHigh ? "HIGH" : "LOW";
                const timeStr = formatTime(timeInPeriod);
                p.text(`${label}  ·  ${timeStr}`, p.mouseX + 8, 8);
            }

            if (wavePlaying) {
                waveOffset += 1.8;
            }
        };

        p.mousePressed = () => {
            if (p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height) {
                wavePlaying = !wavePlaying;
            }
        };

        p.windowResized = () => {
            p.resizeCanvas(container.clientWidth, 180);
        };
    });
}


// ===== p5 Cross =====
let crossSketch = null;
let crossVisible = false;

function toggleCross() {
    const container = document.getElementById("cross-container");
    crossVisible = !crossVisible;

    if (crossVisible) {
        container.style.display = "block";
        if (!crossSketch) {
            crossSketch = new p5((p) => {
                p.setup = () => {
                    const canvas = p.createCanvas(window.innerWidth, window.innerHeight);
                    canvas.parent(container);
                };

                p.draw = () => {
                    // Use actual body background color
                    const bg = getComputedStyle(document.body).backgroundColor;
                    p.background(bg);

                    const isDark = document.body.classList.contains("dark-theme") ||
                                   bg.includes("34") || bg.includes("0, 0, 0");
                    p.stroke(isDark ? 255 : 0);
                    p.strokeWeight(4);
                    p.line(0, 0, p.width, p.height);
                    p.line(p.width, 0, 0, p.height);
                };

                p.windowResized = () => {
                    p.resizeCanvas(window.innerWidth, window.innerHeight);
                };
            });
        }
    } else {
        container.style.display = "none";
    }
}


// Background menu
function toggleColors() {
    const menu = document.querySelector("#colorMenu");
    menu.style.display = menu.style.display === "block" ? "none" : "block";
}


function changeBackground(color) {
    document.body.style.backgroundColor = color;
    document.body.classList.toggle("dark-theme", color === "#222222");
    document.querySelector("#colorMenu").style.display = "none";
}

if (typeof module !== "undefined") {
    module.exports = {
        calculateAstable,
        calculateResistances,
        onForwardClick,
        onReverseClick,
        setMode,
        changeBackground,
        toggleColors,
        toggleCross,
        updateWaveform,
        formatTime,
        formatResistance,
    };
}
