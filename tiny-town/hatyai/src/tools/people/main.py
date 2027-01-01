import time, pickle, sys
from people import *
t0=time.time()
man, manb, woman, womanb = shapes()
figs = [Figure('male', 1.70, man, manb, None, None, None), Figure('female', 1.60, woman, womanb, None, None, None)]
atlas[..., :3] = srgb(0.5)
img, t = skins(figs)
print('skins', round(time.time()-t0,1))
cloth(0, 'clothes/male_casualsuit06', 0.60); cloth(1, 'clothes/female_casualsuit01', 0.60); shoe_picture()
build(figs[0], 'proxymeshes/male1591', 'clothes/male_casualsuit06', 'clothes/shoes05', ['short01', 'short02', 'short04', 'short03'], img, t)
build(figs[1], 'proxymeshes/female1605', 'clothes/female_casualsuit01', 'clothes/shoes05', ['bob02', 'long01', 'ponytail01', 'short02'], img, t)
print('built', round(time.time()-t0,1))
out = []
for f in figs:
    lighter(f); print('lighter', round(time.time()-t0,1))
    shade(f); print('shade', round(time.time()-t0,1))
    out.append(bake(f))
    V, I = out[-1]
    print('corners', len(V['P']), 'triangles', [len(i)//3 for i in I])
    for l in range(VERSIONS):
        c = np.bincount(V['part'][I[l][::3]], minlength=len(PARTS)); print('  L%d' % l, {PARTS[i]: int(n) for i, n in enumerate(c) if n}, 'corners used', len(np.unique(I[l])))
pickle.dump((out, [(f.k.p, f.k.z, f.k.o, f.k.hip) for f in figs], atlas, img, t), open(OUT + '/baked.pickle', 'wb'))
Image.fromarray((atlas*255).clip(0,255).astype(np.uint8)).save(OUT + '/atlas.png')
