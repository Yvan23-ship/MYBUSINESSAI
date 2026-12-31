// =====================================================================
// ECONOMIA — Insigne (watermark) de marque sur les vidéos
// 1) Incrustation DANS le fichier à l'upload (canvas + MediaRecorder) :
//    si la vidéo est téléchargée hors de la plateforme, la marque reste.
// 2) Overlay CSS léger pour les lecteurs (vidéos historiques).
// Aucune dépendance réseau : tout se fait dans le navigateur.
// =====================================================================

export const WATERMARK_DOMAIN = "economia-ten.vercel.app";

export type BurnInOptions = {
  /** Code du scellé gravé avec l'insigne (ECO-XXXXXX). Généré via seals.ts côté appelant. */
  sealCode?: string;
};

export type BurnInResult = {
  file: File;
  /** true = l'insigne est gravé dans le fichier ; false = fichier original retourné (voir reason) */
  burnedIn: boolean;
  reason?: "not-a-video" | "too-long" | "decode-failed" | "recorder-unsupported" | "play-failed" | "encode-failed";
};

const MAX_BURN_IN_SECONDS = 180; // au-delà, incrustation refusée (durée réelle d'encodage navigateur)
const MAX_EDGE = 1920;           // borne mémoire/perf, on conserve ratio + résolution native jusqu'à 1920px
const CANDIDATE_MIMES = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"] as const;

export function isVideoFile(file: File) {
  return file.type.startsWith("video/");
}

function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return null;
  for (const mime of CANDIDATE_MIMES) if (MediaRecorder.isTypeSupported(mime)) return mime;
  return null;
}

function extensionFor(mime: string) {
  return mime.includes("mp4") ? "mp4" : "webm";
}

// ---------- Dessin de l'insigne ----------
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawEconomiaOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, seconds = 0, sealCode?: string) {
  // 1) Grande fleur translucide en diagonale, rotation lente (reste dans la vidéo, jamais gênante)
  const flowerRadius = Math.round(height * 0.34);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(seconds * 0.06 - 0.4);
  drawFlower(ctx, 0, 0, flowerRadius, 0.075);
  ctx.restore();

  // Petite fleur mobile orbitant la grande (sigle vivant façon signature)
  const orbit = seconds * 0.12;
  const orbitR = Math.min(width, height) * 0.30;
  ctx.save();
  ctx.translate(width / 2 + Math.cos(orbit) * orbitR, height / 2 + Math.sin(orbit) * orbitR * 0.8);
  ctx.rotate(orbit * 1.7);
  drawFlower(ctx, 0, 0, Math.round(height * 0.055), 0.10);
  ctx.restore();

  // 2) Pilule bas-droite : fleur + Économia + scellé/domaine (translucide, style TikTok)
  const pad = Math.max(8, Math.round(height * 0.022));
  const pillH = Math.max(26, Math.round(height * 0.056));
  const leafSize = pillH * 0.60;
  const nameSize = Math.round(pillH * 0.42);
  const urlSize = Math.round(pillH * 0.26);
  const sealLine = sealCode ? sealCode : WATERMARK_DOMAIN;
  ctx.font = `800 ${nameSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const nameW = ctx.measureText("Économia").width;
  ctx.font = `600 ${urlSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const urlW = ctx.measureText(sealLine).width;
  const textW = Math.max(nameW, urlW);
  const pillW = Math.round(pillH * 0.5 + leafSize + pillH * 0.24 + textW + pillH * 0.34);
  const x = width - pillW - pad;
  const y = height - pillH - pad;

  ctx.fillStyle = "rgba(2, 44, 34, 0.52)";
  roundedRect(ctx, x, y, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(163,230,53,0.35)";
  ctx.lineWidth = Math.max(1, height * 0.0016);
  roundedRect(ctx, x, y, pillW, pillH, pillH / 2);
  ctx.stroke();

  const textX = x + pillH * 0.26 + leafSize + pillH * 0.24;
  drawFlower(ctx, x + pillH * 0.26 + leafSize / 2, y + pillH / 2, leafSize / 2, 0.95, true);

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${nameSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Économia", textX, y + pillH * 0.46);
  ctx.fillStyle = "rgba(190,242,100,0.92)";
  ctx.font = `600 ${urlSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(sealLine, textX, y + pillH * 0.77);
}

/**
 * Fleur à 6 pétales dessinée en vectoriel (aucune image externe).
 * alpha faible = légère transparence voulue ; compact=true pour la pilule.
 */
function drawFlower(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, alpha = 0.08, compact = false) {
  const petals = 6;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < petals; i++) {
    ctx.rotate((Math.PI * 2) / petals);
    const grad = ctx.createLinearGradient(0, 0, 0, -radius);
    grad.addColorStop(0, compact ? `rgba(163,230,53,${Math.min(1, alpha)})` : `rgba(255,255,255,${alpha})`);
    grad.addColorStop(1, compact ? `rgba(217,249,157,${Math.min(1, alpha * 0.75)})` : `rgba(163,230,53,${Math.max(0.03, alpha * 0.6)})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.18);
    ctx.bezierCurveTo(-radius * 0.42, -radius * 0.45, -radius * 0.30, -radius * 0.92, 0, -radius);
    ctx.bezierCurveTo(radius * 0.30, -radius * 0.92, radius * 0.42, -radius * 0.45, 0, -radius * 0.18);
    ctx.closePath();
    ctx.fill();
  }
  // Cœur de la fleur
  ctx.fillStyle = compact ? `rgba(250,250,200,${Math.min(1, alpha)})` : `rgba(190,242,100,${Math.max(0.05, alpha * 1.4)})`;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

async function waitMetadata(video: HTMLVideoElement, src: string) {
  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("decode")); };
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
    video.src = src;
    video.load();
  });
}

