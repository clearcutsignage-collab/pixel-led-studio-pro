# Pixel LED Studio Pro

Design, preview and export pixel LED signage animations for LEDEdit (T-1000S / T-8000). No dependencies.

## Run
ES modules need a local server (opening index.html directly will not work):

    python -m http.server 8000     # or: npx serve

Open http://localhost:8000 in Chrome or Edge.

## Convert to AVI for LEDEdit
Use your real export size. The lutrgb filter forces near-black compression noise back to pure black.

    ffmpeg -i export.webm -vf "lutrgb=r='if(lt(val,24),0,val)':g='if(lt(val,24),0,val)':b='if(lt(val,24),0,val)',fps=25" -c:v rawvideo -pix_fmt bgr24 -an out.avi

If your LEDEdit version rejects raw AVI, try `-c:v msvideo1 -pix_fmt rgb555le` or `-c:v mjpeg -q:v 2` (MJPEG can reintroduce faint noise).

## Custom effects
The script receives (ctx, w, h, t, colors). Make it depend only on `t` so exports repeat exactly. Scripts run with full page access, so only use trusted ones.

## Structure
- js/app.js: state and UI
- js/mask.js: text/image masks and contour paths
- js/effects.js: effects and plugin loader
- js/timeline.js: program sequencing
- js/exporter.js: MediaRecorder capture

## Notes
- Preview and export need the tab visible; recording runs in real time.
- Video codecs soften colour edges, especially at small sizes. Check the AVI on your controller before client delivery.
- Vite can serve this folder as is; for Electron, load it through a local server or custom protocol.
