// Press V to record an MP4 video, one frame at a time (explained in README.md)

let recording = false;

async function recordVideo() {
  if (recording) return;
  if (!('VideoEncoder' in window)) {
    console.log("This browser can't record video. Try Chrome, Edge, or Safari.");
    return;
  }

  recording = true;
  noLoop();   // frames are drawn one at a time below
  let title = document.title;
  let scene = saveScene();
  try {
    await recordScene();
    console.log('Video saved');
  } catch (error) {
    console.error('The recording failed:', error);
  }

  // Put the window's scene back the way it was
  document.title = title;
  restoreScene(scene);
  recording = false;
  loop();
}

async function recordScene() {
  let options = await findEncoder();
  if (!options) throw new Error("this browser can't encode H.264 video at this size");

  // Switch to the video's size, shown scaled down to fit the window
  pixelDensity(1);
  resizeCanvas(RECORD_WIDTH, RECORD_HEIGHT, true);
  drawingContext.canvas.style.width = 'auto';
  drawingContext.canvas.style.height = '100vh';
  buildGrid();   // start from the beginning

  let muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: RECORD_WIDTH, height: RECORD_HEIGHT, frameRate: RECORD_FPS },
    fastStart: 'in-memory',   // lets the video start playing right away
  });
  let failure = null;
  let encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: e => { failure = e; },
  });
  encoder.configure(options);

  let total = RECORD_SECONDS * RECORD_FPS;
  let started = performance.now();
  for (let i = 0; i < total; i++) {
    for (let j = 1; j < 60 / RECORD_FPS; j++) step();   // keep the live sketch's speed
    redraw();
    let start = round(i * 1e6 / RECORD_FPS), end = round((i + 1) * 1e6 / RECORD_FPS);   // in microseconds
    let frame = new VideoFrame(drawingContext.canvas, { timestamp: start, duration: end - start, alpha: 'discard' });
    encoder.encode(frame, { keyFrame: i % (2 * RECORD_FPS) == 0 });
    frame.close();

    // Show the scene at its real speed while it records
    let early = started + 1000 * (i + 1) / RECORD_FPS - performance.now();
    if (early > 0) await pause(early);

    if (i % 10 == 0) await showProgress(`Recording ${floor(100 * i / total)}%`);
    while (encoder.encodeQueueSize > 4 && !failure) await pause(1);   // let the encoder catch up
    if (failure) throw failure;
  }

  await encoder.flush();
  muxer.finalize();
  downloadFile(new Blob([muxer.target.buffer], { type: 'video/mp4' }), recordingName());
}

// Encoder settings with the best H.264 profile this browser supports
async function findEncoder() {
  for (let codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
    let options = { codec, width: RECORD_WIDTH, height: RECORD_HEIGHT, bitrate: RECORD_BITRATE, framerate: RECORD_FPS };
    let { supported } = await VideoEncoder.isConfigSupported(options);
    if (supported) return options;
  }
  return null;
}

// Remember the window's scene, and put it back after recording
function saveScene() {
  return { width, height, density: pixelDensity(), snowflakes, spots, spacing, rowGap, radius, extent,
           driftX, driftY, firstRow, lastRow, firstCol, lastCol, frame };
}

function restoreScene(scene) {
  ({ snowflakes, spots, spacing, rowGap, radius, extent,
     driftX, driftY, firstRow, lastRow, firstCol, lastCol, frame } = scene);
  pixelDensity(scene.density);
  resizeCanvas(scene.width, scene.height, true);   // also undoes the scaled-down view
}

function pause(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Show progress in the browser tab's title, and let the page update
async function showProgress(message) {
  document.title = message;
  await pause(0);
}

// A name with the date and time, like snowflakes-2026-11-30-153045.mp4
function recordingName() {
  let date = [year(), nf(month(), 2), nf(day(), 2)].join('-');
  return `snowflakes-${date}-${nf(hour(), 2)}${nf(minute(), 2)}${nf(second(), 2)}.mp4`;
}

function downloadFile(blob, name) {
  let link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
