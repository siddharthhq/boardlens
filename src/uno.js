import * as THREE from 'three'
import { setPlan, X, Y, canvasOf, label, rect, row, M, Kit } from './kit.js'
import data from './uno.json'

const PW = 1600, PH = 1142; setPlan(PW, PH, 875, 570)

/* ---------- how each kind of part is drawn ---------- */
const legs = (k, list) => { for (const [x, y] of list) k.box(x - 5, y - 5, 10, 10, -0.6, 0.05, M.tin, 2, 0.01) }
const socket = ([x, y, w, h], n, joints) => ({ boxes: [[x, y, w, h]], top: 1.2, joints, draw(k) {
  k.box(x, y, w, h, 0.02, 1.16, M.black, 3, 0.03); for (let i = 0; i < n; i++) { const c = x + w / n * (i + .5), m = y + h / 2; k.box(c - 21, m - 21, 42, 42, 1.1, 1.2, M.chip, 4, 0.02); k.box(c - 9, m - 9, 18, 18, 1.15, 1.206, M.hole, 2, 0.004) } legs(k, joints) } })
const chipCap = (x, y, w, h, mat = M.tan, z = 0.2) => ({ boxes: [[x, y, w, h]], top: z, draw(k) { const v = h > w, e = (v ? h : w) * .3; v ? (k.box(x, y, w, e, 0.01, z, M.tin), k.box(x, y + h - e, w, e, 0.01, z, M.tin), k.box(x + 1, y + e - 3, w - 2, h - 2 * e + 6, 0.02, z - .012, mat, 1, .01)) : (k.box(x, y, e, h, 0.01, z, M.tin), k.box(x + w - e, y, e, h, 0.01, z, M.tin), k.box(x + e - 3, y + 1, w - 2 * e + 6, h - 2, 0.02, z - .012, mat, 1, .01)) } })
const printed = (part, t, size, turn) => { const [x, y, w, h] = part.boxes[0], draw = part.draw; return { ...part, draw(k) { draw(k); k.print(x, y, w, h, part.top, label(t, size, '#fff', turn)) } } }
const array = (x, y, w, h, t) => ({ boxes: [[x, y, w, h]], top: 0.2, draw(k) { for (let i = 0; i < 4; i++) k.box(x, y + h * (i + .5) / 4 - 5, w, 10, 0.01, 0.15, M.tin, 2, 0.02); k.box(x + 7, y, w - 14, h, 0.03, 0.2, M.black, 2, 0.02); k.print(x + 7, y, w - 14, h, 0.2, label(t, 14, '#fff', Math.PI / 2)) } })
const led = (x, y, w, h, col) => ({ boxes: [[x, y, w, h]], top: 0.22, led: col, draw(k) { chipCap(x, y, w, h, M.cream, 0.18).draw(k) } })
const diode = (x, y, w, h, band) => ({ boxes: [[x, y, w, h]], top: 0.26, draw(k) { k.box(x, y, w, 20, 0.01, 0.23, M.tin); k.box(x, y + h - 20, w, 20, 0.01, 0.23, M.tin); k.box(x + 1, y + 15, w - 2, h - 30, 0.02, 0.26, M.black); k.box(x + 1.5, band, w - 3, 8, 0.2, 0.265, M.white, 1, 0.01) } })
const pins = (x, y, cols, rows) => { const j = []; for (let u = 0; u < cols; u++) for (let v = 0; v < rows; v++) j.push([x + u * 49 + 24, y + v * 49 + 24]); return { boxes: [[x, y, cols * 49, rows * 49]], top: 0.9, joints: j, draw(k) { for (const [a, b] of j) { k.box(a - 24, b - 24, 48, 48, 0.02, 0.45, M.black, 11, 0.03); k.box(a - 6, b - 6, 12, 12, 0.4, 1.3, M.gold, 2, 0.03) } legs(k, j) } } }

