#!/usr/bin/env python3
"""단색 재질 캐릭터 GLB -> 손으로 잉크를 그린 듯한 텍스처를 구운 GLB (메시·재질 1개).

  python3 -m venv .venv && .venv/bin/pip install numpy scipy pillow xatlas trimesh embreex
  .venv/bin/python tools/ink-enemy.py 원본.glb 결과.glb [--seed 3] [--paint "#c1272d"] [--sat 1.25]
                                   [--body ogre] [--recolor "Skin=#7f9a3f,Eye=#ffd21f"]

--drop 은 이름이 맞는 메시나 재질을 뺀다. --pose 는 그 동작의 첫 자세를 기본 자세로 삼는다(옷을 대칭으로 입힐 때).

--body 는 같은 뼈대로 체형을 바꾸고 뿔·엄니 같은 괴물 부위를 붙인다 (아래 BODIES). 동작은 그대로 쓴다.

결과는 tools/optimize-enemy.mjs 에 넣어 LOD 3단계로 만든다. 뼈대와 동작은 그대로 유지한다.
"""
import argparse, io, json, re, struct
import numpy as np, trimesh, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--seed', type=int, default=1)
ap.add_argument('--paint', help='눈가에 칠할 전투 분장 색')
ap.add_argument('--body', help='체형 이름 (BODIES)')
ap.add_argument('--recolor', default='', help='재질이름=#색,...')
ap.add_argument('--drop', default='', help='뺄 메시·재질 이름,...')
ap.add_argument('--pose', help='기본 자세로 쓸 동작 이름')
ap.add_argument('--sat', type=float, default=1.25)
ap.add_argument('--size', type=int, default=1024)
ap.add_argument('--clips', default='Idle_Gun,Walk,Run,Idle_Gun_Pointing,Idle_Gun_Shoot,HitRecieve,Death')
A = ap.parse_args()
rng = np.random.default_rng(A.seed)

# 체형. 1 = 원본 두께. belly/back = 배·등이 나오는 정도, wide = 배 둘레, chest = 가슴·어깨 너비,
# arm/fore/leg/shin = 팔다리 두께, hand/foot/head = 크기, armlen = 팔 길이 배율, hip = 다리를 벌리는 거리(m),
# headfwd/sho = 어깨를 벌리는 거리(m), headdown = 목을 앞·아래로 빼는 거리(m), armR = 오른팔만 추가로 곱하는 배율
BODIES = {
    'ogre':   dict(belly=2.5, back=.8, wide=2.5, chest=1.75, sho=.05, neck=1.7, arm=1.95, fore=1.85, leg=2.05, shin=1.75, hand=1.75, foot=1.45, head=1.12, armlen=1.18, hip=.11, headfwd=.10, headdown=.06,
                   parts=['horns', 'tusks', 'spikes']),
    'pig':    dict(belly=3.2, back=1.1, wide=2.95, chest=1.6, sho=.09, neck=2.0, arm=1.75, fore=1.5, leg=2.2, shin=1.7, hand=1.35, foot=1.3, head=1.25, armlen=1.1, hip=.13, headfwd=.05, headdown=.05,
                   parts=['snout', 'tusks', 'earsdown']),
    'king':   dict(belly=2.3, back=.8, wide=2.4, chest=1.7, sho=.05, neck=1.8, arm=1.6, fore=1.6, leg=1.95, shin=1.6, hand=1.5, foot=1.4, head=1.15, armlen=1.15, hip=.11, headfwd=.05, headdown=.05,
                   parts=['tusks', 'spikes']),
    'fat':    dict(belly=2.5, back=.7, wide=2.3, chest=1.4, sho=.06, neck=1.7, arm=1.55, fore=1.35, leg=1.85, shin=1.5, hand=1.25, foot=1.15, head=1.08, armlen=1.05, hip=.09, headdown=.03, parts=[]),
    'mutant': dict(belly=.2, back=.9, wide=1.25, chest=1.95, neck=1.7, arm=1.7, fore=1.75, leg=1.25, shin=1.25, hand=1.45, foot=1.3, head=.95, armlen=1.2, armR=1.45, hip=.03, headfwd=.10, headdown=.07,
                   parts=['spikes', 'armspikes', 'horns']),
    # 플레이어 캐릭터 (models/players)
    'wuxia':  dict(chest=1.04, foot=.95, parts=['shave', 'robe', 'topknot', 'backswords']),
    'titan':  dict(belly=.12, back=.25, wide=1.22, chest=1.42, sho=.035, neck=1.75, arm=1.75, fore=1.45, leg=1.32, shin=1.18, hand=1.3, foot=1.15, head=1.02, armlen=1.05, hip=.035, headfwd=.02,
                   parts=['barearms', 'cape', 'fur']),
    'goblin': dict(belly=.45, back=.15, wide=1.12, chest=.92, neck=.9, arm=.85, fore=1.05, leg=.9, shin=1., hand=1.55, foot=1.6, head=1.75, armlen=1.15, headfwd=.04, headdown=.03, parts=['ears', 'tusks']),
    'lanky':  dict(belly=-.12, back=.1, wide=.72, chest=.86, neck=.75, arm=.62, fore=.62, leg=.66, shin=.62, hand=1.3, foot=1.05, head=.95, armlen=1.32, headfwd=.08, headdown=.02, parts=['horns', 'claws']),
}

