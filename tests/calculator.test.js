const test = require("node:test");
const assert = require("node:assert/strict");
const {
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
} = require("../script.js");

const originalDocument = global.document;
const originalSetTimeout = global.setTimeout;
const originalP5 = global.p5;
const originalWindow = global.window;
const originalGetComputedStyle = global.getComputedStyle;

function installDocument(values = {}, ids = {}) {
    const elements = new Map();
    const getElement = (selector) => {
        if (!elements.has(selector)) {
            elements.set(selector, {
                value: values[selector] ?? "",
                textContent: "",
                style: {},
                classes: new Set(),
                classList: {
                    add(name) { this.element.classes.add(name); },
                    remove(name) { this.element.classes.delete(name); },
                    toggle(name, force) {
                        if (force) this.element.classes.add(name);
                        else this.element.classes.delete(name);
                    },
                    contains(name) { return this.element.classes.has(name); },
                    element: null,
                },
            });
            elements.get(selector).classList.element = elements.get(selector);
        }
        return elements.get(selector);
    };

    const bodyClasses = new Set();
    global.document = {
        body: {
            style: {},
            classList: {
                toggle(name, force) {
                    if (force) bodyClasses.add(name);
                    else bodyClasses.delete(name);
                },
                contains: (name) => bodyClasses.has(name),
            },
        },
        querySelector: getElement,
        getElementById: (id) => ids[id] ?? null,
    };
    global.setTimeout = (callback) => { callback(); return 0; };
    return getElement;
}

test.afterEach(() => {
    global.document = originalDocument;
    global.setTimeout = originalSetTimeout;
    global.p5 = originalP5;
    global.window = originalWindow;
    global.getComputedStyle = originalGetComputedStyle;
});

test("forward calculation uses the NE555 ln(2) timing model", () => {
    const result = calculateAstable(10_000, 6_000, 100e-9);

    assert.ok(Math.abs(result.frequency - 655.770473) < 0.001);
    assert.ok(Math.abs(result.dutyCycle - 72.727273) < 1e-6);
});

test("reverse calculation round-trips frequency and duty cycle", () => {
    const target = { frequency: 587, dutyCycle: 60, capacitance: 100e-9 };
    const resistors = calculateResistances(target.frequency, target.dutyCycle, target.capacitance);
    const result = calculateAstable(resistors.ra, resistors.rb, target.capacitance);

    assert.ok(Math.abs(result.frequency - target.frequency) / target.frequency < 1e-12);
    assert.ok(Math.abs(result.dutyCycle - target.dutyCycle) < 1e-12);
});

test("reverse calculation rejects the 50% and 100% boundaries", () => {
    assert.throws(() => calculateResistances(587, 50, 100e-9), /50% and 100%/);
    assert.throws(() => calculateResistances(587, 100, 100e-9), /50% and 100%/);
});

test("calculations reject nonpositive and nonfinite inputs", () => {
    assert.throws(() => calculateAstable(0, 1000, 1e-6), /positive finite/);
    assert.throws(() => calculateResistances(Infinity, 60, 1e-6), /positive finite/);
});

test("forward form converts units and shows frequency and duty cycle", () => {
    const get = installDocument({
        "#ra": "10", "#ra-unit": "1000", "#rb": "6", "#rb-unit": "1000",
        "#c": "100", "#c-unit": "1e-9",
    });

    onForwardClick({ preventDefault() {} });

    assert.equal(get("#result1").textContent, "655.77 Hz");
    assert.equal(get("#result2").textContent, "72.73%");
    assert.equal(get("#results").style.display, "block");
});

test("forward form automatically formats kHz and MHz results", () => {
    let get = installDocument({
        "#ra": "1000", "#ra-unit": "1", "#rb": "500", "#rb-unit": "1",
        "#c": "100", "#c-unit": "1e-9",
    });
    onForwardClick({ preventDefault() {} });
    assert.match(get("#result1").textContent, /kHz$/);

    get = installDocument({
        "#ra": "10", "#ra-unit": "1", "#rb": "5", "#rb-unit": "1",
        "#c": "10", "#c-unit": "1e-9",
    });
    onForwardClick({ preventDefault() {} });
    assert.match(get("#result1").textContent, /MHz$/);
});

test("empty forward form reports validation feedback", () => {
    const get = installDocument();

    onForwardClick({ preventDefault() {} });

    assert.match(get("#error").textContent, /valid positive values/);
    assert.equal(get("#results").style.display, "none");
});

test("reverse form converts kHz and calculates positive resistors", () => {
    const get = installDocument({
        "#f": "0.587", "#f-unit": "1000", "#d": "60",
        "#c-rev": "100", "#c-rev-unit": "1e-9",
    });

    onReverseClick({ preventDefault() {} });

    assert.equal(get("#result1-label").textContent, "Ra");
    assert.equal(get("#result2-label").textContent, "Rb");
    assert.match(get("#result1").textContent, /Ω/);
    assert.match(get("#result2").textContent, /Ω/);
    assert.equal(get("#results").style.display, "block");
});

test("reverse form reports the strict duty-cycle bounds", () => {
    const get = installDocument({
        "#f": "587", "#f-unit": "1", "#d": "50",
        "#c-rev": "100", "#c-rev-unit": "1e-9",
    });

    onReverseClick({ preventDefault() {} });

    assert.match(get("#error").textContent, /greater than 50% and less than 100%/);
    assert.equal(get("#results").style.display, "none");
});

