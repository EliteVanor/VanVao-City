// Regenerate assets/friend-landmarks.json from assets/friend.jpg.
// Run once after changing the photo:  npm start  (in another terminal), then
//   node tools/landmarks.cjs [path/to/face_landmarker.task]
// It runs MediaPipe Face Landmarker in headless Chromium and saves the 478 face landmarks
// (normalized 0..1 to the photo), so the game never downloads a model at runtime.
// MediaPipe loads from jsDelivr. If that CDN is blocked, set MP_LOCAL to an unpacked
// @mediapipe/tasks-vision@1.3.0 package folder (npm pack @mediapipe/tasks-vision@1.3.0).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const modelPath = process.argv[2];
const MP_LOCAL = process.env.MP_LOCAL;
const OUT = path.join(__dirname, '..', 'assets', 'friend-landmarks.json');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  if (MP_LOCAL) {
    await page.route('https://cdn.jsdelivr.net/**', (route) => {
      const f = path.join(MP_LOCAL, route.request().url().split('tasks-vision@1.3.0/')[1]);
      route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' } });
    });
  }
  if (modelPath) {
    await page.route('**/face_landmarker.task', (route) => route.fulfill({ status: 200, body: fs.readFileSync(modelPath), headers: { 'content-type': 'application/octet-stream' } }));
  }
  await page.goto('http://localhost:8080/');
  const result = await page.evaluate(async (modelUrl) => {
    const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0';
    const { FilesetResolver, FaceLandmarker } = await import(`${base}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(`${base}/wasm`);
    const lm = await FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1 });
    const img = new Image();
    img.src = 'assets/friend.jpg';
    await img.decode();
    const r = lm.detect(img);
    if (!r.faceLandmarks?.length) return null;
    const round = (v) => Math.round(v * 10000) / 10000;
    return { width: img.naturalWidth, height: img.naturalHeight, points: r.faceLandmarks[0].map((p) => [round(p.x), round(p.y)]) };
  }, MODEL_URL);
  await browser.close();
  if (!result) { console.error('No face found in assets/friend.jpg'); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify({ source: 'assets/friend.jpg', model: 'MediaPipe Face Landmarker (float16/1)', ...result }));
  console.log(`saved ${result.points.length} landmarks to ${path.relative(process.cwd(), OUT)}`);
})().catch((e) => { console.error(e); process.exit(1); });
