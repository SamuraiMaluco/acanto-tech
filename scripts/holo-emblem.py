"""Gera a geometria do emblema para o Holograma 3D a partir do arquivo original (public/img/acanto-logo.png).

Nada é redesenhado à mão: o contorno vem da transparência do próprio PNG (ampliado com interpolação suave e lido com
precisão de subpixel), triangulado uma única vez aqui. A loja recebe só números (public/js/holo-emblem.js).

Uso: python3 scripts/holo-emblem.py        (requer opencv-python e mapbox_earcut, só para quem regenera o arquivo)
Mostra a fidelidade: sobreposição (IoU) entre o emblema triangulado e o original, na resolução do original.
"""
import json, os, sys
import cv2, numpy as np, mapbox_earcut as earcut

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public/img/acanto-logo.png')
OUT = os.path.join(ROOT, 'public/js/holo-emblem.js')
UP = 12          # ampliação para ler o traço com suavidade
EPS = 0.55       # simplificação do contorno, em pixels da imagem ampliada (abaixo de 0,05 px do original)
Q = 8192         # quantização das coordenadas (inteiros de -Q a Q)

img = cv2.imread(SRC, cv2.IMREAD_UNCHANGED)
alpha = img[:, :, 3].astype(np.float32) / 255.0
h0, w0 = alpha.shape
big = cv2.resize(alpha, (w0 * UP, h0 * UP), interpolation=cv2.INTER_CUBIC)
big = cv2.GaussianBlur(big, (0, 0), UP * 0.35)
mask = (big > 0.5).astype(np.uint8)
contours, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
hier = hier[0]

# Normaliza para um quadro centrado: altura total = 2 (de -1 a 1), proporção preservada.
ys, xs = np.nonzero(mask)
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
scale = 2.0 / (ys.max() - ys.min())
def norm(c):
    c = cv2.approxPolyDP(c, EPS, True).reshape(-1, 2).astype(np.float64)
    return np.stack([(c[:, 0] - cx) * scale, -(c[:, 1] - cy) * scale], 1)

verts, tris, loops = [], [], []
for i, c in enumerate(contours):
    if hier[i][3] != -1 or len(c) < 8: continue           # só contornos externos; os furos entram com eles
    rings = [norm(c)]
    k = hier[i][2]
    while k != -1:
        if len(contours[k]) >= 8: rings.append(norm(contours[k]))
        k = hier[k][0]
    rings = [r for r in rings if len(r) >= 3]
    base = len(verts)
    flat = np.concatenate(rings)
    ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    t = earcut.triangulate_float64(flat, ends)
    tris.extend(int(x) + base for x in t)
    off = base
    for r in rings: loops.append([off, len(r)]); off += len(r)
    verts.extend(flat.tolist())

# Fidelidade: rasteriza os triângulos na resolução do original e compara com o traço original.
R = UP; SH = 4  # mesma ampliação da leitura, com 4 bits de subpixel no preenchimento
check = np.zeros((h0 * R, w0 * R), np.uint8)
for a, b, c in zip(tris[0::3], tris[1::3], tris[2::3]):
    pts = np.array([[(verts[j][0] / scale + cx) * (1 << SH), (-verts[j][1] / scale + cy) * (1 << SH)] for j in (a, b, c)], np.int64).astype(np.int32)
    cv2.fillPoly(check, [pts], 1, lineType=cv2.LINE_8, shift=SH)
orig = (cv2.resize(alpha, (w0 * R, h0 * R), interpolation=cv2.INTER_CUBIC) > 0.5).astype(np.uint8)
iou = (check & orig).sum() / max(1, (check | orig).sum())

w = (xs.max() - xs.min()) * scale
q = [int(round(v * Q)) for p in verts for v in p]
data = {'q': Q, 'w': round(w, 4), 'v': q, 't': tris, 'l': loops}
with open(OUT, 'w') as f:
    f.write('/* Geometria do emblema original da Acanto Tech para o Holograma 3D. Gerado por scripts/holo-emblem.py a partir\n'
            '   de public/img/acanto-logo.png (contorno extraído do próprio arquivo, sem redesenho). Não editar à mão.\n'
            f'   {len(verts)} vértices, {len(tris) // 3} triângulos, {len(loops)} contornos; fidelidade (IoU) {iou:.3f}. */\n')
    f.write('(window.AcantoHoloModels = window.AcantoHoloModels || {}).emblem = ' + json.dumps(data, separators=(',', ':')) + ';\n')
# Imagem estática de reserva (sem WebGL, antes do 3D, movimento reduzido): os mesmos contornos em SVG, nítida em
# qualquer tamanho. Cor do emblema original.
SVG = os.path.join(ROOT, 'public/img/acanto-emblem.svg')
paths = []
for st, cnt in loops:
    pts = verts[st:st + cnt]
    paths.append('M' + ' L'.join(f'{(x * 100 + w * 50):.2f} {(100 - y * 100):.2f}' for x, y in pts) + ' Z')
with open(SVG, 'w') as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w * 100:.1f} 200"><path fill="#b7a179" fill-rule="evenodd" d="{" ".join(paths)}"/></svg>\n')
print(f'{len(verts)} vértices, {len(tris) // 3} triângulos, {len(loops)} contornos, IoU {iou:.3f}, {os.path.getsize(OUT) / 1024:.1f} KB')
