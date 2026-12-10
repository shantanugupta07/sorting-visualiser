# Sorting Visualizer

An interactive, dependency-free web application built with HTML, CSS, and JavaScript to visualize classic sorting algorithms in real time.

## Live Demo

Check out the live demo on GitHub Pages: [https://shantanugupta07.github.io/sorting-visualiser/](https://shantanugupta07.github.io/sorting-visualiser/)

## Features

- **6 Sorting Algorithms**:
  - Bubble Sort (with early-exit optimization)
  - Selection Sort
  - Insertion Sort
  - Merge Sort
  - Quick Sort
  - Heap Sort
- **Interactive Controls**:
  - Live **Speed** adjustment (even mid-sort)
  - Customizable **Array Size** (10–120 bars, with value labels on smaller arrays)
  - **Array Distributions**: Random, Nearly Sorted, Reversed, and Few Unique
  - **Play / Pause / Resume** and **Stop / Reset** controls
  - Keyboard shortcuts: `Space` (Start/Pause) and `R` (New Array)
- **Live Telemetry & Reference**:
  - Real-time Comparisons, Swaps/Writes, Array Accesses, and Elapsed Time
  - Time & Space Complexity + Stability badge for each algorithm
- **Modern UI**:
  - Responsive Dark & Light themes with persistence
  - Color-coded bar states with legend
  - Optional Web Audio API sound effects

## Technologies Used

- **HTML5**: Semantic layout and accessible controls
- **CSS3**: Custom properties, responsive CSS Grid/Flexbox, and smooth animations
- **Vanilla JavaScript**: Async/await sorting engine with clean cancellation, pause/resume, and Web Audio API tones

## How to Run Locally

1. **Clone the repository**:
   ```bash
   git clone https://github.com/shantanugupta07/sorting-visualiser.git
   cd sorting-visualiser
   ```
2. **Open `index.html`** directly in your browser, or run a local static server:
   ```bash
   python3 -m http.server 8000
   ```
   Then open `http://localhost:8000`.