const dip = [...row(14, 799, 700, 51.8), ...row(14, 799, 858, 51.8)]
const build = {
  usb: { boxes: [[40, 195, 338, 262]], top: 1.8, joints: [[250, 268], [250, 384], [300, 290], [300, 362], [340, 215], [340, 437]], draw(k) {
    const shell = rect(195, 457, 0.03, 1.8, 0.1), a = Y(424), b = Y(228), hole = new THREE.Path().moveTo(a, 0.26).lineTo(b, 0.26).lineTo(b, 1.12).lineTo(b - 0.36, 1.54).lineTo(a + 0.36, 1.54).lineTo(a, 1.12)
    shell.holes.push(hole); k.alongX(shell, 40, 378, M.metal, 0.03); k.alongX(rect(222, 430, 0.18, 1.62, 0.02), 170, 374, M.hole, 0.01); k.alongX(rect(276, 376, 0.6, 1.1, 0.03), 62, 180, M.white, 0.02)
    for (const y of [296, 340]) k.alongX(rect(y, y + 18, 0.58, 0.6, 0.005), 66, 170, M.gold, 0.004); for (const y of [262, 378]) k.box(110, y, 130, 12, 1.78, 1.815, M.grey, 6, 0.01); legs(k, this.joints) } },
  jack: { boxes: [[135, 846, 302, 192]], top: 1.75, joints: [[270, 942], [360, 1010], [410, 942]], draw(k) {
    const face = rect(846, 1038, 0.03, 1.85, 0.08); face.holes.push(new THREE.Path().absarc(Y(942), 0.96, 0.6, 0, 7, true)); k.alongX(face, 135, 224, M.black)
    const body = new THREE.Shape(), a = Y(1024), b = Y(860), c = Y(942); body.moveTo(a, 0.03).lineTo(b, 0.03).lineTo(b, 0.93).absarc(c, 0.93, b - c, 0, Math.PI).lineTo(a, 0.03); k.alongX(body, 222, 425, M.black)
    k.alongX(rect(886, 998, 0.45, 1.5, 0.3), 215, 224, M.hole, 0.01); k.add(new THREE.CapsuleGeometry(0.11, 0.7, 8, 24).rotateZ(Math.PI / 2).translate(X(182), Y(942), 0.96), M.metal); k.box(424, 905, 16, 74, 0.05, 1.3, M.tin, 2, 0.02); legs(k, this.joints) } },
  d1: { boxes: [[566, 1030, 116, 42]], top: 0.42, draw(k) { k.box(566, 1034, 26, 34, 0.01, 0.2, M.tin); k.box(656, 1034, 26, 34, 0.01, 0.2, M.tin); k.box(588, 1028, 72, 46, 0.03, 0.42, M.black); k.box(646, 1029, 7, 44, 0.3, 0.425, M.pale, 1, 0.01); k.print(590, 1030, 54, 42, 0.42, label('M7', 24)) } },
  pc: { boxes: [[497, 856, 130, 130], [641, 856, 130, 130]], top: 1.1, draw(k) { for (const x of [497, 641]) { k.box(x - 2, 856, 134, 134, 0.02, 0.2, M.black, 22, 0.03)
    k.turned([[0, 0.18], [0.6, 0.18], [0.63, 0.22], [0.63, 0.3], [0.58, 0.35], [0.58, 0.38], [0.63, 0.43], [0.63, 1.02], [0.6, 1.08], [0.55, 1.1], [0, 1.1]], x + 65, 921, M.alu)
    k.print(x + 9, 865, 112, 112, 1.1, (g, w) => { g.beginPath(); g.arc(56, 56, 53, .5, Math.PI - .5); g.fillStyle = '#23262b'; g.fill(); g.save(); label('47', 38, '#23262b')(g, w, 74); g.restore(); label('25V', 17, '#23262b')(g, w, 128) }) } } },
  u1: { boxes: [[262, 692, 170, 130]], top: 0.36, draw(k) { k.box(260, 716, 60, 72, 0.01, 0.1, M.tin); for (const y of [697, 746, 792]) k.box(376, y, 56, 26, 0.01, 0.1, M.tin); k.box(314, 692, 68, 130, 0.04, 0.36, M.chip); k.print(314, 692, 68, 130, 0.36, label('5.0 V', 26, '#dfe2e4', -Math.PI / 2)) } },
  u5: { boxes: [[518, 666, 110, 60]], top: 0.26, draw(k) { for (let i = 0; i < 4; i++) k.box(517, 670 + i * 13.4, 112, 8, 0.01, 0.09, M.tin, 1, 0.01); k.box(544, 665, 60, 60, 0.03, 0.26, M.chip); k.print(544, 665, 60, 60, 0.26, (g, w, h) => { g.fillStyle = '#c9ccce'; g.beginPath(); g.arc(50, 50, 4, 0, 7); g.fill(); label('358', 20, '#dfe2e4')(g, w, h) }) } },
  rn1: array(734, 594, 40, 62, '103'), rn2: array(734, 283, 40, 62, '102'), rn3: array(427, 334, 42, 62, '220'), rn4: array(1342, 398, 40, 62, '102'),
  t1: { boxes: [[322, 540, 66, 60]], top: 0.24, draw(k) { k.box(322, 563, 30, 15, 0.01, 0.09, M.tin, 2, .01); for (const y of [544, 583]) k.box(362, y, 26, 14, 0.01, 0.09, M.tin, 2, .01); k.box(342, 541, 28, 58, 0.03, 0.24, M.chip) } },
  f1: { boxes: [[240, 514, 68, 114]], top: 0.26, draw(k) { k.box(240, 514, 68, 114, 0.01, 0.12, M.tin); k.box(243, 524, 62, 94, 0.05, 0.24, M.amber); k.box(242.5, 546, 63, 48, 0.05, 0.26, M.brown, 1, 0.02); k.print(243, 546, 62, 48, 0.26, label('504S', 22, '#ffc653')) } },
  u2: { boxes: [[592, 768, 80, 58]], top: 0.24, draw(k) { for (const y of [772, 791, 810]) k.box(592, y, 32, 10, 0.01, 0.09, M.tin, 2, .01); for (const y of [772, 810]) k.box(644, y, 28, 10, 0.01, 0.09, M.tin, 2, .01); k.box(619, 768, 30, 57, 0.03, 0.24, M.chip); k.print(619, 768, 30, 57, 0.24, label('3.3 V', 15, '#dfe2e4', Math.PI / 2)) } },
  c3: chipCap(689, 765, 26, 56), c1: chipCap(546, 765, 26, 56), c8: chipCap(418, 252, 54, 25), c7: chipCap(406, 492, 56, 24), c2: chipCap(722, 461, 56, 23), c5: chipCap(722, 494, 56, 23), c6: chipCap(1080, 635, 56, 23), c10: chipCap(1052, 882, 58, 22), c4: chipCap(722, 202, 54, 23),
  l2: chipCap(941, 926, 70, 25, M.grey, 0.24), r1: printed(chipCap(546, 498, 54, 24, M.black, 0.15), '105', 13, Math.PI), r2: printed(chipCap(990, 637, 53, 21, M.black, 0.15), '105', 12, 0),
  z: { boxes: [[414, 304, 61, 23], [414, 417, 61, 23]], top: 0.18, draw(k) { this.boxes.forEach(b => chipCap(...b, M.black, 0.18).draw(k)) } }, cx: { boxes: [[483, 498, 57, 25], [609, 498, 55, 25]], top: 0.2, draw(k) { this.boxes.forEach(b => chipCap(...b, M.pale).draw(k)) } },
  on: led(1326, 358, 70, 28, 0x43ff86), tx: led(716, 357, 70, 28, 0xffc23d), rx: led(716, 403, 70, 28, 0xffc23d), l: led(716, 247, 70, 28, 0xffc23d),
  u3: { boxes: [[533, 353, 114, 114]], top: 0.22, draw(k) { for (let i = 0; i < 8; i++) { k.box(533, 369 + i * 11, 114, 6, 0.01, 0.06, M.tin, 1, .01); k.box(549 + i * 11, 353, 6, 114, 0.01, 0.06, M.tin, 1, .01) } k.box(541, 361, 98, 98, 0.02, 0.22, M.chip, 3, 0.02); k.print(541, 361, 98, 98, 0.22, (g, w, h) => { g.fillStyle = '#c9ccce'; g.beginPath(); g.arc(12, 86, 5, 0, 7); g.fill(); g.save(); label('ATMEGA', 19, '#dfe2e4')(g, w, 76); g.restore(); label('16U2', 24, '#dfe2e4')(g, w, 120) }) } },
  y1: { boxes: [[464, 536, 212, 86]], top: 0.62, joints: [[525, 579], [615, 579]], draw(k) { k.box(460, 532, 220, 94, 0.02, 0.1, M.metal, 46.5, 0.02); k.box(468, 540, 204, 78, 0.06, 0.62, M.metal, 38.5, 0.1); k.print(490, 550, 160, 58, 0.62, label('16.000', 34, '#3a3d42')); legs(k, this.joints) } },
  mcu: { boxes: [[779, 712, 714, 138]], top: 1.1, joints: dip, draw(k) { k.box(779, 712, 714, 138, 0.6, 1.1, M.chip, 4, 0.05); for (const [x] of row(14, 799, 0, 51.8)) for (const y of [698, 850]) k.box(x - 13, y, 26, 16, 0.42, 0.86, M.tin, 3, 0.03)
    k.box(1470, 763, 22, 36, 1.0, 1.104, M.hole, 11, 0.002); k.print(850, 732, 560, 98, 1.1, (g, w, h) => { g.letterSpacing = '4px'; label('ATMEGA328P', 60, '#dfe2e4')(g, w, h) }) } },
  sock: { boxes: [[772, 852, 728, 32], [772, 676, 728, 36]], top: 0.52, joints: dip, draw(k) { k.box(772, 676, 728, 207, 0.03, 0.5, M.black, 3, 0.03); for (const [x] of row(14, 799, 0, 51.8)) for (const y of [682, 860]) k.box(x - 16, y, 32, 17, 0.44, 0.507, M.hole, 2, 0.003); legs(k, dip) } },
  y2: { boxes: [[984, 584, 68, 40]], top: 0.24, draw(k) { k.box(984, 584, 68, 40, 0.01, 0.12, M.tin); k.box(989, 589, 58, 28, 0.05, 0.24, M.pale, 7) } },
  btn: { boxes: [[220, 52, 200, 120]], top: 0.62, draw(k) { for (const x of [220, 376]) for (const y of [62, 146]) k.box(x, y, 44, 20, 0.01, 0.1, M.tin); k.box(254, 50, 122, 122, 0.02, 0.42, M.metal, 6, 0.03); k.add(new THREE.CylinderGeometry(0.32, 0.34, 0.24, 48).rotateX(Math.PI / 2).translate(X(315), Y(111), 0.5), M.cream) } },
  en: { boxes: [[722, 536, 62, 44]], top: 0.06, draw(k) { k.box(727, 542, 24, 32, 0.005, 0.06, M.tin, 4, .02); k.box(755, 542, 24, 32, 0.005, 0.06, M.tin, 4, .02); k.box(748, 555, 10, 6, 0.005, 0.03, M.gold, 1, .005) } },
  d2: diode(1363, 494, 40, 98, 522), d3: diode(435, 130, 38, 94, 182),
  ioh: socket([538, 36, 540, 54], 10, row(10, 565, 63, 54)), iol: socket([1086, 36, 428, 54], 8, row(8, 1113, 63, 53.5)), pow: socket([728, 1042, 436, 54], 8, row(8, 755, 1069, 54.5)), ad: socket([1210, 1042, 328, 54], 6, row(6, 1237, 1069, 54.7)),
  icsp: pins(1446, 470, 2, 3), icsp1: pins(482, 126, 3, 2),
  jp2: { boxes: [[532, 230, 102, 104]], top: 0.05, joints: [[557, 257], [608, 257], [557, 306], [608, 306]], draw(k) { for (const [x, y] of this.joints) k.add(new THREE.TorusGeometry(0.125, 0.035, 10, 28).translate(X(x), Y(y), 0.02), M.tin) } },
}
// how far each part rises in Explode; parts hidden behind tall ones rise past them
const apart = { usb: 1.3, jack: 1.3, btn: 4, u1: 2.9, mcu: 3.6, sock: 1.7, ioh: 3.2, iol: 3.2, pow: 2.6, ad: 2.6, pc: 2.4, y1: 2.2, u3: 2, jp2: 0, en: 0 }
const parts = data.parts.map(p => ({ ...p, ...build[p.id], apart: apart[p.id], at: p.id === 'sock' ? [.5, .8] : [.5, .5] }))

