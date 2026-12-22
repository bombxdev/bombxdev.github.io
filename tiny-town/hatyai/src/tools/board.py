"""Board extent shared by the generator, the DEM sampler and the places query (Hat Yai town, one scale)."""
ORIGIN = (100.4905, 7.0180)  # lon, lat of the board centre
UNITS_PER_KM = 24.0
SIZE = (212, 164)  # board width (x, east) and depth (z, south) in units
BBOX = (6.980, 100.445, 7.052, 100.535)  # south, west, north, east for the Overpass queries
B = ','.join(map(str, BBOX))
