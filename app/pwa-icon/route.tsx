import { deflateSync } from 'zlib'

// Draws the ZedMarket app icon (navy square, gold "ZM") as a PNG.
// Example: /pwa-icon?size=192   (add &maskable=1 for the full-bleed version)
// No fonts or extra packages are needed, so it also works on Windows.

export const runtime = 'nodejs'

const NAVY = [26, 26, 46]
const GOLD = [245, 200, 66]

const crcTable = (() => {
  const t: number[] = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Buffer) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

// Distance from point (px, py) to the line segment (ax, ay)-(bx, by)
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const requested = parseInt(searchParams.get('size') || '512', 10)
  const size = Math.min(Math.max(Number.isFinite(requested) ? requested : 512, 48), 1024)
  const maskable = searchParams.get('maskable') === '1'

  // Letters are drawn as thick lines, in a 0..1 box centred on the icon.
  const scale = maskable ? 0.5 : 0.62
  const left = 0.5 - scale / 2
  const top = 0.5 - scale * 0.32
  const h = scale * 0.64
  const w = scale
  const P = (x: number, y: number): [number, number] => [left + x * w, top + y * h]
  const lines: [[number, number], [number, number]][] = [
    // Z
    [P(0.0, 0.0), P(0.42, 0.0)],
    [P(0.42, 0.0), P(0.0, 1.0)],
    [P(0.0, 1.0), P(0.42, 1.0)],
    // M
    [P(0.6, 1.0), P(0.6, 0.0)],
    [P(0.6, 0.0), P(0.8, 0.6)],
    [P(0.8, 0.6), P(1.0, 0.0)],
    [P(1.0, 0.0), P(1.0, 1.0)],
  ]
  const half = scale * 0.045

  const radius = maskable ? 0 : size * 0.22
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      // transparent rounded corners (normal icon only)
      let alpha = 1
      if (radius > 0) {
        const cx = Math.min(Math.max(x + 0.5, radius), size - radius)
        const cy = Math.min(Math.max(y + 0.5, radius), size - radius)
        alpha = Math.max(0, Math.min(1, radius - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 0.5))
      }
      // gold letter coverage with soft edges
      const nx = (x + 0.5) / size
      const ny = (y + 0.5) / size
      let cover = 0
      for (const [a, b] of lines) {
        const d = distToSegment(nx, ny, a[0], a[1], b[0], b[1])
        cover = Math.max(cover, Math.max(0, Math.min(1, (half - d) * size + 0.5)))
      }
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = Math.round(NAVY[0] + (GOLD[0] - NAVY[0]) * cover)
      raw[o + 1] = Math.round(NAVY[1] + (GOLD[1] - NAVY[1]) * cover)
      raw[o + 2] = Math.round(NAVY[2] + (GOLD[2] - NAVY[2]) * cover)
      raw[o + 3] = Math.round(alpha * 255)
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}