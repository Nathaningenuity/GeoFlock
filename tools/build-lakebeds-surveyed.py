#!/usr/bin/env python3
"""Build the surveyed lake-bed grids for the cross-section (geoflock-xsect.js).

    python3 tools/build-lakebeds-surveyed.py <download dir> <repo>/textures

Writes textures/lakebeds/<Hylak_id>.png and textures/LAKEBED_SURVEY.json. Only MEASURED beds go here (echo soundings and
survey grids); modelled depths (GLOBathy) stay in LAKEBED.json and are drawn dashed as estimates.

PNG pixel: R<<8|G = depth in decimetres below the lake's surface, plus 1 (0 = no data); B = 0. Each source grid is averaged
into cells of a regular lon/lat grid (the depth of a cell is the mean of the source depths in it, so the grid's deepest cell
is a little shallower than the deepest sounding; both are recorded: smax/sat and gmax/gat).

Needs numpy, pillow, tifffile, pyproj. Inputs (download once, not kept in the repo), under <download dir>:
  noaa_greatlakes/x_<lake>/<lake>_lld/<lake>_lld.tif|.tfw
      NOAA NCEI Great Lakes Bathymetry, 3 arc-second, public domain:
      https://www.ngdc.noaa.gov/mgg/greatlakes/<lake>/data/geotiff/<lake>_lld.geotiff.tar.gz  (lake = superior, michigan,
      huron, erie, ontario). Values are metres relative to the lake's Low Water Datum (IGLD 1985), negative under water.
  glwnb_harvard/x/Bathymetric_Rasters/Lake_<Name>_Analytical_ras.tif|.tfw
      HRBS-GLWNB 2020, Hamilton S.E. et al. 2022, "High-resolution bathymetries and shorelines for the Great Lakes of the
      White Nile basin", Scientific Data 9:642. Harvard Dataverse doi:10.7910/DVN/ITCOGT, file Bathymetric_Rasters.7z, CC0 1.0.
      100 m rasters of depth (m) from about 18 million echo soundings (2017-2020).
  swissbathy3d/<lake>.zip
      swisstopo swissBATHY3D (ESRI ASCII grid zips, LV95/LN02 bed heights, 1-3 m), Swiss open government data (free use,
      the source must be given): https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbathy3d/items
      Bed heights are turned into depths with the lake's mean level (Geneva 372.0 m, Constance 395.3 m).
      Lago Maggiore is left out: swissBATHY3D covers only its Swiss north end, not the deep Italian part.
"""
import sys, os, io, json, zipfile
import numpy as np, tifffile, pyproj
from PIL import Image

class Acc:
    def __init__(s, w, so, e, n, cs):
        s.w = np.floor(w / cs) * cs; s.n = np.ceil(n / cs) * cs; s.cs = cs
        s.nx = int(round((np.ceil(e / cs) * cs - s.w) / cs)); s.ny = int(round((s.n - np.floor(so / cs) * cs) / cs))
        s.sum = np.zeros(s.ny * s.nx); s.cnt = np.zeros(s.ny * s.nx); s.mx = -1; s.mxat = None
    def add(s, lon, lat, d):
        m = np.isfinite(d) & np.isfinite(lon) & np.isfinite(lat); lon, lat, d = lon[m], lat[m], d[m]
        if not d.size: return
        k = np.argmax(d)
        if d[k] > s.mx: s.mx = float(d[k]); s.mxat = (float(lon[k]), float(lat[k]))
        i = np.floor((lon - s.w) / s.cs).astype(int); j = np.floor((s.n - lat) / s.cs).astype(int)
        ok = (i >= 0) & (i < s.nx) & (j >= 0) & (j < s.ny); idx = j[ok] * s.nx + i[ok]
        np.add.at(s.sum, idx, d[ok]); np.add.at(s.cnt, idx, 1)
    def grid(s):
        g = np.full(s.ny * s.nx, np.nan); m = s.cnt > 0; g[m] = s.sum[m] / s.cnt[m]; return g.reshape(s.ny, s.nx)

def write(path, g):
    v = np.where(np.isfinite(g), np.clip(np.round(np.maximum(g, 0) * 10) + 1, 1, 65535), 0).astype(np.uint32)
    rgb = np.zeros(g.shape + (3,), np.uint8); rgb[..., 0] = v >> 8; rgb[..., 1] = v & 255
    Image.fromarray(rgb, 'RGB').save(path, optimize=True)

def entry(acc, g, **kw):
    j, i = np.unravel_index(np.nanargmax(g), g.shape)
    e = dict(w=round(float(acc.w), 5), n=round(float(acc.n), 5), cs=acc.cs, nx=acc.nx, ny=acc.ny,
             gmax=round(float(np.nanmax(g)), 1), gat=[round(float(acc.w + (i + .5) * acc.cs), 3), round(float(acc.n - (j + .5) * acc.cs), 3)],
             smax=round(acc.mx, 1), sat=[round(acc.mxat[0], 3), round(acc.mxat[1], 3)])
    e.update(kw); return e

