# Plans and maps

A plan is UTF-8 JSON. Start small and move one feature at a time.

```json
{
  "title": "Old Wharf",
  "subtitle": "RIVER DISTRICT",
  "credit": "Illustrative sketch",
  "size": [60, 36],
  "seed": 18,
  "roads": [
    [[-29, -6], [0, -5], [29, -7]],
    [[-29, 7], [0, 8], [29, 6]],
    [[-9, -16], [-9, 16]]
  ],
  "rivers": [[[-30, 0], [0, 1], [30, -1]]],
  "landmarks": [{"kind": "market", "at": [8, 12], "yaw": 4}],
  "walls": ["#ffe4ba", "#dc926d", "#83bfaa"],
  "roofs": ["#ad4427", "#ca693c", "#436e71"]
}
```

- Origin is the board center. X increases east, Z south. Each size dimension is 12–120 units. At least one road of two or more distinct consecutive points is required. Board limits apply to the centerlines. Leave a path's half-width at exposed edges or end it perpendicular to the edge.
- Use an integer seed. Colors are six-digit hex. Change one palette at a time and compare with the same camera. Houses and trees are placed procedurally.
- Landmark kinds are `temple`, `church`, `market`. The facade faces +Z at yaw zero, +X at 90 degrees. A 5.9 × 5.4 plaza is centered at each anchor. Allow 4 units to edges, 4.5 to nearby road centers, 6.5 to river centers and 8 between landmark centers. Manually placed landmarks take priority. The renderer does not move them to resolve overlaps.

## Import a small district

Use a local WGS84 GeoJSON FeatureCollection. The included [fictional canal](../assets/garden.geojson) is a runnable example. Supply longitude then latitude. Use the following properties.

| Geometry | Properties |
| --- | --- |
| LineString or MultiLineString | `kind` = `road` or `river`. A truthy `highway` or `waterway` is also recognized. |
| Point | `kind` = `church`, `market` or `temple`, optional numeric `yaw` |
| Collection | Optional `title`, `subtitle`, `credit`, `seed`, `walls`, `roofs` |

Crop to one neighborhood. Filter out tiny alleys or footways that should not carry vehicles, combine connected road fragments into longer paths and convert water polygons to meaningful centerlines before importing. Polygons and unrecognized features are ignored. The input limit is 4,000 recognized vertices, 1,200 resulting segments, 30 landmarks, latitude within ±85° and a maximum local extent of 0.12 degrees after longitude correction.

The importer uses one bounding-box center and a local cosine correction for longitude. It scales both axes together so the long extent spans 72 units plus margins. Review the converted JSON for roads that fall too close together at toy scale. Remove unintended bridges. If geographic precision is essential, use an appropriate projected coordinate system upstream and retain the original geometry separately.

Keep a visible source credit for real data. For OpenStreetMap, set `credit` to `© OpenStreetMap contributors · https://www.openstreetmap.org/copyright` and review the [source terms](https://www.openstreetmap.org/copyright) for your use and any data redistribution. Keep source data licensing separate from the MIT code. Use only data you can share. Exported HTML embeds the plan including labels and coordinates.
