const ALGORITHMS = {
    bubble: {
        name: 'Bubble Sort',
        description:
            'Repeatedly steps through the list, compares adjacent elements, and swaps them if they are in the wrong order. Includes an early-exit check when a pass makes no swaps.',
        best: 'O(n)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: true,
    },
    selection: {
        name: 'Selection Sort',
        description:
            'Divides the array into a sorted and unsorted region, repeatedly scanning the unsorted region for the minimum element and swapping it into place.',
        best: 'O(n²)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: false,
    },
    insertion: {
        name: 'Insertion Sort',
        description:
            'Builds the final sorted array one element at a time by taking each key and shifting larger sorted elements to the right until the key fits.',
        best: 'O(n)',
        avg: 'O(n²)',
        worst: 'O(n²)',
        space: 'O(1)',
        stable: true,
    },
    merge: {
        name: 'Merge Sort',
        description:
            'A divide-and-conquer algorithm that recursively splits the array in half, sorts each half, and merges the sorted halves back together in linear time.',
        best: 'O(n log n)',
        avg: 'O(n log n)',
        worst: 'O(n log n)',
        space: 'O(n)',
        stable: true,
    },
    quick: {
        name: 'Quick Sort',
        description:
            'Picks a pivot element and partitions the array into elements smaller and larger than the pivot, recursively sorting each partition in place.',
        best: 'O(n log n)',
        avg: 'O(n log n)',
        worst: 'O(n²)',
        space: 'O(log n)',
        stable: false,
    },
    heap: {
        name: 'Heap Sort',
        description:
            'Builds a max-heap from the input data, then repeatedly extracts the largest element from the root and restores the heap property on the remaining elements.',
        best: 'O(n log n)',
        avg: 'O(n log n)',
        worst: 'O(n log n)',
        space: 'O(1)',
        stable: false,
    },
};

class SortCancelledError extends Error {
    constructor() {
        super('Sort cancelled');
        this.name = 'SortCancelledError';
    }
}

// DOM Elements
const arrayContainer = document.getElementById('array-container');
const algorithmSelect = document.getElementById('algorithm-select');
const distributionSelect = document.getElementById('distribution-select');
const arraySizeInput = document.getElementById('array-size');
const speedInput = document.getElementById('speed');
const sizeValueBadge = document.getElementById('size-value');
const speedValueBadge = document.getElementById('speed-value');

const sortBtn = document.getElementById('sort-btn');
const sortBtnLabel = document.getElementById('sort-btn-label');
const generateBtn = document.getElementById('generate-btn');
const stopBtn = document.getElementById('stop-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const soundToggleBtn = document.getElementById('sound-toggle');

const statusPill = document.getElementById('status-pill');
const statusText = document.getElementById('status-text');

const metricComparisons = document.getElementById('metric-comparisons');
const metricSwaps = document.getElementById('metric-swaps');
const metricAccesses = document.getElementById('metric-accesses');
const metricTime = document.getElementById('metric-time');

const algoNameEl = document.getElementById('algo-name');
const algoStabilityEl = document.getElementById('algo-stability');
const algoDescEl = document.getElementById('algo-description');
const complexityBestEl = document.getElementById('complexity-best');
const complexityAvgEl = document.getElementById('complexity-avg');
const complexityWorstEl = document.getElementById('complexity-worst');
const complexitySpaceEl = document.getElementById('complexity-space');

// State
let array = [];
let initialArraySnapshot = [];
let barElements = [];
let sortedIndices = new Set();

let arraySize = Number(arraySizeInput.value);
let speedSetting = Number(speedInput.value);

let appState = 'idle'; // 'idle' | 'sorting' | 'paused' | 'sorted'
let currentRunId = 0;
let pauseResolver = null;

// Metrics & Timer
let comparisons = 0;
let swaps = 0;
let accesses = 0;
let accumulatedMs = 0;
let timerStartMs = 0;
let timerInterval = null;

// Sound (Web Audio API)
let soundEnabled = false;
let audioCtx = null;

function playTone(value, type = 'compare') {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        const normalized = Math.max(0, Math.min(1, value / 100));
        const freq = 200 + normalized * 680;

        osc.type = type === 'swap' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const duration = Math.min(0.06, Math.max(0.018, getDelayMs() / 1000));
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + duration);
    } catch {
        // Ignore audio errors if blocked by browser policy
    }
}