/**
 * Grave l'insigne Économia DANS le fichier vidéo (canvas + MediaRecorder).
 * En cas d'échec (format, durée > 3 min, navigateur sans MediaRecorder),
 * retourne le fichier ORIGINAL non modifié avec burnedIn=false :
 * la publication n'est jamais bloquée, l'overlay CSS du lecteur reste actif.
 */
export async function burnInEconomiaWatermark(file: File, options?: BurnInOptions): Promise<BurnInResult> {
  if (!isVideoFile(file)) return { file, burnedIn: false, reason: "not-a-video" };
  if (typeof document === "undefined") return { file, burnedIn: false, reason: "recorder-unsupported" };

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";

  try {
    await waitMetadata(video, url);
  } catch {
    URL.revokeObjectURL(url);
    return { file, burnedIn: false, reason: "decode-failed" };
  }

  const duration = Number.isFinite(video.duration) ? video.duration : Infinity;
  if (duration > MAX_BURN_IN_SECONDS) {
    URL.revokeObjectURL(url);
    return { file, burnedIn: false, reason: "too-long" };
  }

  const mime = pickRecorderMime();
  if (!mime || typeof HTMLCanvasElement === "undefined") {
    URL.revokeObjectURL(url);
    return { file, burnedIn: false, reason: "recorder-unsupported" };
  }

  const srcW = video.videoWidth || 1280;
  const srcH = video.videoHeight || 720;
  const k = Math.min(1, MAX_EDGE / Math.max(srcW, srcH));
  const width = Math.max(2, Math.round((srcW * k) / 2) * 2);
  const height = Math.max(2, Math.round((srcH * k) / 2) * 2);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") {
    URL.revokeObjectURL(url);
    return { file, burnedIn: false, reason: "recorder-unsupported" };
  }

  // Audio : tap via Web Audio → MediaStreamDestination (non connecté aux enceintes)
  let audioTracks: MediaStreamTrack[] = [];
  let audioCtx: AudioContext | null = null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      audioCtx = new AC();
      const source = audioCtx.createMediaElementSource(video);
      const destination = audioCtx.createMediaStreamDestination();
      source.connect(destination);
      audioTracks = destination.stream.getAudioTracks();
    }
  } catch {
    audioTracks = []; // vidéo silencieuse : on grave l'image uniquement
  }

  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...audioTracks]);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => { if (event.data && event.data.size > 0) chunks.push(event.data); };

  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    recorder.onerror = () => reject(new Error("encode"));
  });

  // Boucle de dessin : 1 frame dessinée par frame vidéo présentée
  const sealCode = options?.sealCode;
  let stopped = false;
  const drawFrame = () => {
    if (stopped) return;
    try {
      ctx.drawImage(video, 0, 0, width, height);
      drawEconomiaOverlay(ctx, width, height, video.currentTime, sealCode);
    } catch {
      // frame corrompue : on continue d'enregistrer les autres
    }
  };
  const hasRVFC = typeof (video as HTMLVideoElement & { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === "function";
  if (hasRVFC) {
    const tick: VideoFrameRequestCallback = () => { drawFrame(); if (!video.ended) (video as HTMLVideoElement & { requestVideoFrameCallback: (cb: VideoFrameRequestCallback) => number }).requestVideoFrameCallback(tick); };
    (video as HTMLVideoElement & { requestVideoFrameCallback: (cb: VideoFrameRequestCallback) => number }).requestVideoFrameCallback(tick);
  } else {
    const raf = () => {
      drawFrame();
      if (!video.ended && !stopped) requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  video.muted = false; // l'audio passe par le graphe Web Audio, pas par les enceintes
  video.volume = 1;
  recorder.start(250);

  try {
    await video.play();
  } catch {
    stopped = true;
    try { recorder.stop(); } catch { /* noop */ }
    URL.revokeObjectURL(url);
    void audioCtx?.close().catch(() => undefined);
    return { file, burnedIn: false, reason: "play-failed" };
  }

  await new Promise<void>((resolve) => {
    if (video.ended) return resolve();
    video.addEventListener("ended", () => resolve(), { once: true });
    // Filet de sécurité : durée + 5 s de marge
    window.setTimeout(() => resolve(), Math.ceil((duration + 5) * 1000));
  });

  stopped = true;
  drawFrame();
  try {
    recorder.stop();
    const blob = await finished;
    URL.revokeObjectURL(url);
    void audioCtx?.close().catch(() => undefined);
    if (!blob.size) return { file, burnedIn: false, reason: "encode-failed" };
    const base = file.name.replace(/\.[^.]+$/, "") || "video";
    const branded = new File([blob], `${base}.economia.${extensionFor(mime)}`, { type: mime.split(";")[0] });
    return { file: branded, burnedIn: true };
  } catch {
    URL.revokeObjectURL(url);
    void audioCtx?.close().catch(() => undefined);
    return { file, burnedIn: false, reason: "encode-failed" };
  }
}
