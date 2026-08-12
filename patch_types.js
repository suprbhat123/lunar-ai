const fs = require('fs');
const file = 'src/types/index.ts';
let code = fs.readFileSync(file, 'utf8');

// Add RegionMeta interface
const regionMetaStr = `
export interface RegionMeta {
  name: string
  dataType: string
  instrumentRef: string
  sourceResolution: number
  targetResolutionM: number
  cellSizeM: number
  width: number
  height: number
  areaCovered: string
  totalCells: number
  coordinateSystem: string
  generatedBy: string
}
`;
code = code.replace('export interface GridCell {', regionMetaStr + '\nexport interface GridCell {');

// Update MissionState
code = code.replace('selectedRegion: string', 'regionMeta: RegionMeta | null');
fs.writeFileSync(file, code);