function getDelayMs() {
    // Exponential curve: 1 -> ~360ms, 50 -> ~46ms, 100 -> 4ms
    const normalized = (100 - speedSetting) / 99;
    return Math.round(4 + Math.pow(normalized, 2.2) * 356);
}

// Theme Management
function initTheme() {
    const saved = localStorage.getItem('sv-theme');
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    const theme = saved || (prefersLight ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('sv-theme', next);
}

// UI State Helpers
function setAppState(nextState) {
    appState = nextState;
    statusPill.setAttribute('data-state', nextState);

    const labels = {
        idle: 'Ready',
        sorting: 'Sorting...',
        paused: 'Paused',
        sorted: 'Sorted',
    };
    statusText.textContent = labels[nextState];

    const isRunning = nextState === 'sorting' || nextState === 'paused';
    algorithmSelect.disabled = isRunning;
    distributionSelect.disabled = isRunning;
    arraySizeInput.disabled = isRunning;
    stopBtn.disabled = !isRunning;

    const iconEl = sortBtn.querySelector('.btn-icon');
    if (nextState === 'sorting') {
        sortBtnLabel.textContent = 'Pause';
        iconEl.innerHTML = '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>';
    } else if (nextState === 'paused') {
        sortBtnLabel.textContent = 'Resume';
        iconEl.innerHTML = '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
    } else {
        sortBtnLabel.textContent = 'Sort';
        iconEl.innerHTML = '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
    }
}

function updateAlgorithmInfo() {
    const info = ALGORITHMS[algorithmSelect.value];
    if (!info) return;

    algoNameEl.textContent = info.name;
    algoDescEl.textContent = info.description;
    complexityBestEl.textContent = info.best;
    complexityAvgEl.textContent = info.avg;
    complexityWorstEl.textContent = info.worst;
    complexitySpaceEl.textContent = info.space;

    algoStabilityEl.textContent = info.stable ? 'Stable' : 'Unstable';
    algoStabilityEl.classList.toggle('stable', info.stable);
}

function resetMetrics() {
    comparisons = 0;
    swaps = 0;
    accesses = 0;
    accumulatedMs = 0;
    stopTimer();
    renderMetrics();
    metricTime.textContent = '0.00s';
}

function renderMetrics() {
    metricComparisons.textContent = comparisons.toLocaleString();
    metricSwaps.textContent = swaps.toLocaleString();
    metricAccesses.textContent = accesses.toLocaleString();
}

function startTimer() {
    timerStartMs = performance.now();
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const total = accumulatedMs + (performance.now() - timerStartMs);
        metricTime.textContent = `${(total / 1000).toFixed(2)}s`;
    }, 50);
}

function pauseTimer() {
    if (timerInterval) {
        accumulatedMs += performance.now() - timerStartMs;
        clearInterval(timerInterval);
        timerInterval = null;
        metricTime.textContent = `${(accumulatedMs / 1000).toFixed(2)}s`;
    }
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
}

// Array Generation & Rendering
function generateArrayValues(size, distribution) {
    const values = [];

    if (distribution === 'reversed') {
        for (let i = 0; i < size; i++) {
            const val = Math.round(100 - (i / Math.max(1, size - 1)) * 92);
            values.push(Math.max(6, val));
        }
        return values;
    }

    if (distribution === 'nearly-sorted') {
        for (let i = 0; i < size; i++) {
            const val = Math.round(8 + (i / Math.max(1, size - 1)) * 92);
            values.push(val);
        }
        const swapCount = Math.max(2, Math.floor(size * 0.12));
        for (let s = 0; s < swapCount; s++) {
            const a = Math.floor(Math.random() * size);
            const offset = Math.floor(Math.random() * 5) - 2;
            const b = Math.max(0, Math.min(size - 1, a + offset));
            [values[a], values[b]] = [values[b], values[a]];
        }
        return values;
    }

    if (distribution === 'few-unique') {
        const buckets = [16, 32, 48, 64, 80, 96];
        for (let i = 0; i < size; i++) {
            values.push(buckets[Math.floor(Math.random() * buckets.length)]);
        }
        return values;
    }

    // Default: random
    for (let i = 0; i < size; i++) {
        values.push(Math.floor(Math.random() * 94) + 6);
    }
    return values;
}

