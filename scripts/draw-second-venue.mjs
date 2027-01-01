// Draws the second venue's photos. They are our own made-up pictures, not HackOrbit's.
// Run `node scripts/draw-second-venue.mjs "path/to/chrome"`. It writes stills-second-venue/*.png.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const MARK = {
  triangle: '<path d="M0 -62L62 48H-62Z"/>',
  star: `<path d="M${Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 28 : 68
    const a = (Math.PI * i) / 5
    return `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`
  }).join('L')}Z"/>`,
}
const box = (x, mark) => `<g transform="translate(${x} 250)">
  <ellipse cx="150" cy="322" rx="190" ry="18" fill="#0004"/>
  <path d="M0 50L60 0H340L280 50Z" fill="#b6b9bb"/><path d="M280 50L340 0V250L280 300Z" fill="#6f7578"/>
  <rect y="50" width="280" height="250" fill="#8f9598"/><rect x="8" y="58" width="264" height="234" fill="none" stroke="#565c60" stroke-width="6"/>
  <rect x="105" y="72" width="70" height="14" rx="6" fill="#3c4245"/>
  <circle cx="40" cy="310" r="13" fill="#222"/><circle cx="240" cy="310" r="13" fill="#222"/>
  ${mark ? `<circle cx="140" cy="195" r="86" fill="#f4f1e6"/><g transform="translate(140 197)" fill="#15191b">${MARK[mark]}</g>` : ''}</g>`
const door = (x, name) => `<rect x="${x}" y="130" width="270" height="330" fill="#31424a"/>
  <rect x="${x + 35}" y="160" width="200" height="66" fill="#f4f1e6"/>
  <text x="${x + 135}" y="208" text-anchor="middle" font-size="44" font-weight="700" fill="#15191b">${name}</text>`
const frame = (cam, clock, wall, inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="680" font-family="Arial, sans-serif">
  <rect width="1120" height="680" fill="${wall}"/><path d="M0 460H1120V680H0Z" fill="#8a7f70"/>
  <path d="M0 540H1120M0 620H1120" stroke="#776d60" stroke-width="3"/>${inside}
  <rect width="1120" height="64" fill="#101416"/><g fill="#fff" font-size="30" font-weight="700" font-family="Consolas, monospace">
  <text x="28" y="42">${cam}</text><text x="1092" y="42" text-anchor="end">${clock}</text></g></svg>`
const lamp = '<circle cx="560" cy="250" r="330" fill="#fff" opacity=".35"/><circle cx="560" cy="250" r="190" fill="#fff" opacity=".6"/><circle cx="560" cy="250" r="90" fill="#fff"/>'
const DESK = ['CAM A  DESK', '#b8a98c']
const DOCK = ['CAM B  DOCK', '#7d8c84']

const photos = {
  'desk-183005': frame(DESK[0], '18:30:05', DESK[1], box(300, 'triangle')),
  'desk-183008': frame(DESK[0], '18:30:08', DESK[1], box(520, 'star')),
  'dock-183017': frame(DOCK[0], '18:30:17', DOCK[1], door(70, 'EAST') + box(430)),
  'dock-183020': frame(DOCK[0], '18:30:20', DOCK[1], door(780, 'WEST') + box(330)),
  'flash-desk-183100': frame(DESK[0], '18:31:00', DESK[1], lamp),
  'flash-dock-183106': frame(DOCK[0], '18:31:06', DOCK[1], door(780, 'WEST') + lamp),
}

const chrome = process.argv[2]
if (!chrome) throw new Error('Give the path to Chrome.')
const work = mkdtempSync(join(tmpdir(), 'offset-draw-'))
for (const [name, svg] of Object.entries(photos)) {
  const page = join(work, `${name}.html`)
  writeFileSync(page, `<!doctype html><style>body{margin:0}svg{display:block}</style>${svg}`)
  execFileSync(chrome, [
    '--headless=new',
    `--user-data-dir=${join(work, 'profile')}`,
    '--hide-scrollbars',
    '--window-size=1120,680',
    `--screenshot=${resolve('stills-second-venue', `${name}.png`)}`,
    pathToFileURL(page).href,
  ], { stdio: 'ignore' })
}
