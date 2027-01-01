# how far the outlines of the plan lie beside the buildings of the dataset, as a smooth field (metres east, north)
import json, os, numpy as np
from scipy.ndimage import map_coordinates
X0, X1, Y0, Y1 = 660100, 669200, 772450, 779550
R = json.load(open(os.environ['HATYAI_WORK'] + '/shift.json')); a, b = len(R), len(R[0])
E = np.full((a, b), np.nan); N = E.copy(); C = E.copy()
for i, row in enumerate(R):
    for j, r in enumerate(row):
        if r and r[2] > 0.5: E[i, j], N[i, j], C[i, j] = r
def calm(F):
    # the middle one of the neighbours, 5 by 5; holes filled from further away
    out = np.zeros_like(F)
    for i in range(a):
        for j in range(b):
            for k in (2, 3, 5, 9, 40):
                v = F[max(0, i - k):i + k + 1, max(0, j - k):j + k + 1]; v = v[~np.isnan(v)]
                if len(v) >= 6: out[i, j] = np.median(v); break
    return out
E, N = calm(E), calm(N)
def shift(e, n):
    # at a place of the plan: how far to go from there to the same place in the dataset
    i = (Y1 - np.asarray(n)) / 350 - 1; j = (np.asarray(e) - X0) / 350 - 1
    return map_coordinates(E, [i, j], order=1, mode='nearest'), map_coordinates(N, [i, j], order=1, mode='nearest')
if __name__ == '__main__':
    for i in range(0, a, 2): print(' '.join('%5.1f,%4.1f' % (E[i, j], N[i, j]) for j in range(0, b, 2)))
