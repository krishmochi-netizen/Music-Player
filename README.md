# AuraWave — Modern Music Player Web Application

A responsive, modern music streaming interface built with **HTML5**, **CSS3**, and **Vanilla JavaScript** using the **HTML5 Audio API** and **LocalStorage**. Inspired by Spotify and Apple Music, AuraWave pairs glassmorphic dark and light themes with purple-indigo-blue gradient accents, an animated canvas music visualizer, and a complete set of playback, playlist, and keyboard controls—with zero external frameworks or dependencies.

## Project Structure

```text
Music Player using JavaScript/
├── index.html               # Semantic HTML5 application layout
├── style.css                # Responsive CSS3 styling, animations, dark & light themes
├── script.js                # Vanilla JS audio engine, state management & LocalStorage
├── assets/
│   ├── images/              # Custom SVG album artwork & default fallback cover
│   └── music/               # Royalty-free synthesized WAV audio tracks
└── README.md                # Project documentation and setup guide
```

## Key Features

- **Playback Controls**: Play, Pause, Play/Pause toggle, Next, Previous (smart restart if > 3s elapsed), Restart current song, and automatic track progression.
- **Interactive Progress Bar**: Continuous progress updates, click-and-drag seeking (`pointerdown`/`pointermove`/`pointerup`), keyboard slider support, and formatted current/total time (`m:ss`).
- **Volume & Mute**: Synchronized volume slider, percentage display, mute/unmute toggle, and dynamic volume icons.
- **Playlist & Library Views**:
  - **All Songs**, **Favorites**, and **Recently Played** views.
  - Real-time search across song titles, artists, and albums.
  - Active track highlighting with animated equalizer bars.
- **Playback Modes**: Shuffle mode, Repeat modes (`Off`, `Repeat All`, `Repeat One`), and an **Autoplay** on/off toggle (wrapping smoothly from the last track back to the first).
- **Theme & Preferences Persistence**: Saves theme (`dark`/`light`), volume, mute state, autoplay, shuffle, repeat mode, favorite songs, and recently played history in `LocalStorage`.
- **Music Visualizer**: Smooth 60fps HTML5 `<canvas>` gradient bar visualizer and pulsing album artwork aura.
- **Error Handling & Security**: Validates audio URLs, uses `textContent` and DOM element builders instead of unsafe `innerHTML`, handles missing metadata, and displays a friendly error banner with skip/dismiss actions if a track cannot be played.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause |
| `Right Arrow` | Next Song |
| `Left Arrow` | Previous Song |
| `Up Arrow` | Increase Volume (+5%) |
| `Down Arrow` | Decrease Volume (-5%) |
| `Esc` | Close Modals / Mobile Menu |

## Setup & Running Locally

No build step or package installation is required.

1. **Direct Open**: Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari).
2. **Local Development Server (Recommended)**:
   ```bash
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080` in your browser.
