const fs = require('fs');

// 1. MissionOverview
let mo = fs.readFileSync('src/features/MissionOverview/MissionOverview.tsx', 'utf8');
mo = mo.replace(/const regionName = regionMeta\?\.name \|\| 'Unknown Region'/, ''); // removing duplicate line
mo = mo.replace(/<div className="title">\{selectedRegion\}<\/div>/g, '<div className="title">{regionMeta?.name || "Unknown Region"}</div>');
mo = mo.replace(/<DataRow label="Resolution"\s+value=\{MOCK_REGION_META\.sourceResolution\}\s*\/>/g, '<DataRow label="Resolution"  value={`${regionMeta?.sourceResolution || 5} m/px`} />');
fs.writeFileSync('src/features/MissionOverview/MissionOverview.tsx', mo);

// 2. TerrainExplorer
let te = fs.readFileSync('src/features/TerrainExplorer/TerrainExplorer.tsx', 'utf8');
te = te.replace(/<DataRow label="Instrument"\s+value="LROC-NAC"\s*\/>/g, '<DataRow label="Instrument"  value={regionMeta?.instrumentRef || "LROC-NAC"} />');
te = te.replace(/<DataRow label="Date"\s+value="Synthetic \(seeded\)"\s*\/>/g, '<DataRow label="Date"        value={regionMeta?.dataType || "Synthetic"} />');
te = te.replace(/<DataRow label="Resolution"\s+value=\{MOCK_REGION_META\.sourceResolution\}\s*\/>/g, '<DataRow label="Resolution"  value={`${regionMeta?.sourceResolution || 5} m/px`} />');
// We need to pass regionMeta into TerrainExplorer
te = te.replace(/const \{ sourceGrid, advanceStage \} = useMissionStore\(\)/, 'const { sourceGrid, advanceStage, regionMeta } = useMissionStore()');
fs.writeFileSync('src/features/TerrainExplorer/TerrainExplorer.tsx', te);

// 3. MissionShell
let ms = fs.readFileSync('src/app/MissionShell.tsx', 'utf8');
ms = ms.replace(/selectStageLabel, /, ''); // unused
fs.writeFileSync('src/app/MissionShell.tsx', ms);

// 4. missionStore
let msStore = fs.readFileSync('src/state/missionStore.ts', 'utf8');
msStore = msStore.replace(/SuperResolvedGrid,\n/g, ''); // unused
msStore = msStore.replace(/RegionMeta,\n/g, ''); // unused
fs.writeFileSync('src/state/missionStore.ts', msStore);

