// Reconhecimento facial no navegador (face-api). Nada sai do aparelho:
// só o "vetor" do rosto (128 números) é enviado ao banco, nunca a imagem.
let apiPromise = null
const loading = {} // uma promessa por modelo: chamadas simultâneas esperam o mesmo carregamento

async function api(detector) {
  if (!apiPromise) apiPromise = import('@vladmandic/face-api')
  const faceapi = await apiPromise
  const nets = faceapi.nets
  const once = (key, load) => (loading[key] ||= load().catch((e) => { delete loading[key]; throw e }))
  const jobs = [
    once('landmark', () => nets.faceLandmark68Net.loadFromUri('/models')),
    once('recognition', () => nets.faceRecognitionNet.loadFromUri('/models')),
  ]
  if (detector === 'tiny') jobs.push(once('tiny', () => nets.tinyFaceDetector.loadFromUri('/models')))
  if (detector === 'ssd') jobs.push(once('ssd', () => nets.ssdMobilenetv1.loadFromUri('/models')))
  await Promise.all(jobs)
  return faceapi
}

// Texto no formato que o Postgres (pgvector) aceita
export function toVector(descriptor) {
  return '[' + Array.from(descriptor, (x) => x.toFixed(6)).join(',') + ']'
}

async function toCanvas(file, max) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  return canvas
}

function crop(canvas, x, y, w, h) {
  const c = document.createElement('canvas')
  c.width = Math.round(w); c.height = Math.round(h)
  c.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height)
  return c
}

function iou(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h)
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
  return inter / (a.w * a.h + b.w * b.h - inter || 1)
}

// Selfie: precisa de um rosto claro. Devolve { descriptor } ou { error }.
// Erros: 'none' (nenhum rosto), 'many' (mais de uma pessoa), 'small' (rosto pequeno demais)
export async function selfieDescriptor(file) {
  const faceapi = await api('tiny')
  const canvas = await toCanvas(file, 800)
  const found = await faceapi
    .detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.3 }))
    .withFaceLandmarks()
    .withFaceDescriptors()
  if (!found.length) return { error: 'none' }
  const sorted = [...found].sort((a, b) => b.detection.box.area - a.detection.box.area)
  const [main, second] = sorted
  if (second && second.detection.box.area > main.detection.box.area * 0.4) return { error: 'many' }
  if (main.detection.box.width < canvas.width * 0.18) return { error: 'small' }
  return { descriptor: main.descriptor }
}

// Foto de grupo: procura rostos na imagem inteira e em quatro recortes com
// sobreposição (assim rostos pequenos ao fundo também são encontrados).
export async function photoFaces(file) {
  const faceapi = await api('ssd')
  const canvas = await toCanvas(file, 2000)
  const W = canvas.width, H = canvas.height
  const opts = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.55 })
  const regions = [{ x: 0, y: 0, w: W, h: H }]
  if (Math.min(W, H) >= 900) {
    const tw = W * 0.6, th = H * 0.6
    for (const x of [0, W - tw]) for (const y of [0, H - th]) regions.push({ x, y, w: tw, h: th })
  }
  const faces = []
  for (const r of regions) {
    const input = r.w === W && r.h === H ? canvas : crop(canvas, r.x, r.y, r.w, r.h)
    const found = await faceapi.detectAllFaces(input, opts).withFaceLandmarks().withFaceDescriptors()
    for (const f of found) {
      const b = f.detection.box
      const box = { x: b.x + r.x, y: b.y + r.y, w: b.width, h: b.height }
      if (box.w < 28 || box.h < 28) continue // pequeno demais para comparar com segurança
      if (faces.some((o) => iou(o.box, box) > 0.4)) continue // o mesmo rosto visto em dois recortes
      faces.push({ box, descriptor: f.descriptor })
    }
  }
  return faces.map((f) => ({
    descriptor: f.descriptor,
    box: { x: +(f.box.x / W).toFixed(4), y: +(f.box.y / H).toFixed(4), w: +(f.box.w / W).toFixed(4), h: +(f.box.h / H).toFixed(4) }
  }))
}
