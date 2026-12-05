# Resource sources and licenses

- Three.js 0.180.0: MIT; `Three-LICENSE.txt`; source package from npm `three@0.180.0`.
- MediaPipe Tasks Vision 0.10.22-rc.20250304: Apache-2.0; `MediaPipe-LICENSE.txt`; WASM and JS copied from the same official npm package, never mixed with another version.
- Official Hand Landmarker float16 revision 1 `.task`: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task ; MediaPipe Apache-2.0 license and upstream model documentation apply.
- OpenCV.js 4.10.0 official embedded-WASM build: https://docs.opencv.org/4.10.0/opencv.js ; Apache-2.0; `OpenCV-LICENSE.txt`. Upstream includes its own compiled third-party components/notices.

Exact bytes and SHA256 are recorded in `assets.json`. `scripts/assets.mjs` records sources and hashes; `scripts/check-assets.mjs` verifies both public and dist. Build-time npm dependencies and integrity pins are in package-lock.json; runtime does not fetch from a CDN. The npm bootstrap tool is local-only and is not part of the browser bundle.

The application implements its own TypeScript luminance Gamma LUT and tile-interpolated CLAHE. OpenCV supplies RGBA Mat handling in the worker; its native CLAHE API is also detected and recorded in the actual browser test evidence. No claim is made that the custom CLAHE is pixel-identical to OpenCV's native implementation.