function buildBars() {
    arrayContainer.innerHTML = '';
    barElements = [];

    arrayContainer.classList.toggle('show-values', array.length <= 26);
    arrayContainer.classList.toggle('dense', array.length > 55 && array.length <= 90);
    arrayContainer.classList.toggle('ultra-dense', array.length > 90);

    const fragment = document.createDocumentFragment();
    array.forEach((value) => {
        const bar = document.createElement('div');
        bar.className = 'bar';
        bar.style.height = `${value}%`;

        const label = document.createElement('span');
        label.className = 'bar-label';
        label.textContent = value;
        bar.appendChild(label);

        barElements.push(bar);
        fragment.appendChild(bar);
    });
    arrayContainer.appendChild(fragment);
}

function updateBarVisuals({ comparing = [], swapping = [], pivot = [] } = {}) {
    const compareSet = new Set(comparing);
    const swapSet = new Set(swapping);
    const pivotSet = new Set(pivot);

    for (let i = 0; i < barElements.length; i++) {
        const bar = barElements[i];
        const value = array[i];
        bar.style.height = `${value}%`;
        bar.firstChild.textContent = value;

        bar.classList.remove('comparing', 'swapping', 'pivot', 'sorted');

        if (swapSet.has(i)) {
            bar.classList.add('swapping');
        } else if (compareSet.has(i)) {
            bar.classList.add('comparing');
        } else if (pivotSet.has(i)) {
            bar.classList.add('pivot');
        } else if (sortedIndices.has(i)) {
            bar.classList.add('sorted');
        }
    }
}

function generateArray() {
    cancelCurrentRun();
    array = generateArrayValues(arraySize, distributionSelect.value);
    initialArraySnapshot = [...array];
    sortedIndices.clear();
    resetMetrics();
    buildBars();
    setAppState('idle');
}

function stopAndReset() {
    cancelCurrentRun();
    array = [...initialArraySnapshot];
    sortedIndices.clear();
    resetMetrics();
    updateBarVisuals();
    setAppState('idle');
}

function cancelCurrentRun() {
    currentRunId++;
    if (pauseResolver) {
        const resolve = pauseResolver;
        pauseResolver = null;
        resolve();
    }
    stopTimer();
}

// Async Step Control (Cancellation & Pause-aware)
async function stepPause(runId, customDelayMs = null) {
    if (runId !== currentRunId) {
        throw new SortCancelledError();
    }

    if (appState === 'paused') {
        await new Promise((resolve) => {
            pauseResolver = resolve;
        });
        if (runId !== currentRunId) {
            throw new SortCancelledError();
        }
    }

    const delay = customDelayMs !== null ? customDelayMs : getDelayMs();
    await new Promise((resolve) => setTimeout(resolve, delay));

    if (runId !== currentRunId) {
        throw new SortCancelledError();
    }

    if (appState === 'paused') {
        await new Promise((resolve) => {
            pauseResolver = resolve;
        });
        if (runId !== currentRunId) {
            throw new SortCancelledError();
        }
    }
}

// Celebratory completion sweep
async function finishSweep(runId) {
    const stepDelay = Math.max(6, Math.min(22, Math.round(700 / array.length)));
    for (let i = 0; i < array.length; i++) {
        sortedIndices.add(i);
        updateBarVisuals();
        playTone(array[i], 'compare');
        await stepPause(runId, stepDelay);
    }
}

// Sorting Algorithms
async function bubbleSort(runId) {
    const n = array.length;
    for (let i = 0; i < n; i++) {
        let swapped = false;
        for (let j = 0; j < n - i - 1; j++) {
            comparisons++;
            accesses += 2;
            renderMetrics();
            updateBarVisuals({ comparing: [j, j + 1] });
            playTone(array[j], 'compare');
            await stepPause(runId);

            if (array[j] > array[j + 1]) {
                [array[j], array[j + 1]] = [array[j + 1], array[j]];
                swaps++;
                accesses += 4;
                swapped = true;
                renderMetrics();
                updateBarVisuals({ swapping: [j, j + 1] });
                playTone(array[j + 1], 'swap');
                await stepPause(runId);
            }
        }
        sortedIndices.add(n - i - 1);
        updateBarVisuals();

        if (!swapped) {
            for (let k = 0; k < n - i - 1; k++) {
                sortedIndices.add(k);
            }
            break;
        }
    }
}

async function selectionSort(runId) {
    const n = array.length;
    for (let i = 0; i < n; i++) {
        let minIdx = i;
        for (let j = i + 1; j < n; j++) {
            comparisons++;
            accesses += 2;
            renderMetrics();
            updateBarVisuals({ comparing: [j], pivot: [minIdx] });
            playTone(array[j], 'compare');
            await stepPause(runId);

            if (array[j] < array[minIdx]) {
                minIdx = j;
                updateBarVisuals({ pivot: [minIdx] });
            }
        }

        if (minIdx !== i) {
            [array[i], array[minIdx]] = [array[minIdx], array[i]];
            swaps++;
            accesses += 4;
            renderMetrics();
            updateBarVisuals({ swapping: [i, minIdx] });
            playTone(array[i], 'swap');
            await stepPause(runId);
        }

        sortedIndices.add(i);
        updateBarVisuals();
    }
}

