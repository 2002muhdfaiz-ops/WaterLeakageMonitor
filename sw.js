function applyCamData(cam) {
  if (cam && cam.img && cam.ts && cam.ts !== lastCamTs) {
    lastCamTs = cam.ts;
    $("piCam").src = "data:image/jpeg;base64," + cam.img;
    $("camStatus").textContent = "Live • Auto-Detect ON";
  }
}

async function fetchCameraFrame() {
  const base = firebaseUrl.replace(/\/+$/, "");
  if (!base) return;
  try {
    const res = await fetch(`${base}/devices/${encodeURIComponent(topic)}/cam.json`, { cache: "no-store" });
    if (res.ok) applyCamData(await res.json());
  } catch (e) {}
}

function connect() {
  if (source) source.close();
  if (camSource) camSource.close();
  clearInterval(pollTimer);
  clearInterval(camPollTimer);

  const base = firebaseUrl.replace(/\/+$/, "");
  if (!base || base.includes("YOUR-PROJECT-ID")) {
    setHero("wait", "Setup required", "Open 'Firebase & Gemini API Settings' below and paste your Firebase Database URL.");
    return;
  }

  syncKeyToFirebase();
  fetchFirebaseSnapshot();
  fetchCameraFrame();
  pollTimer = setInterval(fetchFirebaseSnapshot, 2500);
  camPollTimer = setInterval(fetchCameraFrame, 3000);

  try {
    source = new EventSource(`${base}/devices/${encodeURIComponent(topic)}/status.json`);
    source.addEventListener("put", e => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.path === "/" && msg.data) onStatus(msg.data);
      } catch (x) {}
    });
    source.addEventListener("patch", e => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.data) onStatus({ ...latestStatus, ...msg.data });
      } catch (x) {}
    });

    // Instant live camera stream push from Firebase
    camSource = new EventSource(`${base}/devices/${encodeURIComponent(topic)}/cam.json`);
    camSource.addEventListener("put", e => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.path === "/" && msg.data) applyCamData(msg.data);
      } catch (x) {}
    });
  } catch (e) {}
}