# ---------- GLB 읽기 ----------
raw = open(A.src, 'rb').read()
n = struct.unpack('<I', raw[12:16])[0]
G = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
DT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]
    t = np.dtype(DT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride') or t.itemsize * c
    out = np.ndarray((a['count'], c), t, BIN, o, (st, t.itemsize)).copy()
    if a.get('normalized'): out = out.astype('f4') / np.iinfo(t).max
    return out

# ---------- 스킨 메시 합치기 ----------
skinned = [i for i, nd in enumerate(G['nodes']) if 'mesh' in nd and 'skin' in nd]
joints = G['skins'][G['nodes'][skinned[0]]['skin']]['joints']
ibm = acc(G['skins'][G['nodes'][skinned[0]]['skin']]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
DROP = set(filter(None, A.drop.split(',')))
skinned = [i for i in skinned if G['nodes'][i].get('name') not in DROP and G['meshes'][G['nodes'][i]['mesh']].get('name') not in DROP]
joints = G['skins'][G['nodes'][skinned[0]]['skin']]['joints']
ibm = acc(G['skins'][G['nodes'][skinned[0]]['skin']]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
P, N, J, W, F, M = [], [], [], [], [], []; base = 0
for ni in skinned:
    sk = G['skins'][G['nodes'][ni]['skin']]
    remap = np.array([joints.index(j) for j in sk['joints']])
    im = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    assert np.allclose(im, ibm[remap], atol=1e-3 * np.abs(ibm).max()), '부위별 바인드 자세가 다릅니다'
    for p in G['meshes'][G['nodes'][ni]['mesh']]['primitives']:
        if G['materials'][p.get('material', 0)].get('name') in DROP: continue
        at = p['attributes']; pos = acc(at['POSITION']); f = acc(p['indices']).reshape(-1, 3).astype('i8')
        P.append(pos); N.append(acc(at['NORMAL'])); J.append(remap[acc(at['JOINTS_0'])]); W.append(acc(at['WEIGHTS_0']).astype('f4'))
        F.append(f + base); M.append(np.full(len(f), p.get('material', 0))); base += len(pos)
P, N, J, W, F, M = map(np.concatenate, (P, N, J, W, F, M))

# 기본 자세의 월드 좌표(+Y 위)로 옮겨서 칠한다. 키 1.82m 기준
def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix']).reshape(4, 4).T
    x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); m = np.eye(4)
    m[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) * nd.get('scale', [1, 1, 1])
    m[:3, 3] = nd.get('translation', [0, 0, 0]); return m
parent = {c: i for i, nd in enumerate(G['nodes']) for c in nd.get('children', [])}
if A.pose:
    a = next(a for a in G['animations'] if a['name'].split('|')[-1] == A.pose)
    for c in a['channels']:
        if c['target']['path'] != 'weights': G['nodes'][c['target']['node']][c['target']['path']] = acc(a['samplers'][c['sampler']]['output'])[0].astype(float).tolist()
def world(i):
    m = local(G['nodes'][i])
    while i in parent: i = parent[i]; m = local(G['nodes'][i]) @ m
    return m
JM = np.stack([world(j) for j in joints]) @ ibm
SM = np.einsum('vk,vkab->vab', W / W.sum(1, keepdims=True), JM[J])
X = np.einsum('vab,vb->va', SM[:, :3, :3], P) + SM[:, :3, 3]
SC = 1.82 / np.ptp(X[:, 1]); Y0 = X[:, 1].min(); X = (X - [0, Y0, 0]) * SC
N = np.einsum('vba,vb->va', np.linalg.inv(SM[:, :3, :3]), N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
W = W / W.sum(1, keepdims=True)

# ---------- 체형 바꾸기 ----------
# 정점을 관절별 규칙으로 옮긴 뒤 스킨 가중치로 섞는다. 관절도 같이 옮기므로 원래 동작이 그대로 맞는다.
JW = np.stack([world(j) for j in joints]); JP = (JW[:, :3, 3] - [0, Y0, 0]) * SC
jn = [G['nodes'][j].get('name', '') for j in joints]; JD = np.zeros_like(JP); shift = {}
for m in G['materials']: m.setdefault('pbrMetallicRoughness', {})
hexlin = lambda h: [float(((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]
for kv in filter(None, A.recolor.split(',')):
    k, h = kv.split('='); hit = [m for m in G['materials'] if m.get('name') == k]
    assert hit, f'재질이 없습니다: {k} / {[m.get("name") for m in G["materials"]]}'
    for m in hit: m['pbrMetallicRoughness']['baseColorFactor'] = hexlin(h) + [1]
if A.body and 'shave' in BODIES[A.body]['parts']:          # 눈 아래에 있는 수염 조각을 뺀다
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    nm = [m.get('name') for m in G['materials']]; w_ = np.unique(np.round(X, 4), axis=0, return_inverse=True)[1].ravel()[F]
    lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[w_[:, 0], w_[:, 1]], np.r_[w_[:, 1], w_[:, 2]])), (w_.max() + 1,) * 2), False)[1][w_[:, 0]]
    eye = X[F[M == nm.index('Eye')]].reshape(-1, 3).mean(0); keep = np.ones(len(F), bool)
    for c in np.unique(lab[M == nm.index('Hair')]):
        k = lab == c; v = X[F[k]].reshape(-1, 3)
        if v[:, 1].min() < eye[1] - .035 and v[:, 2].max() > eye[2] - .075 and v[:, 1].max() < eye[1] + .045: keep &= ~k
    F, M = F[keep], M[keep]
if A.body and 'barearms' in BODIES[A.body]['parts']:       # 소매를 맨팔로
    nm = [m.get('name') for m in G['materials']]; aj = [i for i, j in enumerate(joints) if re.match(r'(UpperArm|LowerArm)\.', G['nodes'][j].get('name', ''))]
    armw = np.where(np.isin(J, aj), W, 0).sum(1); k = (M == nm.index('Blue')) & (armw[F].mean(1) > .5); M[k] = nm.index('Skin')
if A.body:
    B = dict(belly=0, back=0, wide=1, chest=1, neck=1, arm=1, fore=1, leg=1, shin=1, hand=1, foot=1, head=1, armlen=1, armR=1, hip=0, headfwd=0, headdown=0, sho=0) | BODIES[A.body]
    ix = {n: i for i, n in enumerate(jn)}; at_ = lambda n: JP[ix[n]]
    axis = at_('Abdomen') * [0, 0, 1]
    def torso(x, legs=0):
        y = x[:, 1]; g = np.exp(-((y - 1.06) / .22) ** 2); up = ss_(1.12, 1.36, y); low = ss_(.98, .80, y)
        w = 1 + (B['wide'] - 1) * np.maximum(g, .75 * ss_(1.2, 1.0, y) * (1 - .55 * low)) * (1 - up) + (B['chest'] - 1) * up
        d = x - axis; fr = d[:, 2] > 0
        kz = np.where(fr, 1 + B['belly'] * g + (B['chest'] - 1) * .7 * up, 1 + B['back'] * np.maximum(g, up) + (B['wide'] - 1) * .3 * (1 - up))
        return np.stack([d[:, 0] * w, y, axis[2] + d[:, 2] * kz], 1)
    ss_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    rules = {}
    def bone(a, b, k, length=1):                          # 뼈 축을 따라서는 length 배, 둘레로는 k 배
        i, o = ix[a], JP[ix[a]].copy(); ax = JP[ix[b]] - o; ax /= np.linalg.norm(ax)
        def f(x):
            t = (x - o) @ ax; return o + JD[i] + ax * (t * length)[:, None] + (x - o - t[:, None] * ax) * k
        rules[i] = f; return f
    def ball(names, c, k, d):
        for n in names: JD[ix[n]] = (JP[ix[n]] - c) * (k - 1) + d; rules[ix[n]] = lambda x: c + (x - c) * k + d
    for s, side in ((1, 'L'), (-1, 'R')):
        m = B['armR'] if side == 'R' else 1; u, l, w = (f'{n}.{side}' for n in ('UpperArm', 'LowerArm', 'Wrist'))
        JD[ix[u]] = torso(at_(u)[None])[0] - at_(u) + [s * B['sho'], 0, 0]
        JD[ix[l]] = bone(u, l, B['arm'] * m, B['armlen'])(at_(l)[None])[0] - at_(l)
        JD[ix[w]] = bone(l, w, B['fore'] * m, B['armlen'])(at_(w)[None])[0] - at_(w)
        kids = [w]; [kids.append(jn[joints.index(c)]) for n in kids for c in G['nodes'][joints[ix[n]]].get('children', []) if c in joints]
        ball(kids, at_(w).copy(), B['hand'] * (1 + (m - 1) * .6), JD[ix[w]].copy())
        out_ = np.array([s * B['hip'], 0, 0.])
        for n in ('UpperLeg', 'LowerLeg'): JD[ix[f'{n}.{side}']] = out_
        bone(f'UpperLeg.{side}', f'LowerLeg.{side}', B['leg']); bone(f'LowerLeg.{side}', f'Foot.{side}', B['shin'])
        for n in (f'Foot.{side}', f'PT.{side}'):
            if n in ix:
                c = at_(f'Foot.{side}') * [1, 0, 1]; JD[ix[n]] = out_
                rules[ix[n]] = lambda x, c=c, o=out_: c + (x - c) * B['foot'] + o
            else: shift[n] = out_                         # 스킨에는 없지만 동작에 쓰이는 뼈
    hd = np.array([0, -B['headdown'], B['headfwd']]); JD[ix['Neck']] = hd * .4
    bone('Neck', 'Head', B['neck']); ball([n for n in ('Head', 'Head_end') if n in ix], at_('Head').copy(), B['head'], hd)
    def deform(x):
        o = np.zeros_like(x)
        for j in np.unique(J[W > 0]):
            wj = np.where(J == j, W, 0).sum(1); k = wj > 0
            o[k] += rules.get(j, torso)(x[k]) * wj[k][:, None]
        return o
    Y = deform(X); e = 1e-3; Jm = np.stack([(deform(X + np.eye(3)[a] * e) - Y) / e for a in range(3)], 2)
    N = np.einsum('vba,vb->va', np.linalg.pinv(Jm), N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    X = Y; JP += JD

    # ----- 괴물 부위: 표면을 찾아 붙이고 한 뼈에만 묶는다 -----
    skin_i = next((i for i, m in enumerate(G['materials']) if m.get('name') == 'Skin'), 0)
    def mat(name, h):
        for i, m in enumerate(G['materials']):
            if m['name'] == name: return i
        G['materials'].append({'name': name, 'pbrMetallicRoughness': {'baseColorFactor': hexlin(h) + [1]}}); return len(G['materials']) - 1
    ray = trimesh.Trimesh(X, F, process=False).ray
    def surf(o, d):
        o, d = np.array(o, float), np.array(d, float); loc, *_ = ray.intersects_location((o - d * 1.5)[None], d[None], multiple_hits=False)
        return loc[0] if len(loc) else o
    new = []
    def add(tri, joint, m): new.append((np.asarray(tri, float).reshape(-1, 3), ix[joint], m))
    def cone(base, direc, length, rad, joint, m, bend=(0, 0, 0), sides=6, seg=4, flat=1., tip=0.):
        """base 에서 direc 으로 뻗고 bend 쪽으로 휘는 뿔. flat < 1 이면 납작한 귀 모양"""
        base, direc, bend = map(lambda a: np.array(a, float), (base, direc, bend)); direc /= np.linalg.norm(direc)
        t = np.linspace(0, 1, seg + 1); c = base - direc * rad * .5 + direc * (length * t)[:, None] + bend * (length * t ** 2)[:, None]
        rings = []
        for i in range(seg + 1):
            ax = c[min(i + 1, seg)] - c[max(i - 1, 0)]; ax /= np.linalg.norm(ax)
            u = np.cross(ax, [0, 0, 1.] if abs(ax[2]) < .9 else [0, 1., 0]); u /= np.linalg.norm(u); v = np.cross(ax, u)
            a = np.arange(sides) / sides * 2 * np.pi; r_ = rad * max(tip, 1 - t[i]) ** (.8 if flat == 1 else .5)
            rings.append(c[i] + r_ * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v * flat))
        tri = []
        for i in range(seg):
            for k in range(sides):
                k2 = (k + 1) % sides; a, b, c_, d = rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]; tri += [a, b, c_]
                if i < seg - 1 or tip: tri += [a, c_, d]
        if tip: tri += [q_ for k in range(sides) for q_ in (rings[-1][k], rings[-1][(k + 1) % sides], rings[-1].mean(0))]
        add(tri, joint, m)
    H = JP[ix['Head']]; K = B['head']; vm_ = np.zeros(len(X), int); vm_[F.ravel()] = np.repeat(M, 3)
    eyes = [i for i, m in enumerate(G['materials']) if m['name'] == 'Eye']; hv = X[np.isin(vm_, eyes)] if eyes else X[(J[:, 0] == ix['Head'])]
    ec = hv.mean(0); bone_m = lambda: mat('Horn', '#e9dcae')
    for s in (1, -1):
        for part in B['parts']:
            if part == 'horns':
                b = surf([s * .062 * K, ec[1] + .075 * K, ec[2] - .07 * K], [-s, -.55, 0]); cone(b, [s, .45, .1], .17 * K, .034 * K, 'Head', bone_m(), bend=[-s * .35, .75, .1], seg=5)
            if part == 'tusks':
                b = surf([s * .030 * K, ec[1] - .078 * K, 1], [0, 0, -1]); cone(b, [s * .3, .55, .9], .070 * K, .014 * K, 'Head', bone_m(), bend=[0, .7, -.2], sides=5)
            if part == 'ears':
                b = surf([s * .05 * K, ec[1] - .005 * K, ec[2] - .075 * K], [-s, 0, 0]); cone(b, [s, .28, -.35], .19 * K, .042 * K, 'Head', skin_i, bend=[0, .12, -.1], flat=.35)
            if part == 'earsdown':
                b = surf([s * .06 * K, ec[1] + .05 * K, ec[2] - .06 * K], [-s, -.2, 0]); cone(b, [s, .15, .1], .11 * K, .045 * K, 'Head', skin_i, bend=[.0, -.8, .3], flat=.35)
            if part == 'claws':
                w = ix[f'Wrist.{"L" if s > 0 else "R"}']
                for n, i in ix.items():
                    if re.search(r'(Index|Middle|Ring|Pinky)[34]\.' + ('L' if s > 0 else 'R'), n):
                        d = JP[i] - JP[w]; cone(JP[i], d, .075, .008, n, bone_m(), sides=4, seg=2)
            if part == 'armspikes' and s < 0:
                a, b = JP[ix['UpperArm.R']], JP[ix['LowerArm.R']]
                for t, l in ((.05, .16), (.38, .13), (.7, .10)):
                    o = a + (b - a) * t; q_ = surf(o + [-.0, .0, 0], [.75, -.65, 0]); cone(q_, [-.75, .75, -.1], l, .036, 'UpperArm.R', bone_m(), bend=[0, .2, -.15])
    if 'snout' in B['parts']:
        b = surf([0, ec[1] - .038 * K, 1], [0, 0, -1]); cone(b, [0, -.05, 1], .055 * K, .040 * K, 'Head', skin_i, sides=8, seg=2, tip=.85)
        for s in (1, -1): cone(b + [s * .014 * K, 0, .030 * K], [0, 0, 1], .008 * K, .008 * K, 'Head', mat('Nostril', '#2a1416'), sides=5, seg=1, tip=.8)
    if 'spikes' in B['parts']:
        for y, l, jt in ((1.44, .15, 'Chest'), (1.32, .20, 'Chest'), (1.19, .17, 'Torso'), (1.07, .12, 'Abdomen')):
            for x in ((0,) if l < .16 and jt != 'Torso' else (-.075, .075)):
                b = surf([x * B['chest'], y, -1], [0, 0, 1]); cone(b, [x * 2, .35, -1], l, .040, jt, bone_m(), bend=[0, .35, 0])
    # ----- 옷과 머리카락: 정점마다 가중치가 다른 부위 -----
    near_ = cKDTree(X)
    def like(tri):                                        # 가장 가까운 몸 표면의 가중치를 그대로 쓴다
        k = near_.query(tri)[1]; return J[k], W[k]
    def mix(*jw):                                         # [(뼈 이름, 정점별 비중), ...] 최대 4개
        j = np.array([ix[n] for n, _ in jw] + [0] * (4 - len(jw))); w = np.stack([np.broadcast_to(v, jw[0][1].shape) for _, v in jw] + [np.zeros_like(jw[0][1])] * (4 - len(jw)), 1)
        return np.tile(j, (len(w), 1)), w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    soft = []
    def sheet(g, m, wfun, thick=.008, closed=False):
        """격자 점 g[행][열]을 두께 있는 천으로 만든다. 바깥면은 열 방향 × 행 방향"""
        g = np.asarray(g, float); du = np.gradient(g, axis=1); dv = np.gradient(g, axis=0)
        if closed: du = np.roll(g, -1, 1) - np.roll(g, 1, 1)
        nrm = np.cross(du, dv); nrm /= np.maximum(np.linalg.norm(nrm, axis=2, keepdims=True), 1e-9); inn = g - nrm * thick; tri = []; R_, C = g.shape[:2]
        for i in range(R_ - 1):
            for k in range(C if closed else C - 1):
                k2 = (k + 1) % C
                a, b, c, d = g[i, k], g[i, k2], g[i + 1, k2], g[i + 1, k]; tri += [a, b, c, a, c, d]
                a, b, c, d = inn[i, k], inn[i, k2], inn[i + 1, k2], inn[i + 1, k]; tri += [a, c, b, a, d, c]
        for i, flip in ((0, 1), (R_ - 1, 0)):              # 위아래 끝을 막는다
            for k in range(C if closed else C - 1):
                k2 = (k + 1) % C; a, b, c, d = g[i, k], g[i, k2], inn[i, k2], inn[i, k]; tri += [a, c, b, a, d, c] if flip else [a, b, c, a, c, d]
        if not closed:
            for k, flip in ((0, 0), (C - 1, 1)):
                for i in range(R_ - 1): a, b, c, d = g[i, k], g[i + 1, k], inn[i + 1, k], inn[i, k]; tri += [a, c, b, a, d, c] if flip else [a, b, c, a, c, d]
        tri = np.array(tri); soft.append((tri, *wfun(tri), m))
    def ellipse(c, rx, rz, a): return np.stack([c[0] + rx * np.sin(a), np.full_like(a, c[1]), c[2] + rz * np.cos(a)], 1)
    def tube(cs, rs, m, wfun, up=(0, 0, 1), n=12, thick=.008):  # 중심선 cs 를 따라가는 통. rs = (옆, 앞뒤) 반지름
        cs = np.asarray(cs, float); g = []
        for i, c in enumerate(cs):
            ax = cs[min(i + 1, len(cs) - 1)] - cs[max(i - 1, 0)]; ax /= np.linalg.norm(ax); v = np.array(up, float); v -= ax * (v @ ax); v /= np.linalg.norm(v); u = np.cross(ax, v)
            a = np.arange(n) / n * 2 * np.pi; g.append(c + np.cos(a)[:, None] * u * rs[i][0] + np.sin(a)[:, None] * v * rs[i][1])
        sheet(np.array(g)[:, ::-1], m, wfun, thick, True)
    def legs(top, hem, k=.97):                             # 허리는 골반, 아래로 갈수록 다리를 따라간다
        cx = (JP[ix['UpperLeg.L']][0] + JP[ix['UpperLeg.R']][0]) / 2
        def f(x):
            t = ss_(top, hem + .25, x[:, 1]) * k; s = ss_(-.09, .09, x[:, 0] - cx); lo = ss_(.55, .25, x[:, 1]) * .35; left = np.where(s > .5, 1, 0)
            j = np.stack([np.full(len(x), ix['Hips']), np.full(len(x), ix['UpperLeg.L']), np.full(len(x), ix['UpperLeg.R']), np.where(left, ix['LowerLeg.L'], ix['LowerLeg.R'])], 1)
            w = np.stack([1 - t, t * s, t * (1 - s), np.zeros_like(t)], 1); d = np.abs(s - .5) * 2 * lo * t; w[:, 3] = d; w[np.arange(len(x)), np.where(left, 1, 2)] -= d
            return j, np.maximum(w, 0)
        return f
    if 'robe' in B['parts']:
        cloth, trim, belt = mat('Robe', '#e9e6dc'), mat('RobeTrim', '#1d3f63'), mat('Sash', '#8c1f24'); hipc = JP[ix['Hips']]; ax_z = axis[2]
        a = np.linspace(.10, 2 * np.pi - .10, 33); g = []
        for t in np.linspace(0, 1, 9):                    # 앞이 트인 도포 자락. 아래로 갈수록 넓고 주름이 깊다
            y = 1.04 - .74 * t; fold = 1 + .055 * t * np.cos(a * 9); o = .10 * t
            g.append(ellipse([hipc[0], y, ax_z - .01], (.176 + .115 * t) * fold, (.142 + .135 * t) * fold, a * (1 - o / np.pi) + o))
        g = np.array(g); sheet(g, cloth, legs(1.0, .30))
        for col in (slice(0, 2), slice(-2, None)):         # 자락 앞단
            sheet(g[:, col] + [0, 0, .006], trim, legs(1.0, .30), .004)
        hem = g[-2:].copy(); hem[0] = g[-1] * .75 + g[-2] * .25; sheet((hem - [hipc[0], 0, ax_z]) * [1.02, 1, 1.02] + [hipc[0], 0, ax_z], trim, legs(1.0, .30), .004)
        for s, side in ((1, 'L'), (-1, 'R')):              # 넓은 소매. 팔을 들면 아래로 처지도록 뒤쪽을 늘인다
            u, l, w_ = (JP[ix[f'{n}.{side}']] for n in ('UpperArm', 'LowerArm', 'Wrist')); arm, fore = l - u, w_ - l
            cs = [u + arm * .02 + [s * .004, 0, 0], u + arm * .5, l, l + fore * .35 + [0, 0, -.018], l + fore * .72 + [0, 0, -.045], l + fore * 1.02 + [0, 0, -.065]]
            rs = [(.074, .080), (.068, .074), (.066, .076), (.066, .092), (.070, .122), (.076, .150)]
            def wf(x, u=u, l=l, arm=arm, side=side):
                k = ss_(-.05, .05, (x - l) @ (fore / np.linalg.norm(fore))); sh = ss_(.05, -.03, (x - u) @ (arm / np.linalg.norm(arm))) * .6
                return mix((f'UpperArm.{side}', (1 - k) * (1 - sh)), (f'LowerArm.{side}', k), ('Chest', (1 - k) * sh))
            tube(cs, rs, cloth, wf, n=14)
            tube([cs[-2] * .25 + cs[-1] * .75, cs[-1] + (cs[-1] - cs[-2]) * .06], [(.079, .147), (.081, .156)], trim, wf, n=14, thick=.012)
        for s, off in ((-1, .008), (1, .015)):              # 엇갈린 깃
            g = []
            for t in np.linspace(0, 1, 9):
                y = 1.455 - .41 * t; x0 = s * (.070 - .135 * t); g.append([surf([x0 + d, y, 1], [0, 0, -1]) + [0, 0, off] for d in (-.024, 0, .024)])
            sheet(np.array(g), trim, like, .006)
        ba = np.arange(24) / 24 * 2 * np.pi; waist = lambda x: mix(('Abdomen', ss_(.98, 1.08, x[:, 1])), ('Hips', ss_(1.08, .98, x[:, 1])))
        sheet(np.array([ellipse([hipc[0], y, ax_z - .004], rx, rz, ba) for y, rx, rz in ((1.09, .172, .138), (1.045, .180, .146), (1.0, .184, .150))]), belt, waist, .012, True)
        for dx, ln in ((.035, .42), (.085, .34)):           # 늘어뜨린 허리끈
            g = [[[hipc[0] + dx + d + .012 * np.sin(t * 5), 1.03 - ln * t, ax_z + .165 + .105 * t] for d in (-.020, .020)] for t in np.linspace(0, 1, 7)]
            sheet(g, belt, legs(1.0, .30), .005)
    if 'topknot' in B['parts']:
        g = [[surf([H[0] + dx, ec[1] - .078 + dy - 3 * dx * dx, 1], [0, 0, -1]) + [0, 0, .0025] for dx in np.linspace(-.019, .019, 5)] for dy in (.0025, -.0025)]
        sheet(np.array(g), mat('Lip', '#6b352c'), lambda x: mix(('Head', np.ones(len(x)))), .002)          # 입
        hair = next(i for i, m in enumerate(G['materials']) if m['name'] == 'Hair'); pin = mat('Pin', '#d9a52b'); band = mat('Sash', '#8c1f24')
        hx = X[(J[:, 0] == ix['Head']) & (X[:, 1] > ec[1])]; top = hx[:, 1].max(); cz = (hx[:, 2].min() + hx[:, 2].max()) / 2; bk = hx[:, 2].min(); hc = np.array([H[0], top - .03, cz - .045])
        headw = lambda x: mix(('Head', np.ones(len(x))))
        t = np.linspace(0, 1, 7); d = np.array([0, .9, -.45]); d /= np.linalg.norm(d)
        tube([hc + d * .115 * k for k in t], [(r_, r_) for r_ in (.030, .026, .034, .045, .045, .034, .006)], hair, headw, n=10, thick=.004)   # 상투
        tube([hc + d * .115 * k for k in (.10, .30)], [(.034, .034), (.034, .034)], pin, headw, n=10)
        cone(hc + d * .055 + [-.095, 0, 0], [1, .08, 0], .19, .007, 'Head', pin, tip=.7, sides=6)                     # 비녀
        flow = lambda x: mix(('Head', ss_(1.44, 1.56, x[:, 1])), ('Neck', .35 * ss_(1.56, 1.44, x[:, 1])), ('Chest', ss_(1.56, 1.40, x[:, 1])))
        for x0, r0, ln, dz in ((0, .052, .60, 0), (-.045, .036, .50, .012), (.045, .036, .52, .012), (-.075, .022, .36, .045), (.075, .022, .38, .045)):   # 등으로 흐르는 긴 머리
            t = np.linspace(0, 1, 9); c = np.stack([H[0] + x0 * (1 + .5 * t) + .012 * np.sin(t * 6 + x0 * 40), top - .055 - ln * t, bk + .030 + dz - .075 * np.sin(np.minimum(t * 1.7, 1.57))], 1)
            tube(c, [(r0 * v, r0 * .55 * v) for v in (.5, .95, 1.1, 1.1, 1.05, .95, .8, .5, .06)], hair, flow, n=8, thick=.003)
        for s in (1, -1):                                   # 귀 앞 옆머리
            t = np.linspace(0, 1, 6); tube(np.stack([H[0] + s * (.082 + .010 * np.sin(t * 3)), ec[1] + .045 - .20 * t, ec[2] - .030 + .018 * t], 1), [(.012 * v, .017 * v) for v in (.7, 1, 1, .8, .5, .05)], hair, headw, n=6, thick=.002)
        hr = trimesh.Trimesh(X, F, process=False).ray; g = []
        for y in (ec[1] + .062, ec[1] + .040):               # 이마 띠
            row = []
            for a in np.arange(24) / 24 * 2 * np.pi:
                dd = np.array([np.sin(a), 0, np.cos(a)]); o = np.array([H[0], y, cz]) + dd; loc, *_ = hr.intersects_location(o[None], -dd[None], multiple_hits=False); row.append(loc[0] + dd * .006)
            g.append(row)
        sheet(g, band, headw, .004, True)
    if 'backswords' in B['parts']:
        wood, metal, wrap = mat('Scabbard', '#1b1d26'), mat('Guard', '#d9a52b'), mat('Sash', '#8c1f24'); chestw = lambda x: mix(('Chest', np.full(len(x), .7)), ('Torso', np.full(len(x), .3)))
        for s, dz in ((1, 0), (-1, -.035)):                 # 등에 엇갈려 멘 칼 두 자루. 손잡이가 어깨 위로 나온다
            top_, end = np.array([s * .235, 1.60, -.115 + ax_z + dz]), np.array([-s * .20, .86, -.215 + ax_z + dz]); d = end - top_
            tube([top_, top_ + d * .19], [(.013, .017)] * 2, wrap, chestw, n=8); tube([top_ + d * .19, top_ + d * .205], [(.030, .040)] * 2, metal, chestw, n=8)
            tube([top_ + d * .205, top_ + d * .6, end], [(.015, .026), (.015, .026), (.012, .020)], wood, chestw, n=8); tube([end - d * .03, end + d * .01], [(.017, .025), (.015, .022)], metal, chestw, n=8)
    if 'cape' in B['parts']:
        red = mat('Cape', '#8f1d1a'); g = []
        back = min(surf([axis[0], y, -1], [0, 0, 1])[2] for y in (1.40, 1.32, 1.24, 1.16))
        for t in np.linspace(0, 1, 11):
            y = 1.47 - 1.08 * t; row = []
            for v in np.linspace(-1, 1, 21):               # 어깨를 감싸고 아래로 갈수록 뒤로 흐르며 주름진다
                row.append([axis[0] + v * (.205 + .075 * t), y - .03 * v * v, back - .030 - .10 * t - .020 * t * np.cos(v * 13) + (.13 - .05 * t) * abs(v) ** 2.5])
            g.append(row)
        def capew(x):
            k = ss_(1.35, .85, x[:, 1]); lg = ss_(.95, .45, x[:, 1]) * .55; s = ss_(-.12, .12, x[:, 0])
            return mix(('Chest', 1 - k), ('Hips', k * (1 - lg)), ('UpperLeg.L', k * lg * s), ('UpperLeg.R', k * lg * (1 - s)))
        sheet(np.array(g)[:, ::-1], red, capew, .012)
    if 'fur' in B['parts']:
        fur, dark = mat('Fur', '#7a5a3c'), mat('FurDark', '#4c3524')
        for i, a in enumerate(np.linspace(-2.75, 2.75, 30)):  # 목 뒤와 어깨를 두르는 털
            for k, (rr, y, ln) in enumerate(((.78, 1.485, .11), (1.0, 1.455, .12))):
                p0 = np.array([axis[0] + .235 * rr * np.sin(a + k * .1), y, axis[2] + .015 - .135 * rr * np.cos(a + k * .1)])
                cone(p0, [np.sin(a) * .8, -.35 - .25 * k, -np.cos(a) * .8], ln, .036, 'Chest', fur if (i + k) % 2 else dark, bend=[0, -.5, 0], sides=5, seg=2)
    for tri, jj, ww, m in soft:
        n0 = len(X); nn = np.cross(tri[1::3] - tri[0::3], tri[2::3] - tri[0::3]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
        X = np.concatenate([X, tri]); N = np.concatenate([N, np.repeat(nn, 3, 0)]); k = len(tri)
        J = np.concatenate([J, jj]); W = np.concatenate([W, ww]); F = np.concatenate([F, np.arange(n0, n0 + k).reshape(-1, 3)]); M = np.concatenate([M, np.full(k // 3, m)])
    for tri, jt, m in new:
        n0 = len(X); nn = np.cross(tri[1::3] - tri[0::3], tri[2::3] - tri[0::3]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
        ctr = tri.mean(0); out_n = nn
        X = np.concatenate([X, tri]); N = np.concatenate([N, np.repeat(out_n, 3, 0)]); k = len(tri)
        J = np.concatenate([J, np.tile([[jt, 0, 0, 0]], (k, 1))]); W = np.concatenate([W, np.tile([[1., 0, 0, 0]], (k, 1))])
        F = np.concatenate([F, np.arange(n0, n0 + k).reshape(-1, 3)]); M = np.concatenate([M, np.full(k // 3, m)])

# 바뀐 자세를 새 바인드 자세로 저장하고, 뼈 위치와 위치 애니메이션을 같은 만큼 옮긴다
P = (X / SC + [0, Y0, 0]).astype('f4'); NW = JW.copy(); NW[:, :3, 3] += JD / SC; ibm = np.linalg.inv(NW)
tdelta = {}
newW = {j: NW[i] for i, j in enumerate(joints)}
for i, nd in enumerate(G['nodes']):
    d = JD[joints.index(i)] / SC if i in joints else shift.get(nd.get('name'), np.zeros(3)) / SC
    pd = JD[joints.index(parent[i])] / SC if parent.get(i) in joints else np.zeros(3)
    dl = np.linalg.solve(world(parent[i])[:3, :3], d - pd) if i in parent else d - pd
    if np.abs(dl).max() > 1e-9: tdelta[i] = dl
for i, dl in tdelta.items(): G['nodes'][i]['translation'] = (np.array(G['nodes'][i].get('translation', [0, 0, 0])) + dl).tolist()

# ---------- 잉크를 넣을 모서리 찾기 ----------
_, weld = np.unique(np.round(X, 4), axis=0, return_inverse=True); weld = weld.ravel()
V = np.zeros((weld.max() + 1, 3)); V[weld] = X; WF = weld[F]
fn = np.cross(V[WF[:, 1]] - V[WF[:, 0]], V[WF[:, 2]] - V[WF[:, 0]])
fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
fc = V[WF].mean(1); edges = {}
for fi, t in enumerate(WF):
    for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
        if a != b: edges.setdefault((min(a, b), max(a, b)), []).append(fi)
ink, wear = [], []
for (a, b), fs in edges.items():
    if any('eye' in G['materials'][M[k]].get('name', '').lower() for k in fs): continue      # 눈은 선에 묻히지 않게
    if len(fs) != 2: ink.append((a, b)); continue
    f, g = fs; ang = np.degrees(np.arccos(np.clip(fn[f] @ fn[g], -1, 1))); convex = (fc[g] - fc[f]) @ fn[f] < 0
    if M[f] != M[g] or ang > (75 if convex else 38): ink.append((a, b))
    elif convex and ang > 38: wear.append((a, b))
def sample(es):
    out = [V[a] + (V[b] - V[a]) * np.linspace(0, 1, max(2, int(np.linalg.norm(V[b] - V[a]) / 0.0015)))[:, None] for a, b in es]
    return cKDTree(np.concatenate(out)) if out else cKDTree(np.full((1, 3), 99.))
inkT, wearT = sample(ink), sample(wear)

# ---------- UV 펼치기 + 텍셀별 위치 ----------
S = A.size; at = xatlas.Atlas(); at.add_mesh(X.astype('f4'), F.astype('u4'), N.astype('f4'))
co, po = xatlas.ChartOptions(), xatlas.PackOptions(); po.resolution = S; po.padding = 4; po.bilinear = True
at.generate(co, po); vm, UF, UV = at[0]; UV = UV * [at.width / S, at.height / S] if max(at.width, at.height) <= S else UV
fid = np.full((S, S), -1, 'i4'); bary = np.zeros((S, S, 3), 'f4')
for i, t in enumerate(UF):
    a, b, c = UV[t] * S - 0.5; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2
    x0, y0 = np.maximum(lo, 0); x1, y1 = np.minimum(hi, S); xs, ys = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
    d = (b[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(b[1]-a[1])
    if abs(d) < 1e-9 or not xs.size: continue
    v = ((xs-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(ys-a[1])) / d; w = ((b[0]-a[0])*(ys-a[1]) - (xs-a[0])*(b[1]-a[1])) / d; u = 1 - v - w
    m = (u >= -1e-4) & (v >= -1e-4) & (w >= -1e-4)
    fid[ys[m], xs[m]] = i; bary[ys[m], xs[m]] = np.stack([u, v, w], -1)[m]
mask = fid >= 0; f = fid[mask]; T = UF[f]; bc = bary[mask][:, :, None]
p = (X[vm][T] * bc).sum(1); q = fn[f]                    # xatlas 는 면 순서를 유지한다

# ---------- 붓질 재료 ----------
def hash3(i): return (np.sin(i @ np.array([127.1, 311.7, 74.7]) + A.seed * 17.3) * 43758.5453) % 1
def noise(x):
    i = np.floor(x); r = x - i; r = r * r * (3 - 2 * r); o = 0
    for c in range(8):
        k = np.array([c & 1, c >> 1 & 1, c >> 2]); o = o + hash3(i + k) * np.prod(np.where(k, r, 1 - r), 1)
    return o
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# 가려진 정도(AO): 일부 점에서 광선을 쏘고 가까운 점끼리 섞는다
pick = rng.choice(len(p), min(24000, len(p)), False); R = 40
z = rng.normal(size=(len(pick), R, 3)); z /= np.linalg.norm(z, axis=2, keepdims=True); z += q[pick][:, None] * 1.02
z /= np.linalg.norm(z, axis=2, keepdims=True); mesh = trimesh.Trimesh(V, WF, process=False)
org = np.repeat(p[pick] + q[pick] * 0.003, R, 0); loc, ri, _ = mesh.ray.intersects_location(org, z.reshape(-1, 3), multiple_hits=False)
occ = np.zeros(len(org)); occ[ri] = np.clip(1 - np.linalg.norm(loc - org[ri], axis=1) / 0.28, 0, 1)
occ = occ.reshape(-1, R).mean(1); _, near = cKDTree(np.hstack([p[pick], q[pick] * 0.05])).query(np.hstack([p, q * 0.05]), k=6)
ao = 1 - np.clip(occ[near].mean(1) * 1.7, 0, 1)

mats = G['materials']; names = [m.get('name', '').lower() for m in mats]
lin = np.array([m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3] for m in mats])
srgb = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - .055)
lum = srgb @ [.3, .59, .11]; srgb = np.clip(lum[:, None] + (srgb - lum[:, None]) * A.sat, 0, 1)
srgb = srgb * 0.80 + 0.17                                  # 검은 옷도 잉크 선이 보이도록 살짝 띄운다
mid = M[f]; is_skin = np.array(['skin' in s for s in names])[mid]; is_eye = np.array(['eye' in s for s in names])[mid]
col = srgb[mid].copy()

if A.paint and any(s == 'eye' for s in names):
    eye = fc[[names[k] == 'eye' for k in M]]; c = eye.mean(0); band = np.abs(p[:, 1] - c[1] + (noise(p * 45) - .5) * .022)
    k = is_skin & (band < .021) & (np.abs(p[:, 2] - c[2]) < .13)
    drip = is_skin & (p[:, 1] < c[1]) & (p[:, 1] > c[1] - .075 * noise(p * [70, 0, 0] + 3)) & (np.abs(p[:, 0] - c[0]) < .07) & (q[:, 2] * np.sign(c[2] - V[:, 2].mean()) > .1)
    col[k | drip] = np.array([int(A.paint[i:i + 2], 16) for i in (1, 3, 5)]) / 255

patch = noise(p * 9) * .6 + noise(p * 23) * .4
col *= np.select([patch > .60, patch < .40], [1.12, .87], 1.)[:, None]            # 덧칠한 듯한 얼룩
dirt = ss(.50, .62, noise(p * 14 + 5) * .7 + ss(.75, 0, p[:, 1]) * .42) * np.where(is_skin, .35, .55)
col = col * (1 - dirt[:, None]) + np.array([.36, .26, .17]) * dirt[:, None]
shade = np.select([ao + (patch - .5) * .22 < .38, ao + (patch - .5) * .22 < .62], [.50, .74], 1.)
col *= shade[:, None] ** np.array([1.05, 1.0, .86])

def lines(d, w): return 1 - ss(w, w + .0011, d)
ang = np.where((np.abs(q[:, 0]) > np.abs(q[:, 2]))[:, None], p[:, [2, 1]], p[:, [0, 1]])
h = ang @ [.77, .64] + (noise(p * 12) - .5) * .02; cell = np.abs((h / .0135) % 1 - .5) * .0135
hatch = lines(cell, .0021 * ss(.30, .7, noise(p * 30 + 2))) * ss(.66, .50, ao + (patch - .5) * .2)
wr = np.abs(noise(p * [11, 17, 11] + 9 + noise(p * 6)[:, None] * 2.2) - .5)       # 옷 주름처럼 휘고 끊기는 선
wrinkle = (1 - ss(.012, .030, wr)) * ss(.55, .66, noise(p * 10 + 31)) * np.where(is_skin, .35, .9)
de, _ = wearT.query(p); worn = (1 - ss(.003, .0065, de)) * ss(.36, .52, noise(p * 38 + 7))
col = col + (np.clip(col * 1.35 + .16, 0, 1) - col) * (worn * .85)[:, None]
di, _ = inkT.query(p); edge = lines(di, .0012 + .0034 * noise(p * 26 + 13) ** 1.3)
dark = np.clip(np.maximum.reduce([hatch * .72, wrinkle * .78, edge * .96]) * np.where(is_eye, .25, 1), 0, 1)
col = col * (1 - dark[:, None]) + np.array([.055, .045, .05]) * dark[:, None]

img = np.zeros((S, S, 3)); img[mask] = np.clip(col, 0, 1)
idx = distance_transform_edt(~mask, return_distances=False, return_indices=True); img = img[tuple(idx)]   # 이음새 번짐 방지
png = io.BytesIO(); Image.fromarray((img * 255 + .5).astype('u1')).save(png, 'PNG')

# ---------- GLB 쓰기 ----------
buf = bytearray(); views, accs = [], []
def view(b):
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}); buf.extend(b); return len(views) - 1
def put(a, ct, ty, mm=False):
    a = np.asarray(a, DT[ct]); o = {'bufferView': view(a.tobytes()), 'componentType': ct, 'count': len(a), 'type': ty}
    if mm: o['min'] = a.reshape(len(a), -1).min(0).tolist(); o['max'] = a.reshape(len(a), -1).max(0).tolist()
    accs.append(o); return len(accs) - 1
prim = {'attributes': {'POSITION': put(P[vm], 5126, 'VEC3', True), 'NORMAL': put(N[vm], 5126, 'VEC3'), 'TEXCOORD_0': put(UV, 5126, 'VEC2'),
        'JOINTS_0': put(J[vm], 5123, 'VEC4'), 'WEIGHTS_0': put(W[vm], 5126, 'VEC4')}, 'indices': put(UF.reshape(-1, 1), 5125, 'SCALAR'), 'material': 0}
want = A.clips.split(','); anims = []
for name in want:
    a = next((a for a in G['animations'] if a['name'].split('|')[-1] == name), None)
    if not a: print('없는 동작:', name); continue
    move = {c['sampler']: tdelta[c['target']['node']] for c in a['channels'] if c['target']['path'] == 'translation' and c['target'].get('node') in tdelta}
    assert all(s.get('interpolation', 'LINEAR') != 'CUBICSPLINE' for s in a['samplers'])
    sm = [{'input': put(acc(s['input']), 5126, 'SCALAR', True), 'output': put(acc(s['output']) + move.get(k, 0), 5126, G['accessors'][s['output']]['type']), 'interpolation': s.get('interpolation', 'LINEAR')} for k, s in enumerate(a['samplers'])]
    anims.append({'name': name, 'samplers': sm, 'channels': a['channels']})
skin = {'joints': joints, 'inverseBindMatrices': put(ibm.transpose(0, 2, 1).reshape(-1, 16), 5126, 'MAT4')}
for i, nd in enumerate(G['nodes']):
    if 'mesh' in nd: nd.pop('mesh'); nd.pop('skin', None)
G['nodes'][skinned[0]].update(mesh=0, skin=0, name='InkMesh')
out = {'asset': {'version': '2.0', 'generator': 'ink-enemy.py'}, 'scene': 0, 'scenes': G['scenes'], 'nodes': G['nodes'], 'skins': [skin], 'animations': anims,
       'meshes': [{'primitives': [prim]}], 'textures': [{'source': 0}], 'images': [{'bufferView': view(png.getvalue()), 'mimeType': 'image/png'}],
       'materials': [{'name': 'Ink', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .9}}],
       'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(out).encode(); js += b' ' * (-len(js) % 4); buf += b'\0' * (-len(buf) % 4)
with open(A.dst, 'wb') as o:
    o.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + buf)
print(f'{A.dst}: 삼각형 {len(UF)} · 잉크 모서리 {len(ink)} · 닳은 모서리 {len(wear)} · 텍스처 사용률 {mask.mean():.0%}')