async function insertionSort(runId) {
    const n = array.length;
    sortedIndices.add(0);
    updateBarVisuals();

    for (let i = 1; i < n; i++) {
        const key = array[i];
        accesses++;
        let j = i - 1;

        updateBarVisuals({ pivot: [i] });
        playTone(key, 'compare');
        await stepPause(runId);

        while (j >= 0) {
            comparisons++;
            accesses++;
            renderMetrics();
            updateBarVisuals({ comparing: [j], pivot: [j + 1] });
            await stepPause(runId);

            if (array[j] > key) {
                array[j + 1] = array[j];
                swaps++;
                accesses += 2;
                renderMetrics();
                updateBarVisuals({ swapping: [j, j + 1] });
                playTone(array[j + 1], 'swap');
                await stepPause(runId);
                j--;
            } else {
                break;
            }
        }

        array[j + 1] = key;
        swaps++;
        accesses++;
        renderMetrics();

        for (let k = 0; k <= i; k++) {
            sortedIndices.add(k);
        }
        updateBarVisuals({ pivot: [j + 1] });
        await stepPause(runId);
    }
}

async function merge(left, mid, right, runId) {
    const leftArr = array.slice(left, mid + 1);
    const rightArr = array.slice(mid + 1, right + 1);
    accesses += right - left + 1;

    let i = 0;
    let j = 0;
    let k = left;

    while (i < leftArr.length && j < rightArr.length) {
        comparisons++;
        accesses += 2;
        renderMetrics();
        updateBarVisuals({ comparing: [left + i, mid + 1 + j] });
        playTone(leftArr[i], 'compare');
        await stepPause(runId);

        if (leftArr[i] <= rightArr[j]) {
            array[k] = leftArr[i];
            i++;
        } else {
            array[k] = rightArr[j];
            j++;
        }
        swaps++;
        accesses++;
        renderMetrics();
        updateBarVisuals({ swapping: [k] });
        playTone(array[k], 'swap');
        await stepPause(runId);
        k++;
    }

    while (i < leftArr.length) {
        array[k] = leftArr[i];
        swaps++;
        accesses += 2;
        renderMetrics();
        updateBarVisuals({ swapping: [k] });
        playTone(array[k], 'swap');
        await stepPause(runId);
        i++;
        k++;
    }

    while (j < rightArr.length) {
        array[k] = rightArr[j];
        swaps++;
        accesses += 2;
        renderMetrics();
        updateBarVisuals({ swapping: [k] });
        playTone(array[k], 'swap');
        await stepPause(runId);
        j++;
        k++;
    }

    if (left === 0 && right === array.length - 1) {
        for (let idx = left; idx <= right; idx++) {
            sortedIndices.add(idx);
        }
    }
}

async function mergeSort(left, right, runId) {
    if (left >= right) return;
    const mid = Math.floor((left + right) / 2);
    await mergeSort(left, mid, runId);
    await mergeSort(mid + 1, right, runId);
    await merge(left, mid, right, runId);
}

async function partition(low, high, runId) {
    const pivotVal = array[high];
    accesses++;
    let i = low - 1;

    for (let j = low; j < high; j++) {
        comparisons++;
        accesses++;
        renderMetrics();
        updateBarVisuals({ comparing: [j], pivot: [high] });
        playTone(array[j], 'compare');
        await stepPause(runId);

        if (array[j] < pivotVal) {
            i++;
            if (i !== j) {
                [array[i], array[j]] = [array[j], array[i]];
                swaps++;
                accesses += 4;
                renderMetrics();
                updateBarVisuals({ swapping: [i, j], pivot: [high] });
                playTone(array[i], 'swap');
                await stepPause(runId);
            }
        }
    }

    if (i + 1 !== high) {
        [array[i + 1], array[high]] = [array[high], array[i + 1]];
        swaps++;
        accesses += 4;
        renderMetrics();
        updateBarVisuals({ swapping: [i + 1, high] });
        playTone(array[i + 1], 'swap');
        await stepPause(runId);
    }

    sortedIndices.add(i + 1);
    updateBarVisuals();
    return i + 1;
}

