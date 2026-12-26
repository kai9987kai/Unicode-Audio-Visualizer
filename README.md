# Unicode Audio Visualizer — Glyphwave

Turn a local track or live microphone input into animated Unicode art. Explore eight scenes, edit the glyphs and colours, then save a still, a text frame or a video.

**[Download Glyphwave.html](https://raw.githubusercontent.com/kai9987kai/Unicode-Audio-Visualizer/main/Glyphwave.html)** · **[Source ZIP](./Glyphwave-Source.zip)** · [Test results](./TESTS.md) · [Previous version](./legacy/index.html)

Save the HTML file to your device, or clone this repository. Open `index.html` in a modern browser and press **Play**. The demo, type, CSS and scripts are embedded. This build runs offline without a package manager. No file upload service, network fonts or analytics are used by the app.

## Start a session

- **Open audio** or drop files onto the page. Multiple files form a queue. The musical list icon opens it. Add files, remove waiting tracks or clear the queue to release files and restore the demo.
- **Microphone** requests permission when pressed. For reliable microphone support, use a secure context such as localhost or HTTPS. Capture goes only to a dedicated analyser. Stop mic releases the stream. It is never sent to the speakers or included in an audio recording.
- **Play** toggles playback. Stop rewinds the track and returns to a visual preview. The snowflake freezes the visual frame without pausing the sound. A frozen frame can be restyled.
- The waveform represents decoded audio. Large files over 25 MB or eight minutes, and files where offline decoding fails, keep a conventional seek bar. Format support depends on the browser.
- **Visuals** changes scene, colours, characters and density. The plus swatch opens a four-stop colour editor. Custom glyphs run from faint to bright and use up to 32 graphemes. Rendering of uncommon characters and emoji depends on installed fonts. Braille is drawn from its dot masks on the canvas.
- **Effects** changes speed, frame limit, mirroring, glow, peak hold, rotation, particles and the Unicode overlay. Motion effects vary by scene. The mirror option doubles the text columns in Flow Field and mirrors the distribution of sound across its surface.
- **Audio** offers FFT sizes 32–8192, log or linear scales, analyser smoothing, a beat threshold, playback rate and output gain. Lower the threshold for more detections. Gain above 1× can clip. The main volume and mute controls only change the speakers. The optional browser volume control changes source level before analysis.
- **Saved** names the current setup. Export JSON saves the current controls, so you can import them on another machine. Presets and the last-used setup are stored locally when allowed. Audio, queue contents and clips are not saved in browser storage. Old theme and preset keys are recognised on the same origin.

## Scenes and exports

The original Bars, Wave, Matrix, Radial and Spectrogram modes are joined by Flow Field, Tunnel and Terrain. Calm, Club, Terminal and Cinema retain the original settings and have coordinated colours. The initial scene is now Flow Field. Preview data is illustrative and never contributes to live measurements.

**Export** lets you inspect, copy or save the current Unicode frame as UTF-8. PNG and video capture the art, including visible glyphs, without controls or meters. Hiding the Unicode overlay leaves the text export available. The camera icon saves a PNG directly. Fullscreen can increase capture resolution. Canvas dimensions are capped at five megapixels.

Recording uses the browser's MediaRecorder and canvas capture, where available. It records up to three minutes at a requested maximum of 30 FPS. The browser chooses the encoding from supported WebM or MP4 options. Recording locks the frame dimensions and stops on pause, source change, track end or tab hiding. Keep the window visible and avoid resizing while recording. Track audio is optional. Microphone mode produces silent video only. Save the clip before closing the app or recording another one.

## Keys

| Key | Action |
| --- | --- |
| Space | Play or pause |
| M | Next visualizer |
| F | Fullscreen |
| T | Toggle theme |
| V | Freeze or resume visuals |
| S | Save PNG |
| L | Loop current track |
| O | Open files |
| R | Shuffle style |
| ? | Help |

Text entry, native controls and open dialogs keep keyboard focus. Keyboard-focused buttons respond to Space normally.

## Analysis and rendering

- RMS uses float samples before output gain. Peak frequency uses a three-bin parabolic interpolation in dB. Short FFT windows lose bass resolution. The peak measures the strongest component and does not identify a musical fundamental.
- 192 bands combine peak and RMS display levels. Narrow bands use interpolation. Bass, mid and treble are relative displays, split at 250 Hz and 4 kHz. They are not calibrated sound pressure measurements.
- The onset detector combines positive spectral flux, low-frequency flux and an RMS rise with an adaptive threshold and a 190 ms refractory period. Tempo estimates use recent consistent intervals. Irregular signals, subdivisions, low frame rates and long gaps can produce missing, half-time or double-time estimates.
- The spectrogram and terrain share a 384-column history. Flow Field projects 51 depth slices and uses a reduced resolution buffer for the glow. The render scheduler accepts either an animation callback or a timer if frames stall, then cancels the other. The FPS display counts computed frames. The browser may present fewer frames.

## Rebuild and verify

The prebuilt HTML is ready to use. To reassemble from this directory with Python 3.9 or later, run the following command.

```sh
python3 build.py
```

The build uses only the Python standard library. It writes identical copies to `index.html`, `Glyphwave.html` and `dist/index.html`. The ZIP preserves the standalone source distribution for this version. Its bundled build script writes to `dist/index.html`. The repository also preserves the original Advanced Studio app and its README in [legacy/](./legacy/).

To serve locally for microphone and UI tests, run the following command, then open [the studio](http://localhost:8080/dist/) or [the browser tests](http://localhost:8080/qa.html).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Use a fresh browser profile or test origin for the test page. It resets the last settings on that origin, plays the demo, tests file selection with a copy of the embedded track and injects a 440 Hz MediaStream. It does not request a real microphone. Press **Run integration tests** and wait for PASS. Reload to repeat. Video checks run only when the browser supports the APIs.

The signal suite uses Node.js with no third-party dependencies. The optional canvas suite uses the development dependency pinned in package.json.

```sh
node test-signal.cjs
npm install
node testframes.cjs
```

See TESTS.md for measured results. SHA256SUMS lists the supplied files.

## Source map

| File | Responsibility |
| --- | --- |
| shell.html and studio.css | Layout, dialogs, responsive styling |
| controls.js | Settings, controls, presets, icon paths |
| signal.js | Level, frequency, onset and tempo estimation |
| modes.js | Seven secondary renderers and history |
| render.js | Flow Field, colour mapping, Unicode grid and canvas composition |
| transport.js | Playback, files, microphone, scheduling and meters |
| actions.js | Exports, recording, keyboard shortcuts and startup |
| drift.mp3 and peaks.json | Original 32-second instrumental demo generated with Sound, with short edge fades, MP3 encoding and precomputed waveform |
| 400Regular.woff and 700Bold.woff | Latin subsets of DM Sans under the SIL Open Font License in FONT-LICENSE.txt |

## Licence and project information

The project uses the [MIT licence](./LICENSE). The bundled DM Sans subsets carry their own [font licence](./FONT-LICENSE.txt).

[Security policy](./SECURITY.md) · [Code of conduct](./CODE_OF_CONDUCT.md)
