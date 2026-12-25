import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { apiRequireAuth } from "@/lib/auth/guards";
import { deleteProject, getProject, getSourceVideo, listMoments, listProjectClips, listProjectJobs, updateProject } from "@/lib/repos/projects";
import { getTranscript } from "@/lib/repos/projects";
import { updateProjectSchema } from "@/lib/validation";
import { deleteStorage, deleteStorageDir } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const project = getProject(result.auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);
    const transcript = getTranscript(id);
    return jsonOk({
      project,
      sourceVideo: getSourceVideo(id),
      transcript: transcript
        ? {
            ...transcript.transcript,
            segments: transcript.segments,
            speakers: transcript.speakers,
          }
        : null,
      moments: listMoments(id),
      clips: listProjectClips(id),
      jobs: listProjectJobs(id),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const project = getProject(result.auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);
    const body = await readJson(request);
    const input = updateProjectSchema.parse(body);
    updateProject(result.auth.user.id, id, {
      title: input.title,
      description: input.description,
      aspect_ratio: input.aspectRatio,
      clip_min_seconds: input.clipMinSeconds,
      clip_max_seconds: input.clipMaxSeconds,
      clips_requested: input.clipsRequested,
      target_platforms: input.targetPlatforms ? JSON.stringify(input.targetPlatforms) : undefined,
    });
    return jsonOk({ project: getProject(result.auth.user.id, id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const result = await apiRequireAuth();
    if (!result.ok) return result.response;
    const { id } = await params;
    const project = getProject(result.auth.user.id, id);
    if (!project) return jsonError("Proyek tidak ditemukan.", "NOT_FOUND", 404);
    const source = getSourceVideo(id);
    const clips = listProjectClips(id);
    deleteProject(result.auth.user.id, id);
    if (source?.storage_path) await deleteStorage(source.storage_path);
    if (project.thumbnail_path) await deleteStorage(project.thumbnail_path);
    await deleteStorageDir(`audio/${result.auth.user.id}/${id}`);
    for (const clip of clips) {
      if (clip.storage_path) await deleteStorage(clip.storage_path);
      if (clip.thumbnail_path) await deleteStorage(clip.thumbnail_path);
    }
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
