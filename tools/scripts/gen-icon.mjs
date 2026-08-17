// Generates assets/icon.ico — a clipboard-with-checkmark motif in the widget's
// palette. Pure Node: rasterizes each size into RGBA, PNG-encodes it (zlib), and
// packs the PNGs into a PNG-based .ico. No native deps, no external tools.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SIZES = [16, 32, 48, 64, 128, 256]

// Palette (widget accent teal + warm paper)
const BG      = [38, 46, 54, 0]       // transparent canvas
const CLIP    = [46, 196, 182, 255]   // teal clipboard body
const CLIP_D  = [32, 150, 140, 255]   // darker teal edge
const PAPER   = [244, 244, 240, 255]  // paper
const CLASP   = [40, 52, 60, 255]     // dark clasp
const CHECK   = [46, 160, 90, 255]    // green check

function blend(dst, i, c) {
  const a = c[3] / 255
  if (a <= 0) return
  dst[i]   = Math.round(c[0] * a + dst[i]   * (1 - a))
  dst[i+1] = Math.round(c[1] * a + dst[i+1] * (1 - a))
  dst[i+2] = Math.round(c[2] * a + dst[i+2] * (1 - a))
  dst[i+3] = Math.max(dst[i+3], c[3])
}

// Draw the motif at a given size into an RGBA buffer, supersampled 4x for AA.
function draw(size) {
  const SS = 4, S = size * SS
  const buf = new Uint8Array(S * S * 4)
  for (let i = 0; i < buf.length; i += 4) { buf[i]=BG[0]; buf[i+1]=BG[1]; buf[i+2]=BG[2]; buf[i+3]=0 }

  const px = (x, y, c) => { if (x<0||y<0||x>=S||y>=S) return; blend(buf, (y*S+x)*4, c) }
  const rect = (x0,y0,x1,y1,c,r=0) => {
    for (let y=Math.floor(y0); y<Math.ceil(y1); y++) for (let x=Math.floor(x0); x<Math.ceil(x1); x++) {
      if (r>0) {
        const cx = x < x0+r ? x0+r : x > x1-r ? x1-r : x
        const cy = y < y0+r ? y0+r : y > y1-r ? y1-r : y
        if ((x-cx)**2 + (y-cy)**2 > r*r) continue
      }
      px(x,y,c)
    }
  }

  // Clipboard body
  const m = S * 0.14
  rect(m, m*1.4, S-m, S-m*0.8, CLIP_D, S*0.10)
  rect(m+S*0.015, m*1.4+S*0.015, S-m-S*0.015, S-m*0.8-S*0.015, CLIP, S*0.09)
  // Paper
  rect(m+S*0.06, m*1.4+S*0.10, S-m-S*0.06, S-m*0.8-S*0.06, PAPER, S*0.03)
  // Clasp at top
  rect(S*0.40, m*0.75, S*0.60, m*1.75, CLASP, S*0.03)

  // Checkmark on the paper (thick stroke, supersampled makes it smooth)
  const stroke = S*0.055
  const pts = [[S*0.36,S*0.60],[S*0.46,S*0.70],[S*0.66,S*0.44]]
  const seg = (a,b) => {
    const steps = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]))
    for (let t=0;t<=steps;t++){
      const cx=a[0]+(b[0]-a[0])*t/steps, cy=a[1]+(b[1]-a[1])*t/steps
      for (let dy=-stroke;dy<=stroke;dy++) for (let dx=-stroke;dx<=stroke;dx++)
        if (dx*dx+dy*dy<=stroke*stroke) px(Math.round(cx+dx),Math.round(cy+dy),CHECK)
    }
  }
  seg(pts[0],pts[1]); seg(pts[1],pts[2])

  // Downsample SSxSS -> size (box filter)
  const out = new Uint8Array(size*size*4)
  for (let y=0;y<size;y++) for (let x=0;x<size;x++){
    let r=0,g=0,b=0,a=0
    for (let sy=0;sy<SS;sy++) for (let sx=0;sx<SS;sx++){
      const i=((y*SS+sy)*S+(x*SS+sx))*4
      r+=buf[i]; g+=buf[i+1]; b+=buf[i+2]; a+=buf[i+3]
    }
    const n=SS*SS, o=(y*size+x)*4
    out[o]=Math.round(r/n); out[o+1]=Math.round(g/n); out[o+2]=Math.round(b/n); out[o+3]=Math.round(a/n)
  }
  return out
}

// Minimal PNG encoder (RGBA, no filtering) — good enough for icons.
function crc32(buf){let c=~0;for(let i=0;i<buf.length;i++){c^=buf[i];for(let k=0;k<8;k++)c=(c>>>1)^(0xEDB88320&-(c&1))}return ~c>>>0}
function chunk(type,data){
  const t=Buffer.from(type,'ascii'), len=Buffer.alloc(4); len.writeUInt32BE(data.length,0)
  const body=Buffer.concat([t,data]); const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(body),0)
  return Buffer.concat([len,body,crc])
}
function png(size, rgba){
  const sig=Buffer.from([137,80,78,71,13,10,26,10])
  const ihdr=Buffer.alloc(13)
  ihdr.writeUInt32BE(size,0); ihdr.writeUInt32BE(size,4); ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0
  const raw=Buffer.alloc(size*(size*4+1))
  for(let y=0;y<size;y++){raw[y*(size*4+1)]=0; rgba.copy?rgba.copy(raw,y*(size*4+1)+1,y*size*4,(y+1)*size*4):raw.set(rgba.subarray(y*size*4,(y+1)*size*4),y*(size*4+1)+1)}
  const idat=deflateSync(raw,{level:9})
  return Buffer.concat([sig, chunk('IHDR',ihdr), chunk('IDAT',idat), chunk('IEND',Buffer.alloc(0))])
}

// Pack PNGs into an ICO
const pngs = SIZES.map(s => ({ s, data: png(s, Buffer.from(draw(s))) }))
const header = Buffer.alloc(6); header.writeUInt16LE(0,0); header.writeUInt16LE(1,2); header.writeUInt16LE(pngs.length,4)
let offset = 6 + pngs.length*16
const dir = Buffer.concat(pngs.map(({s,data})=>{
  const e=Buffer.alloc(16)
  e[0]=s>=256?0:s; e[1]=s>=256?0:s; e[2]=0; e[3]=0
  e.writeUInt16LE(1,4); e.writeUInt16LE(32,6); e.writeUInt32LE(data.length,8); e.writeUInt32LE(offset,12)
  offset+=data.length; return e
}))
const ico = Buffer.concat([header, dir, ...pngs.map(p=>p.data)])
mkdirSync(join(root,'assets'),{recursive:true})
writeFileSync(join(root,'assets','icon.ico'), ico)
// Also emit a 256 PNG for any non-Windows use / preview
writeFileSync(join(root,'assets','icon.png'), pngs[pngs.length-1].data)
console.log(`Wrote assets/icon.ico (${ico.length} bytes, sizes ${SIZES.join(',')})`)
