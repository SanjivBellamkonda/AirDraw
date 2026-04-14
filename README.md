# 🎨 AirDrawer

AirDrawer is a futuristic, AI-powered web application that lets you sketch, paint, and create digital art completely hands-free. Using computer vision and your device's webcam, AirDrawer tracks your hand movements and hand gestures in real-time to control a digital canvas. 

Ditch the mouse and drawing tablet—just wave your hands!

## ✨ Features

- **🦾 AI Hand Tracking:** Powered by Google's MediaPipe Hands, delivering high-speed, high-accuracy finger tracking.
- **✨ Neon Synthwave UI:** A beautiful, glassmorphic, and dynamic interface customized for the best creative experience.
- **🖐 Gesture Controls:** Seamlessly switch between tools just by changing your hand shape!
  - **Index Finger Up:** Start drawing!
  - **Fist:** Swap to the Eraser tool.
  - **Thumbs Up:** Undo the last stroke.
  - **Three Fingers:** Toggle tracking on or off.
  - **Open Hand:** Hold to clear the entire canvas.
- **🎨 Advanced Brushes:** Features standard pens, neon-glow brushes, spray paint, and highlighters.
- **🌈 Custom Colors:** An 8-color preset palette plus a beautiful solid-rainbow custom color picker to grab any hex code.
- **📊 Floating Telemetry:** A completely draggable live-status widget that monitors your gesture states, performance FPS, and confidence metrics.

## 🚀 Getting Started

Ensure you have [Node.js](https://nodejs.org/) installed on your computer.

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Run the Development Server:**
   ```bash
   npm run dev
   ```

3. **Open AirDrawer:**
   Open your browser and navigate to `http://localhost:5173`. 
   
   ⚠️ **IMPORTANT:** Your browser will prompt you for **Camera Permissions**. You *must* click **Allow** so the AI can track your hands. If the screen's Floating Tracker shows `FPS 0`, your browser has blocked camera access!

## 🛠 Built With

- **Vite:** Next-generation frontend tooling for ultra-fast reloading.
- **Vanilla JS:** Lightweight, zero-dependency core logic handling the UI and drawing math.
- **MediaPipe Hands:** State-of-the-art machine learning model for determining hand landmarks.
- **Lucide Icons:** Beautiful SVG iconography.
