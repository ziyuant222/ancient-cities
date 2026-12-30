export interface Palette {
  wall: string
  stone: string
  plaster: string
  red: string
  wood: string
  beam: string
  gold: string
  roof: string
  tiles: string[]
  earth: string
  road: string
  grass: string
  trees: string[]
  water: string
  cloth: string[]
}
const common = {
  wall: '#c19768',
  stone: '#ded0ad',
  plaster: '#f4ddbb',
  red: '#ac3924',
  wood: '#603322',
  beam: '#327369',
  gold: '#e6ad55',
  roof: '#445c66',
  tiles: ['#606666', '#5e6460', '#555556', '#485a62', '#738282', '#675c54'],
  earth: '#b7ae78',
  road: '#dbc496',
  grass: '#91a462',
  trees: ['#9da64d', '#889243', '#556c37', '#7b8d49', '#586e47', '#7c974e', '#e0a34b', '#cd7034'],
  water: '#5d9999',
  cloth: ['#c65f33', '#ece0b6', '#c59c5a', '#3c777b', '#8c4033'],
}
export const themes: Record<string, Palette> = {
  tang: { ...common, roof: '#395568', wall: '#bd6644', red: '#bb3e23', beam: '#2e7066' },
  song: {
    ...common,
    wall: '#927765',
    red: '#aa4831',
    roof: '#3b5653',
    plaster: '#f3d8ac',
    earth: '#a99d72',
    water: '#58a4a4',
    trees: ['#598658', '#779447', '#abaf56', '#5d7440', '#5b844e', '#c29738', '#c86c32'],
  },
  lake: {
    ...common,
    wall: '#927966',
    plaster: '#f2ebd3',
    roof: '#455356',
    red: '#aa4831',
    grass: '#83a669',
    water: '#549c97',
    earth: '#aab678',
    road: '#d6c8a5',
    trees: ['#7baf68', '#5c8355', '#97b960', '#3a694e', '#718f3e', '#7d9b60', '#edb1a4'],
  },
  capital: {
    ...common,
    wall: '#ae3b23',
    plaster: '#e9ddb8',
    stone: '#e7deca',
    roof: '#e89927',
    red: '#bd3020',
    beam: '#1c7674',
    earth: '#b9ab7d',
    grass: '#93a465',
    road: '#d9cbb2',
    trees: ['#637e4d', '#527150', '#407263', '#568147', '#91a747', '#dc9536', '#e7b341', '#c45a2e'],
  },
}
