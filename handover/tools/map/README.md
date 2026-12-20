# How the roads were made

You do not need this to build the game: `public/world/roads.json` and `stops.json` are finished. Use it only to add a stop or a road.

1. Work in a new empty folder outside the project. The scripts find the project by themselves and write scratch files where you stand.
2. Get the roads of Bangladesh: the HOTOSM export "Bangladesh Roads (OpenStreetMap Export)" on https://data.humdata.org, as parquet, saved there as `roads.parquet`. The version used was made on 2 December 2026. West Bengal is already in `handover/data/source`, from the Overpass API.
3. `pip install duckdb numpy scipy scikit-image opencv-python`
4. Edit `stops_in.py`: one line for a stop, one for each stretch of road to keep.
5. Run, in this order: `raster.py`, `roads1.py`, `roads3.py`, `roads4.py`, `region.py`. `roads4.py` writes the two files. `region.py` draws the regional map for the screens.
6. `npm run check:road` must say "all good".

Set `PYTHONHASHSEED=0` first, so two runs give the same file. The file that ships came from an earlier run: yours will have the same roads, a few metres different in places.

| Script | Does |
|---|---|
| `raster.py` | Joins the 866 land chunks into one picture: water, height, kind of ground |
| `stops_in.py` | The 76 stops and which of them a road joins |
| `roads1.py` | Finds the real way between each pair over the OpenStreetMap network |
| `roads2.py` | Joins ways that share a road, so a highway is drawn once. Used by the next two |
| `roads3.py` | Moves a road off a river that is wider in the game than in life, and finds the bridges |
| `roads4.py` | Folds short ends, thins the points, writes the files |
| `region.py` | The pixel map from the same bytes |
