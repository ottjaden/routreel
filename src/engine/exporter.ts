import { ArrayBufferTarget, Muxer } from 'mp4-muxer'
import type { Stage } from './stage'
import type { Timeline } from './timeline'
import { EXPORT_SCALE } from './timeline'

export interface ExportResult {
  blob: Blob
  ext: 'mp4' | 'webm'
  width: number
  height: number
}

export interface ExportOptions {
  fps: number
  signal: AbortSignal
  onProgress: (done: number, total: number) => void
}

const AVC_CODECS = ['avc1.640033', 'avc1.64002A', 'avc1.640028', 'avc1.4D4033', 'avc1.4D4028', 'avc1.42E033', 'avc1.42E028']

async function pickAvcConfig(width: number, height: number, fps: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null
  const bitrate = Math.round(width * height * fps * 0.2) // ≈ 12 Mbit/s for 1080×1920@30
  for (const codec of AVC_CODECS) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' }
    try {
      const res = await VideoEncoder.isConfigSupported(config)
      if (res.supported) return config
    } catch {
      /* try next */
    }
  }
  return null
}

const abortError = () => new DOMException('Export cancelled', 'AbortError')

export async function exportVideo(stage: Stage, tl: Timeline, opts: ExportOptions): Promise<ExportResult> {
  const { fps, signal, onProgress } = opts
  const width = tl.design.w * EXPORT_SCALE
  const height = tl.design.h * EXPORT_SCALE
  const total = Math.max(1, Math.ceil((tl.duration / 1000) * fps) + 1)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })!

  stage.beginExport(EXPORT_SCALE)
  try {
    const config = await pickAvcConfig(width, height, fps)
    if (config) return await encodeMp4(stage, ctx, canvas, config, total, opts, width, height)
    return await recordWebm(stage, ctx, canvas, total, opts, width, height)
  } finally {
    stage.endExport()
  }

  async function encodeMp4(
    stage: Stage, ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, config: VideoEncoderConfig,
    total: number, _o: ExportOptions, width: number, height: number,
  ): Promise<ExportResult> {
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width, height, frameRate: fps },
      fastStart: 'in-memory',
    })
    let failure: unknown = null
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => (failure = e),
    })
    encoder.configure(config)
    const frameDur = 1e6 / fps
    for (let i = 0; i < total; i++) {
      if (signal.aborted) {
        encoder.close()
        throw abortError()
      }
      if (failure) throw failure
      await stage.renderExportFrame(ctx, (i * 1000) / fps, EXPORT_SCALE)
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * frameDur), duration: Math.round(frameDur) })
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 })
      frame.close()
      while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4))
      onProgress(i + 1, total)
    }
    await encoder.flush()
    encoder.close()
    if (failure) throw failure
    muxer.finalize()
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4', width, height }
  }

  /**
   * Fallback without WebCodecs: MediaRecorder on a canvas stream. The recorder is
   * paused while each frame renders, so slow rendering doesn't change timing.
   */
  async function recordWebm(
    stage: Stage, ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement,
    total: number, _o: ExportOptions, width: number, height: number,
  ): Promise<ExportResult> {
    if (typeof MediaRecorder === 'undefined') throw new Error('Video export is not supported in this browser.')
    const stream = canvas.captureStream(0)
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void }
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm'
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(width * height * fps * 0.2) })
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const stopped = new Promise<void>((r) => (rec.onstop = () => r()))
    rec.start()
    rec.pause()
    for (let i = 0; i < total; i++) {
      if (signal.aborted) {
        rec.stop()
        throw abortError()
      }
      await stage.renderExportFrame(ctx, (i * 1000) / fps, EXPORT_SCALE)
      rec.resume()
      track.requestFrame?.()
      await new Promise((r) => setTimeout(r, 1000 / fps))
      rec.pause()
      onProgress(i + 1, total)
    }
    rec.resume()
    rec.stop()
    await stopped
    return { blob: new Blob(chunks, { type: 'video/webm' }), ext: 'webm', width, height }
  }
}
