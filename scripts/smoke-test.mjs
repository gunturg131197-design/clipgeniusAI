// End-to-end smoke test for ClipGenius AI (personal edition).
// Usage: node scripts/smoke-test.mjs  (requires the app running on BASE_URL)
// On a fresh database the script creates the owner account; otherwise it signs in
// using SMOKE_EMAIL / SMOKE_PASSWORD (defaults below).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL || "http://localhost:3000";
const email = process.env.SMOKE_EMAIL || "owner@clipgenius.local";
const password = process.env.SMOKE_PASSWORD || "Owner12345";
const ownerName = process.env.SMOKE_NAME || "Pemilik Aplikasi";
const ffmpeg = require("ffmpeg-static");
const ffprobe = require("ffprobe-static").path;
const sample = path.resolve("tmp/sample.mp4");

let cookie = "";
let failures = 0;

function log(...args) {
  console.log(...args);
}
function ok(name) {
  log(`  ✓ ${name}`);
}
function fail(name, error) {
  failures += 1;
  log(`  ✗ ${name}: ${error instanceof Error ? error.message : error}`);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(options.headers || {}),
    },
    redirect: "manual",
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  for (const entry of setCookie) {
    const pair = entry.split(";")[0];
    if (pair.startsWith("cg_session=")) cookie = pair;
  }
  return response;
}

async function json(pathname, options) {
  const response = await api(pathname, options);
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

async function poll(label, fn, timeoutMs = 240000, intervalMs = 1500) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeoutMs) {
    try {
      const result = await fn();
      last = result;
      if (result?.done) return result;
    } catch (error) {
      last = { error: error.message };
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`${label} timed out. Last state: ${JSON.stringify(last)?.slice(0, 400)}`);
}

function ensureSample() {
  if (fs.existsSync(sample)) return;
  fs.mkdirSync(path.dirname(sample), { recursive: true });
  execFileSync(
    ffmpeg,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1280x720:rate=30",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000",
      "-t",
      "45",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      sample,
    ],
    { stdio: "ignore" },
  );
}

async function authenticate() {
  const setup = await json("/api/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: ownerName, email, password }),
  });
  if (setup.response.status === 201) {
    ok("owner account created (first run)");
    return;
  }
  assert(setup.response.status === 409, `setup failed: ${JSON.stringify(setup.data)}`);
  const login = await json("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert(login.response.ok, login.data.error || `login failed ${login.response.status}`);
  ok("login as owner");
}