/* ---------- board ---------- */
const outline = [[197, 43], [1498, 43], [1498, 292], [1555, 348], [1555, 1002], [1528, 1030], [1528, 1095], [198, 1093]], holes = [[496, 89], [1514, 393], [1514, 950], [472, 1049]]
const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(X(x), Y(y)))); for (const [x, y] of holes) shape.holes.push(new THREE.Path().absarc(X(x), Y(y), 0.315, 0, 7, true))
const hx = [...row(6, 781, 0, 54), ...row(8, 1113, 0, 53.5)].map(p => p[0]), ax = row(6, 1237, 0, 54.7).map(p => p[0])
const MASK = '#0b8683', GAP = '#07505c', LINE = '#35aaa2', SILK = '#eef4f1'
const lay = (g, list, wide = 8) => { for (const [c, w] of [[GAP, wide + 9], [LINE, wide]]) { g.strokeStyle = c; g.lineWidth = w; list.forEach(d => g.stroke(new Path2D(d))) } }
const pad = (g, x, y, r = 12) => { g.fillStyle = GAP; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fill(); g.fillStyle = '#d5d8d6'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#0d1d20'; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fill() }
const via = (g, x, y) => { g.fillStyle = GAP; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = LINE; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); g.fillStyle = '#06282c'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill() }
const say = (g, t, x, y, size, turn = 0, col = SILK) => { g.save(); g.translate(x, y); label(t, size, col, turn)(g, 0, 0); g.restore() }
const wide = ['M308 536H330', 'M274 628V692', 'M430 942L560 1050', 'M682 1050H700V980', 'M432 710H470L520 760V850', 'M432 805L500 850', 'M388 590H420L470 640V680', 'M960 940V1069', 'M1124 1069V940']
const thin = [...hx.map((x, i) => { const m = 1472 - i * 51.8, j = 13 - i, mm = 799 + i * 51.8, y = 446 + Math.abs(6.5 - i) * 11; return `M${x} 63V${200 + (i % 3) * 8}` }),
  'M378 268H405L440 300', 'M378 290H396L427 341', 'M378 362H396L427 388', 'M378 384H400L418 428', 'M469 341H500L534 376', 'M469 357H496L534 387', 'M469 388H500L534 398', 'M475 428H505L534 420', 'M472 264H500L522 300V360H534', 'M462 504H470L500 442H534', 'M555 466V480L520 500', 'M566 466V500', 'M577 466V486L640 500', 'M511 522V545', 'M636 522V545',
  'M572 353L557 306', 'M583 353L608 306', 'M594 340L640 290V240L608 200', 'M646 376H690L716 371', 'M646 388H690L716 417', 'M646 431H1210L1300 432L1342 432', 'M646 442H1190L1330 446', 'M646 453H1040L1180 590H1330L1380 600', 'M774 292H812', 'M774 324H812', 'M774 336H806L830 380', 'M786 371H806', 'M786 417H806', 'M588 466V474H722', 'M750 517V542', 'M784 558H830L880 610V690', 'M774 610H812L850 650V690', 'M734 640H700L650 670H628', 'M734 625H690L640 652', 'M628 684H700L734 650', 'M628 698H672L702 712V765', 'M518 698H500V790L546 812', 'M592 777H560', 'M1000 624V640', 'M1036 624V640', 'M1006 658V690', 'M1058 658V690', 'M1108 658V690', 'M1161 690V660L1136 646', 'M1403 512H1446', 'M1382 592V610L1420 640V690', 'M1470 617V650L1472 690', 'M1382 386V398', 'M607 224V240', 'M740 226V247', 'M673 63V130L720 205',
  ...ax.map((x, i) => `M${x} 1069V${960}L${1213 + i * 51.8} 925V858`), 'M1081 893V858', 'M1010 938L1058 910V858', 'M810 1069V980L700 860V821', 'M864 1069V960L838 925V880', 'M918 1069V950L702 812']
