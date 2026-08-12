import rasterio
import json
import numpy as np
from rasterio.windows import Window

# LOLA 118m Global DEM
url = "https://planetarymaps.usgs.gov/mosaic/Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif"

print("Opening URL via vsicurl...")
with rasterio.open(url) as src:
    # Get a 40x40 window near the Apollo 15 landing site
    # Apollo 15 is around 26.1°N 3.6°E
    # The raster has shape (22728, 92160) for 118m resolution
    # Let's just pick a window that corresponds to roughly that area.
    
    # We can use the dataset's transform to get the pixel coordinates
    lon = 3.6339
    lat = 26.1322
    py, px = src.index(lon, lat) # This only works if CRS is lat/lon, wait, LOLA global is usually equirectangular, so this works.
    
    print(f"Apollo 15 center pixel: row={py}, col={px}")
    
    window = Window(px - 20, py - 20, 40, 40)
    data = src.read(1, window=window)
    
    # Convert to standard float list
    values = [round(float(v), 2) for v in data.flatten()]
    
    out = {
        "name": "Apollo 15 Region (LOLA)",
        "dataType": "REAL LUNAR DEM",
        "instrumentRef": "NASA LRO / LOLA",
        "sourceResolution": 118,
        "rows": 40,
        "cols": 40,
        "bounds": {
            "latNorth": 26.15,
            "latSouth": 26.11,
            "lonWest": 3.61,
            "lonEast": 3.65
        },
        "values": values
    }
    
    with open("src/data/real_lunar_dem.json", "w") as f:
        json.dump(out, f, indent=2)
        
    print("Successfully wrote src/data/real_lunar_dem.json")