async function main() {
  log(`\nClipGenius AI personal-edition smoke test → ${base}\n`);

  try {
    const response = await api("/");
    assert(response.status === 200, `status ${response.status}`);
    const html = await response.text();
    assert(html.includes("ClipGenius"), "brand missing");
    ok("landing page renders");
  } catch (error) {
    fail("landing page", error);
  }

  try {
    const response = await fetch(`${base}/api/projects`);
    assert(response.status === 401, `expected 401, got ${response.status}`);
    ok("API rejects anonymous requests");
  } catch (error) {
    fail("auth guard", error);
  }

  try {
    await authenticate();
  } catch (error) {
    fail("authentication", error);
    log("\nCannot continue without auth.\n");
    process.exit(1);
  }

  try {
    const secondSetup = await json("/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Intruder", email: "intruder@example.com", password: "Intruder123" }),
    });
    assert(secondSetup.response.status === 409, `second setup returned ${secondSetup.response.status}`);
    ok("second owner setup is blocked");
  } catch (error) {
    fail("single-owner guard", error);
  }

  try {
    const response = await api("/dashboard");
    assert(response.status === 200, `status ${response.status}`);
    const settings = await api("/dashboard/settings");
    assert(settings.status === 200, `settings status ${settings.status}`);
    ok("dashboard and settings render");
  } catch (error) {
    fail("dashboard", error);
  }

  ensureSample();

  let projectId = "";
  let clipId = "";
  try {
    const created = await json("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Smoke Test ${new Date().toISOString().slice(0, 16)}`,
        description: "Automated pipeline verification",
        language: "id",
        subtitleLanguage: "id",
        aspectRatio: "9:16",
        clipMinSeconds: 12,
        clipMaxSeconds: 30,
        clipsRequested: 4,
        targetPlatforms: ["tiktok", "instagram", "youtube"],
        sourceType: "upload",
      }),
    });
    assert(created.response.ok, created.data.error || `create failed ${created.response.status}`);
    projectId = created.data.projectId;
    assert(!("estimate" in created.data), "credit estimate should not exist");
    ok(`project created (${projectId})`);

    const fileBuffer = fs.readFileSync(sample);
    const upload = await api(`/api/projects/${projectId}/video`, {
      method: "POST",
      headers: {
        "content-type": "video/mp4",
        "x-file-name": encodeURIComponent("sample.mp4"),
        "content-length": String(fileBuffer.byteLength),
      },
      body: fileBuffer,
    });
    const uploadData = await upload.json();
    assert(upload.ok, uploadData.error || `upload failed ${upload.status}`);
    assert(uploadData.source?.duration_seconds > 40, "probe duration wrong");
    ok(`video uploaded & probed (${uploadData.source.duration_seconds.toFixed(1)}s)`);

    const analyze = await json(`/api/projects/${projectId}/analyze`, { method: "POST" });
    assert(analyze.response.ok, analyze.data.error || `analyze failed ${analyze.response.status}`);
    assert(analyze.data.jobId, "no job id");
    ok(`analysis queued (job ${analyze.data.jobId})`);

    const analysis = await poll("analysis", async () => {
      const { data } = await json(`/api/projects/${projectId}`);
      const job = data.jobs?.find((item) => item.type === "analyze");
      if (job?.status === "failed") throw new Error(job.error);
      return {
        done: job?.status === "completed",
        moments: data.moments?.length ?? 0,
        status: data.project?.status,
      };
    });
    assert(analysis.moments > 0, "no moments produced");
    ok(`analysis completed → ${analysis.moments} moments, project ${analysis.status}`);

    const project = await json(`/api/projects/${projectId}`);
    const moments = project.data.moments.slice(0, 2);
    const createClips = await json(`/api/projects/${projectId}/clips`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ momentIds: moments.map((moment) => moment.id) }),
    });
    assert(createClips.response.ok, createClips.data.error || "clip creation failed");
    clipId = createClips.data.clipIds[0];
    ok(`${createClips.data.created} clips created from moments`);
  } catch (error) {
    fail("analysis pipeline", error);
  }

  try {
    const render = await json(`/api/clips/${clipId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolution: "720p", framing: "fit", subtitlesEnabled: true }),
    });
    assert(render.response.ok, render.data.error || `render failed ${render.response.status}`);
    assert(!("cost" in render.data), "render response should not contain credits");
    ok(`render queued (job ${render.data.jobId})`);

    const job = await poll("render", async () => {
      const { data } = await json(`/api/jobs/${render.data.jobId}`);
      if (data.job?.status === "failed") throw new Error(data.job.error);
      return {
        done: data.job?.status === "completed",
        status: data.job?.status,
        stage: data.job?.stage,
      };
    });
    ok(`render completed (${job.stage})`);

    const clipResponse = await json(`/api/clips/${clipId}`);
    assert(clipResponse.data.clip?.status === "ready", "clip not ready");
    ok("clip marked ready with rendered file");

    const download = await api(`/api/clips/${clipId}/download`);
    assert(download.ok, `download status ${download.status}`);
    const buffer = Buffer.from(await download.arrayBuffer());
    assert(buffer.length > 10_000, `rendered file too small: ${buffer.length}`);
    const outPath = path.resolve("tmp/rendered.mp4");
    fs.writeFileSync(outPath, buffer);
    const probe = JSON.parse(
      execFileSync(ffprobe, [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_streams",
        "-show_format",
        outPath,
      ]).toString(),
    );
    const videoStream = probe.streams.find((stream) => stream.codec_type === "video");
    assert(videoStream.width === 720 && videoStream.height === 1280, `unexpected size ${videoStream.width}x${videoStream.height}`);
    assert(Number(probe.format.duration) > 5, "rendered clip too short");
    ok(`rendered MP4 verified: ${videoStream.width}x${videoStream.height}, ${Number(probe.format.duration).toFixed(1)}s`);

    const srt = await api(`/api/clips/${clipId}/srt`);
    assert(srt.ok, "srt failed");
    const srtText = await srt.text();
    assert(srtText.includes("-->"), "srt missing timestamps");
    ok("SRT subtitle download works");
  } catch (error) {
    fail("render pipeline", error);
  }

  try {
    const generate = await json(`/api/clips/${clipId}/captions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kinds: ["instagram", "tiktok", "youtube_title", "hashtags"],
        brandVoiceSample: "Kami berbicara hangat, langsung, dan tidak bertele-tele.",
      }),
    });
    assert(generate.response.ok, generate.data.error || "captions failed");
    await poll("captions", async () => {
      const { data } = await json(`/api/jobs/${generate.data.jobId}`);
      if (data.job?.status === "failed") throw new Error(data.job.error);
      return { done: data.job?.status === "completed" };
    });
    const captions = await json(`/api/clips/${clipId}/captions`);
    assert(captions.data.captions?.length >= 4, `only ${captions.data.captions?.length} captions`);
    ok(`captions generated: ${captions.data.captions.map((item) => item.kind).join(", ")}`);
  } catch (error) {
    fail("caption pipeline", error);
  }

  try {
    const status = await json("/api/system/status");
    assert(status.response.ok, `status ${status.response.status}`);
    assert(status.data.system?.ffmpegAvailable === true, "ffmpeg not detected");
    assert(typeof status.data.system?.storage?.usedBytes === "number", "storage missing");
    assert(typeof status.data.system?.ai?.demo === "boolean", "AI mode missing");
    ok(
      `system status: ffmpeg=${status.data.system.ffmpegAvailable}, ai=${status.data.system.ai.demo ? "demo" : "live"}, storage=${(status.data.system.storage.usedBytes / 1024 / 1024).toFixed(1)}MB`,
    );
  } catch (error) {
    fail("system status", error);
  }

  log(`\n${failures === 0 ? "✅ ALL CHECKS PASSED" : `❌ ${failures} CHECK(S) FAILED`}\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