test("mode switch updates visible form and active button", () => {
    const get = installDocument();

    setMode("reverse");

    assert.equal(get("#forward-form").style.display, "none");
    assert.equal(get("#reverse-form").style.display, "block");
    assert.equal(get("#btn-reverse").classList.contains("active"), true);
    assert.equal(get("#btn-forward").classList.contains("active"), false);

    setMode("forward");
    assert.equal(get("#forward-form").style.display, "block");
    assert.equal(get("#reverse-form").style.display, "none");
    assert.equal(get("#btn-forward").classList.contains("active"), true);
});

test("background theme updates the body and closes the palette", () => {
    const get = installDocument();
    const classes = new Set();
    global.document.body.classList = {
        toggle(name, enabled) {
            if (enabled) classes.add(name);
            else classes.delete(name);
        },
    };

    changeBackground("#222222");

    assert.equal(global.document.body.style.backgroundColor, "#222222");
    assert.equal(classes.has("dark-theme"), true);
    assert.equal(get("#colorMenu").style.display, "none");

    changeBackground("white");
    assert.equal(classes.has("dark-theme"), false);
    toggleColors();
    assert.equal(get("#colorMenu").style.display, "block");
    toggleColors();
    assert.equal(get("#colorMenu").style.display, "none");
});

test("format helpers select compact units", () => {
    assert.equal(formatTime(2), "2.00 s");
    assert.equal(formatTime(0.002), "2.00 ms");
    assert.equal(formatTime(0.000002), "2.00 µs");
    assert.equal(formatTime(2e-9), "2.00 ns");
    assert.equal(formatResistance(2e6), "2.00 MΩ");
    assert.equal(formatResistance(2e3), "2.00 kΩ");
    assert.equal(formatResistance(2), "2.00 Ω");
});

test("forward form rejects calculations that overflow", () => {
    const get = installDocument({
        "#ra": "1e308", "#ra-unit": "1", "#rb": "1e308", "#rb-unit": "1",
        "#c": "1", "#c-unit": "1",
    });

    onForwardClick({ preventDefault() {} });

    assert.match(get("#error").textContent, /outside the supported range/);
});

test("reverse form reports unrepresentable resistors and periods", () => {
    let get = installDocument({
        "#f": "1e-300", "#f-unit": "1", "#d": "60",
        "#c-rev": "1e-300", "#c-rev-unit": "1",
    });
    onReverseClick({ preventDefault() {} });
    assert.match(get("#error").textContent, /outside the supported range/);

    get = installDocument({
        "#f": "1e-320", "#f-unit": "1", "#d": "60",
        "#c-rev": "1e100", "#c-rev-unit": "1",
    });
    onReverseClick({ preventDefault() {} });
    assert.match(get("#error").textContent, /outside the supported range/);
});

test("waveform draws, pauses, resumes, and resizes", () => {
    const container = { clientWidth: 480 };
    installDocument({}, { "waveform-canvas": container });
    const calls = [];
    let sketchInstance;
    global.p5 = function (sketch) {
        const p = {
            width: 480, height: 180, mouseX: 40, mouseY: 40,
            CLOSE: "close", LEFT: "left", TOP: "top",
            createCanvas(width, height) {
                this.width = width;
                this.height = height;
                return { parent() {} };
            },
            frameRate() {}, resizeCanvas(width, height) { this.width = width; this.height = height; },
            loop() { calls.push("loop"); }, background() {}, stroke() {}, strokeWeight() {},
            line() {}, noFill() {}, fill() {}, noStroke() {}, beginShape() {}, vertex() {},
            endShape() {}, textSize() {}, textAlign() {}, text() { calls.push("cursor"); },
        };
        sketch(p);
        p.setup();
        sketchInstance = p;
        return p;
    };

    updateWaveform(60, 1 / 587);
    sketchInstance.draw();
    assert.ok(calls.includes("cursor"));
    sketchInstance.mousePressed();
    container.clientWidth = 320;
    updateWaveform(70, 0.002);
    assert.ok(calls.includes("loop"));
    sketchInstance.windowResized();
    assert.equal(sketchInstance.width, 320);
    sketchInstance.mouseX = -1;
    sketchInstance.mousePressed();
    sketchInstance.draw();
});

test("cross overlay opens, draws, resizes, and closes", () => {
    const container = { style: {} };
    installDocument({}, { "cross-container": container });
    global.window = { innerWidth: 800, innerHeight: 600 };
    global.getComputedStyle = () => ({ backgroundColor: "rgb(34, 34, 34)" });
    let sketchInstance;
    global.p5 = function (sketch) {
        const p = {
            width: 800, height: 600, background() {}, stroke() {}, strokeWeight() {}, line() {},
            createCanvas(width, height) {
                this.width = width;
                this.height = height;
                return { parent() {} };
            },
            resizeCanvas(width, height) { this.width = width; this.height = height; },
        };
        sketch(p);
        p.setup();
        sketchInstance = p;
        return p;
    };

    toggleCross();
    assert.equal(container.style.display, "block");
    sketchInstance.draw();
    sketchInstance.windowResized();
    assert.equal(sketchInstance.width, 800);
    toggleCross();
    assert.equal(container.style.display, "none");
});