const vias = [[806, 280], [820, 330], [806, 352], [820, 390], [806, 418], [702, 240], [702, 290], [640, 170], [634, 283], [488, 266], [388, 484], [430, 474], [330, 526], [330, 617], [242, 670], [290, 694], [432, 672], [472, 758], [242, 750], [242, 834], [650, 666], [705, 714], [638, 734], [736, 818], [1240, 420], [1210, 464], [1316, 478], [1414, 446], [1134, 518], [1058, 472], [1166, 590], [1132, 590], [1380, 608], [918, 536], [838, 604], [862, 574], [1220, 672], [1538, 748], [1484, 294], [776, 972], [814, 890], [1158, 936], [690, 550], [706, 612]]
const speckle = g => { for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? '#ffffff09' : '#0000000c'; g.fillRect(Math.random() * PW, Math.random() * PH, 2.2, 2.2) } }
const front = canvasOf(PW, PH, 2.56, g => {
  g.fillStyle = MASK; g.fillRect(0, 0, PW, PH)
  g.fillStyle = GAP; for (const d of ['M384 196H520L540 230V350H646V470H400L384 440Z', 'M690 232H830V440H690Z', 'M500 640H770V850H690V740H600V850H520V760Z']) { g.globalAlpha = .5; g.fill(new Path2D(d)); g.globalAlpha = 1 }
  lay(g, wide, 16); lay(g, thin, 6); vias.forEach(([x, y]) => via(g, x, y))
  for (const [x, y] of holes) { g.strokeStyle = GAP; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 38, 0, 7); g.stroke() }
  // solder pads, seen when a part lifts away
  const own = { u1: [[260, 716, 60, 72], [376, 697, 56, 26], [376, 746, 56, 26], [376, 792, 56, 26]], t1: [[322, 563, 24, 15], [364, 544, 24, 14], [364, 583, 24, 14]], u2: [772, 791, 810].map(y => [592, y, 26, 10]).concat([772, 810].map(y => [648, y, 24, 10])), u5: [0, 1, 2, 3].flatMap(i => [[517, 670 + i * 13.4, 24, 8], [605, 670 + i * 13.4, 24, 8]]), u3: Array.from({ length: 8 }, (_, i) => [[533, 369 + i * 11, 12, 6], [635, 369 + i * 11, 12, 6], [549 + i * 11, 353, 6, 12], [549 + i * 11, 455, 6, 12]]).flat(), btn: [[220, 62, 34, 20], [220, 146, 34, 20], [376, 62, 44, 20], [376, 146, 44, 20]], pc: [548, 692].flatMap(x => [[x, 850, 28, 34], [x, 962, 28, 34]]), en: [] }
  g.fillStyle = '#ccd0ce'; for (const list of Object.values(own)) for (const q of list) g.fillRect(...q)
  for (const p of parts) if (!p.joints && !own[p.id]) for (const [x, y, w, h] of p.boxes) { const v = h > w; g.fillStyle = GAP; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = '#ccd0ce'; const e = .3; v ? (g.fillRect(x, y, w, h * e), g.fillRect(x, y + h * (1 - e), w, h * e)) : (g.fillRect(x, y, w * e, h), g.fillRect(x + w * (1 - e), y, w * e, h)) }
  parts.forEach(p => p.joints?.forEach(([x, y]) => x > 200 && pad(g, x, y)))
  g.fillStyle = SILK; g.strokeStyle = SILK
  g.lineWidth = 4; g.strokeRect(786, 716, 700, 128)
  g.lineWidth = 27; for (const x of [899, 1003]) { g.beginPath(); g.ellipse(x, 350, 52, 41, 0, 0, 7); g.stroke() } g.lineWidth = 9; g.stroke(new Path2D('M880 350H914M986 350H1022M1004 332V368'))
  g.beginPath(); g.roundRect(1084, 298, 232, 105, 52); g.fill(); say(g, 'UNO', 1200, 350, 84, 0, MASK); say(g, 'ARDUINO', 952, 441, 44)
  g.fillRect(782, 210, 318, 30); say(g, 'DIGITAL (PWM ~)', 941, 225, 24, 0, MASK); g.fillRect(1100, 236, 374, 4)
  g.fillRect(880, 912, 596, 4); g.fillRect(1020, 916, 116, 32); say(g, 'POWER', 1078, 932, 25, 0, MASK); g.fillRect(1184, 916, 200, 32); say(g, 'ANALOG IN', 1284, 932, 25, 0, MASK)
  ;['13', '12', '~11', '~10', '~9', '8', '7', '~6', '~5', '4', '~3', '2', 'TX 1', 'RX 0'].forEach((t, i) => say(g, t, [775, 824, 874, 924, 976, 1026, 1106, 1158, 1210, 1260, 1310, 1360, 1410, 1462][i], 158, 29, -Math.PI / 2)); say(g, 'GND', 727, 150, 25, -Math.PI / 2); say(g, 'AREF', 673, 172, 25, -Math.PI / 2)
  ax.forEach((x, i) => say(g, 'A' + i, x, 980, 28, -Math.PI / 2)); ['IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'VIN'].forEach((t, i) => say(g, t, 809.5 + i * 54.5, 975, 21, -Math.PI / 2))
  say(g, 'L', 700, 262, 24); say(g, 'TX', 694, 372, 24); say(g, 'RX', 694, 418, 24); say(g, 'ON', 1420, 373, 26); say(g, 'ICSP', 1496, 456, 22); say(g, 'JP2', 517, 312, 18, -Math.PI / 2); say(g, 'RESET', 209, 112, 18, -Math.PI / 2); say(g, 'RESET EN', 800, 580, 17, -Math.PI / 2)
  g.lineWidth = 4; g.beginPath(); g.roundRect(533, 232, 100, 50, 14); g.roundRect(533, 282, 100, 50, 14); g.roundRect(719, 533, 68, 50, 6); g.stroke()
  speckle(g)
})
const rear = canvasOf(PW, PH, 2.56, g => {
  g.fillStyle = MASK; g.fillRect(0, 0, PW, PH)
  lay(g, [...hx.map((x, i) => { const m = 799 + i * 51.8, y = 250 + i * 22; return `M${x} 62V${y}L${m} ${y + Math.abs(m - x)}V700` }), ...ax.map((x, i) => `M${x} 1069V${965 - i * 9}L${1213 + i * 51.8} ${935 - i * 9}V858`), 'M270 942H420L560 802V660L640 579H700', 'M300 362H420L525 467V579', 'M340 290H560L700 430V640', 'M410 942H640L700 1002V1060', 'M250 384V640L330 720V860'])
  vias.forEach(([x, y]) => via(g, x, y)); parts.forEach(p => p.joints?.forEach(([x, y]) => pad(g, x, y, 15)))
  g.save(); g.translate(1180, 600); g.scale(-1, 1); say(g, 'ARDUINO UNO', 0, 0, 44, Math.PI); g.restore(); speckle(g)
})

export default { ...data, parts, shape, holes, screws: true, front, rear, edge: 0x0f5a5c, alwaysOn: ['on'], blink: 'l', chatter: { lights: ['tx', 'rx'], when: ['usb', 'z', 'rn3', 'u3', 'y1', 'cx', 'r1', 'c8', 'c7', 'c2', 'tx', 'rx', 'rn2'] } }