def main(D, T):
    os.makedirs(T + '/lakebeds', exist_ok=True); IDX = {}
    def save(hid, acc, **kw):
        g = acc.grid(); f = f'lakebeds/{hid}.png'; write(T + '/' + f, g); IDX[str(hid)] = entry(acc, g, f=f, **kw); print(kw['name'], IDX[str(hid)])
    # NOAA NCEI Great Lakes
    for l, hid, nm in [('superior', 5, 'Superior'), ('michigan', 6, 'Michigan'), ('huron', 8, 'Huron'), ('erie', 9, 'Erie'), ('ontario', 7, 'Ontario')]:
        p = f'{D}/noaa_greatlakes/x_{l}/{l}_lld/{l}_lld'
        tf = open(p + '.tfw').read().split(); cs = float(tf[0]); x0 = float(tf[4]); y0 = float(tf[5])
        a = tifffile.imread(p + '.tif').astype(np.float64); a[a <= -9998] = np.nan; a[a > 0] = np.nan
        ny, nx = a.shape; lon = x0 + np.arange(nx) * cs; lat = y0 - np.arange(ny) * cs
        acc = Acc(lon[0], lat[-1], lon[-1], lat[0], 0.01)
        for j0 in range(0, ny, 500):
            LO, LA = np.meshgrid(lon, lat[j0:j0 + 500]); acc.add(LO.ravel(), LA.ravel(), -a[j0:j0 + 500].ravel())
        save(hid, acc, name=nm, src='NOAA NCEI Great Lakes Bathymetry', lic='public domain (US Government)',
             res='3 arc-second (about 90 m) survey grid, averaged to 0.01°', url='https://www.ncei.noaa.gov/products/great-lakes-bathymetry',
             ref='depth below Low Water Datum (IGLD 1985)')
    # HRBS-GLWNB 2020
    for l, hid, cs in [('Victoria', 16, .01), ('Albert', 159, .005), ('Edward', 162, .004)]:
        p = f'{D}/glwnb_harvard/x/Bathymetric_Rasters/Lake_{l}_Analytical_ras'
        t = tifffile.TiffFile(p + '.tif'); a = t.pages[0].asarray().astype(np.float64); a[(a < -1e30) | (a < 0)] = np.nan
        wkt = t.geotiff_metadata['PCSCitationGeoKey'].split('ESRI PE String = ')[1]
        tr = pyproj.Transformer.from_crs(pyproj.CRS.from_wkt(wkt), 'EPSG:4326', always_xy=True)
        tf = open(p + '.tfw').read().split(); px = float(tf[0]); X0 = float(tf[4]); Y0 = float(tf[5])
        jj, ii = np.nonzero(np.isfinite(a)); lo, la = tr.transform(X0 + ii * px, Y0 - jj * px); lo = np.asarray(lo); la = np.asarray(la)
        acc = Acc(lo.min() - cs, la.min() - cs, lo.max() + cs, la.max() + cs, cs); acc.add(lo, la, a[jj, ii])
        save(hid, acc, name=l, src='HRBS-GLWNB 2020 (Hamilton et al. 2022, Scientific Data)', lic='CC0 1.0',
             res=f'100 m grid from echo soundings, averaged to {cs}°', url='https://doi.org/10.7910/DVN/ITCOGT', ref='depth below the surveyed lake level')
    # swisstopo swissBATHY3D
    tr = pyproj.Transformer.from_crs('EPSG:2056', 'EPSG:4326', always_xy=True)
    for z, hid, nm, lv, cs in [('lacleman', 1261, 'Geneva', 372.0, .0025), ('bodensee', 1243, 'Constance', 395.3, .0025)]:
        Z = zipfile.ZipFile(f'{D}/swissbathy3d/{z}.zip'); pts = []
        for f in Z.namelist():
            if not f.endswith('.asc'): continue
            t = Z.read(f).decode().split('\n'); h = {}
            for k in range(6): a, b = t[k].split(); h[a.lower()] = float(b)
            a = np.array(' '.join(t[6:]).split(), dtype=np.float64).reshape(int(h['nrows']), int(h['ncols']))
            a[a == h['nodata_value']] = np.nan; st = max(1, int(round(10 / h['cellsize']))); a = a[::st, ::st]; ny, nx = a.shape
            X = h['xllcorner'] + (np.arange(nx) * st + .5) * h['cellsize']; Y = h['yllcorner'] + (int(h['nrows']) - np.arange(ny) * st - .5) * h['cellsize']
            XX, YY = np.meshgrid(X, Y); m = np.isfinite(a)
            if m.any(): lo, la = tr.transform(XX[m], YY[m]); pts.append((np.asarray(lo), np.asarray(la), lv - a[m]))
        lo = np.concatenate([p[0] for p in pts]); la = np.concatenate([p[1] for p in pts]); d = np.concatenate([p[2] for p in pts])
        acc = Acc(lo.min() - cs, la.min() - cs, lo.max() + cs, la.max() + cs, cs); acc.add(lo, la, d)
        save(hid, acc, name=nm, src='swisstopo swissBATHY3D', lic='Swiss open government data: free use, source must be given',
             res=f'1 to 3 m survey grid (sampled every 10 m), averaged to {cs}°', url='https://www.swisstopo.admin.ch/en/height-model-swissbathy3d',
             ref=f'depth below a {lv} m lake level')
    json.dump(IDX, open(T + '/LAKEBED_SURVEY.json', 'w'), separators=(',', ':'), ensure_ascii=False)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
