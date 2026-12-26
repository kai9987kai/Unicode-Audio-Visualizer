# Validation record

Tested on 26 December 2026. These are checks of this build. They do not guarantee compatibility with every device or codec.

## Chromium

The integration page passed using the standalone HTML served from a local static preview. The following checks were run.

- Embedded MP3 playback, non-zero RMS, mute without losing analysis, freeze while audio advances, pause, resume and rewind.
- Loading two local File objects through the file input with the embedded demo bytes, literal display of a filename containing angle brackets, queue access, looping, seeking and clearing the queue.
- Eight distinct canvas samples with non-empty Unicode, four original presets, FFT bounds, PNG encoding, custom glyphs, mirror width, theme switching, named preset save and restore, and bounded JSON import.
- A synthetic 440 Hz microphone stream produced a 440 Hz peak. The UI disabled microphone audio recording. Both stop and late permission cancellation released the tracks.
- Recorded video decoded at 542 × 485 in the test frame. Reopening Export retained the last clip. A separate manual run produced a four-second WebM preview. PNG and TXT download events completed. Fullscreen entry and exit worked. Phone-width and small-laptop layouts were visually checked at 390 and 880 CSS pixels using embedded browser frames.

The final studio FPS readout showed 23 at full preview width and 30 in the test frame during sampled playback in the cloud browser. These are rendering observations, not sustained GPU display benchmarks. The test browser sometimes delayed native animation callbacks by around a second during audio playback. The timer fallback continued to render. Recording quality and throughput depend on the browser and device.

## Node

The log in test-output.txt is from executing the bundled scripts. The signal suite covers 9 FFT sizes, 4 sample rates, 2 frequency scales, stable tone and silence checks, and synthetic pulse sequences. All six synthetic tempo estimates were within 1 BPM. The optional renderer suite exercised 8 modes at two sizes with three sets of parameters each, checking non-empty text and stable pixels on a repeated frozen draw.

## Remaining manual checks

Physical microphone input and permissions, real-touch mobile browsers, Safari, Firefox, other file codecs, three-minute capture, MP4 fallback and end-to-end audio/video sync were not verified. The test recording was decoded as video. Its audio was not independently measured. Tempo detection on real music is heuristic.