async function quickSort(low, high, runId) {
    if (low < high) {
        const pi = await partition(low, high, runId);
        await quickSort(low, pi - 1, runId);
        await quickSort(pi + 1, high, runId);
    } else if (low === high && low >= 0 && low < array.length) {
        sortedIndices.add(low);
        updateBarVisuals();
    }
}

async function heapify(n, rootIdx, runId) {
    let largest = rootIdx;
    const left = 2 * rootIdx + 1;
    const right = 2 * rootIdx + 2;

    if (left < n) {
        comparisons++;
        accesses += 2;
        renderMetrics();
        updateBarVisuals({ comparing: [left], pivot: [largest] });
        playTone(array[left], 'compare');
        await stepPause(runId);
        if (array[left] > array[largest]) {
            largest = left;
        }
    }

    if (right < n) {
        comparisons++;
        accesses += 2;
        renderMetrics();
        updateBarVisuals({ comparing: [right], pivot: [largest] });
        playTone(array[right], 'compare');
        await stepPause(runId);
        if (array[right] > array[largest]) {
            largest = right;
        }
    }

    if (largest !== rootIdx) {
        [array[rootIdx], array[largest]] = [array[largest], array[rootIdx]];
        swaps++;
        accesses += 4;
        renderMetrics();
        updateBarVisuals({ swapping: [rootIdx, largest] });
        playTone(array[rootIdx], 'swap');
        await stepPause(runId);
        await heapify(n, largest, runId);
    }
}

async function heapSort(runId) {
    const n = array.length;

    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
        await heapify(n, i, runId);
    }

    for (let i = n - 1; i > 0; i--) {
        [array[0], array[i]] = [array[i], array[0]];
        swaps++;
        accesses += 4;
        renderMetrics();
        updateBarVisuals({ swapping: [0, i] });
        playTone(array[i], 'swap');
        await stepPause(runId);

        sortedIndices.add(i);
        updateBarVisuals();

        await heapify(i, 0, runId);
    }

    sortedIndices.add(0);
    updateBarVisuals();
}

// Primary Sort / Pause / Resume Controller
async function handleSortAction() {
    if (appState === 'sorting') {
        pauseTimer();
        setAppState('paused');
        return;
    }

    if (appState === 'paused') {
        setAppState('sorting');
        startTimer();
        if (pauseResolver) {
            const resolve = pauseResolver;
            pauseResolver = null;
            resolve();
        }
        return;
    }

    // If already sorted, regenerate a fresh array first so clicking Sort always works
    if (appState === 'sorted') {
        generateArray();
    }

    const runId = ++currentRunId;
    sortedIndices.clear();
    resetMetrics();
    initialArraySnapshot = [...array];
    setAppState('sorting');
    startTimer();

    try {
        switch (algorithmSelect.value) {
            case 'bubble':
                await bubbleSort(runId);
                break;
            case 'selection':
                await selectionSort(runId);
                break;
            case 'insertion':
                await insertionSort(runId);
                break;
            case 'merge':
                await mergeSort(0, array.length - 1, runId);
                break;
            case 'quick':
                await quickSort(0, array.length - 1, runId);
                break;
            case 'heap':
                await heapSort(runId);
                break;
            default:
                break;
        }

        if (runId !== currentRunId) return;

        pauseTimer();
        await finishSweep(runId);
        if (runId !== currentRunId) return;

        setAppState('sorted');
    } catch (err) {
        if (!(err instanceof SortCancelledError)) {
            console.error(err);
            stopTimer();
            setAppState('idle');
        }
    }
}

// Event Listeners
sortBtn.addEventListener('click', handleSortAction);
generateBtn.addEventListener('click', generateArray);
stopBtn.addEventListener('click', stopAndReset);
themeToggleBtn.addEventListener('click', toggleTheme);

soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
});

algorithmSelect.addEventListener('change', updateAlgorithmInfo);
distributionSelect.addEventListener('change', generateArray);

arraySizeInput.addEventListener('input', (e) => {
    arraySize = Number(e.target.value);
    sizeValueBadge.textContent = arraySize;
    generateArray();
});

speedInput.addEventListener('input', (e) => {
    speedSetting = Number(e.target.value);
    speedValueBadge.textContent = `${speedSetting}%`;
});

document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') {
        e.preventDefault();
        handleSortAction();
    } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        generateArray();
    }
});

// Initialize
initTheme();
updateAlgorithmInfo();
generateArray();
