# 3D models (served at /assets/models/)

Mapped building models (auto-loaded, any missing id falls back to the procedural model):
house_small, house_medium, house_large, factory_mfg, factory_chem, factory_recycle, hospital, park.

To add or replace one: save `<building.id>.glb` here (front facing +Z) and reload.
Models are auto-normalized: centred, set exactly on the lot pad, scaled to 86% of the lot, shadows on, materials softened.

`extras/` holds unmapped art (cars, humans, landscape) for future ambient props; nothing loads it yet.

Building ids: road, house_small, house_medium, house_large, grocery, mall, factory_mfg, factory_chem,
factory_green, factory_recycle, wind, solar, oil, coal, hydro, park, school, police, fire, hospital.
