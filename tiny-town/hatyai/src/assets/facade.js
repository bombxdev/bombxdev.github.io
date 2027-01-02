// ---- what the walls look like: one texture with a layer for every kind of front ----
// Drawn here in code, after photographs of the streets of Hat Yai: roller shutters and folding steel gates, shops open
// to the street, louvred shutters, balconies with white balusters, caged windows, air conditioners, rain stains.
// Every layer is one bay wide (4 m) and one storey high (3.4 m) and is repeated along the wall by the graphics card.
// What has a colour of its own (glass, shutters, goods) is stored as that colour; what is wall is left black, and its
// alpha says how light or shaded it is, to be multiplied with the paint of the building. Both add up, so that the
// smaller copies of the texture that are used far away keep the right colour. A second texture, half as fine, marks
// the glass (it mirrors the sky), what shines at night, and what is a hole: there one looks into a room with walls, a
// floor, a ceiling and things that stand in it (ROOMS), each where the eye's own line meets it.
const FRONT = { size: 256, bay: 4, storey: 3.4 }
// the layers by group: a building picks from a group at random, so its members stay together
const FRONT_LAYERS = {
  // (nobody knows what is behind these: they are shut, or somebody lives there)
  shop: ['boxes', 'rollSlit', 'rollBlue', 'roll', 'rollCream', 'rollGreen', 'rollRust', 'half', 'leaves', 'fold', 'home', 'slideDoor'],
  // (and these belong to the shops of the map: trades.js says which has which)
  known: ['open', 'gateOpen', 'hang', 'clear', 'white', 'dark', 'lobby', 'counter', 'tiled', 'red', 'wood', 'grille', 'glass', 'gold', 'seven', 'bank', 'cafe', 'mart'],
  upper: ['louvre', 'slide', 'balcony', 'cage', 'fins', 'blocks', 'arches', 'grey'],
  worn: ['cooler', 'closed', 'cage2'],
  old: ['blue', 'blue2'],
  side: ['frame', 'stains', 'vents'],
  back: ['pipes', 'kitchen', 'bars'],
  house: ['hDoor', 'hSlide', 'hGate', 'hWindow', 'hPlain'],
  houseUp: ['hUp', 'hUp2', 'hWood', 'hWood2'],
  tower: ['hotel', 'grid', 'pane', 'piers'],
  condo: ['flats', 'flats2'],
  office: ['corridor', 'corridor2', 'ribbon'],
  metal: ['sheet', 'sheet2', 'sheetDoor'],
  temple: ['wat', 'watDoor'],
  shrine: ['moon', 'lattice'],
  mall: ['panel', 'panel2', 'mallGlass', 'foyer'],
  market: ['stall', 'stall2'],
  stripe: ['stripe'],
  // boards as one sees them from afar, and the cloth of awnings: three to a layer, one above the other
  board: ['plate', 'cloth'],
  part: ['coolerBox', 'canopy', 'tin', 'advert0', 'advert1', 'rail'],
  // seen through the holes: the walls of the rooms, and the faces of what stands in them
  room: ['wGoods', 'wCarton', 'wTile', 'wHome', 'wFridge', 'wOffice', 'wCafe', 'wGold', 'wPlain', 'wCase', 'wFruit', 'wDoor', 'wClass', 'wFan', 'wWood', 'wSofa'],
  // (interiors.js)
  shopRoom: [
    'wNoodle', 'wCurry', 'wDuck', 'wFried', 'wDim', 'wChina', 'wGrill', 'wAsia', 'wWest', 'wCake', 'wTea', 'wBar', 'wLobby', 'wHall', 'wPills', 'wClinic', 'wHerb', 'wSpecs', 'wHair', 'wMass', 'wWash', 'wClothes', 'wGowns',
    'wRolls', 'wDrape', 'wShoes', 'wPhones', 'wTech', 'wAppl', 'wBikes', 'wTyres', 'wGarage', 'wTools', 'wGym', 'wSport', 'wBooks', 'wSchool', 'wMusic', 'wTour', 'wRates', 'wParcel', 'wSnack', 'wToys', 'wAmulet', 'wFlower', 'wPet',
  ],
}
const LAYER = {},
  GROUP = {}
{
  let n = 0
  for (const [group, list] of Object.entries(FRONT_LAYERS)) {
    GROUP[group] = [n, list.length]
    for (const name of list) LAYER[name] = n++
  }
}
const LAYERS = Object.keys(LAYER).length
// ---- the rooms behind the fronts, in the metres of a bay (a person is 2.2 of them tall) ----
// at: the opening it lies behind (left, right, bottom, top), deep: how far it goes back; back, side: what its walls show (a
// layer, or a plain colour); lamp: how light it is by itself; things: [left, right, bottom, top, front, back, skin, legs]:
// boxes that stand in it (legs: only a top and four posts; a row: so many of them side by side)
const ROOMS = (() => {
  const shop = [0.16, 3.84, 0, 2.95],
    table = (x0, x1, z0, z1, c = '#d9dcdc') => [x0, x1, 0, 0.95, z0, z1, c, 'legs'],
    stools = (x0, x1, z, c, n) => [x0, x1, 0, 0.56, z, z + 0.36, c, n],
    market = (back, side, things) => ({ at: [0.14, 4, 0, 2.9], deep: 6, back, side, lamp: 0.6, floor: '#8a8780', top: '#8f8b80', things }),
    mall = (skin, things, floor = '#d8d5cc', top = '#f2f2ee') => ({ at: [-4, 8, 0, 2.75], deep: 8, back: skin, side: skin, lamp: 0.9, floor, top, things })
  return {
    goods: { at: shop, deep: 5.2, back: 'wGoods', side: 'wGoods', lamp: 0.45, floor: '#9b9486', top: '#cbc6b8', things: [[2.35, 3.8, 0, 1.3, 0.5, 1.15, 'wCase'], [0.95, 1.95, 0, 1.9, 1.7, 4.4, 'wGoods']] },
    boxes: { at: shop, deep: 5.6, back: 'wCarton', side: 'wPlain', lamp: 0.25, floor: '#8f897d', top: '#bdb7a9', things: [[0.18, 1.35, 0, 1.75, 0.3, 1.5, 'wCarton'], [2.7, 3.82, 0, 0.95, 0.35, 1.7, '#ded6c1'], [2.3, 3.8, 0, 2.2, 2.6, 4.2, 'wCarton']] },
    glass: { at: shop, deep: 4.6, back: 'wOffice', side: 'wPlain', lamp: 0.5, floor: '#b9b6ad', top: '#dcdad2', things: [[0.8, 2.5, 0, 1.0, 2.3, 3.1, 'wWood'], stools(1.1, 2.2, 1.5, '#39424a', 2), [3.0, 3.8, 0, 2.3, 3.5, 4.2, 'wGoods']] },
    half: { at: [0.16, 3.84, 0, 1.6], deep: 4.4, back: 'wHome', side: 'wPlain', lamp: 0.2, floor: '#8f887b', top: '#a9a395', things: [[0.2, 1.3, 0, 1.75, 2.2, 3.4, 'wCarton'], [2.4, 3.8, 0, 0.62, 1.3, 2.2, 'wSofa'], [1.5, 2.2, 0, 0.88, 3.2, 4.0, 'wCarton']] },
    fold: { at: shop, deep: 5.4, back: 'wHome', side: 'wPlain', lamp: 0.25, floor: '#a79c8a', top: '#cfc9bb', things: [[0.18, 0.9, 0, 2.0, 2.4, 3.9, 'wWood'], [2.75, 3.8, 0, 0.62, 2.0, 3.6, 'wSofa'], table(1.5, 2.35, 2.5, 3.3, '#8a6240')] },
    home: { at: shop, deep: 4.8, back: 'wHome', side: 'wPlain', lamp: 0.2, floor: '#b9ab93', top: '#d6d1c4', things: [[0.3, 2.0, 0, 0.62, 2.6, 3.5, 'wSofa'], [2.6, 3.8, 0, 1.9, 3.7, 4.4, 'wWood']] },
    gold: { at: [0.4, 3.6, 0, 2.6], deep: 3.6, back: 'wGold', side: 'wGold', lamp: 1, floor: '#b89a72', top: '#e9dcc0', things: [[0.4, 1.15, 0, 1.3, 0.9, 3.0, 'wCase'], [2.85, 3.6, 0, 1.3, 0.9, 3.0, 'wCase'], [1.15, 2.85, 0, 1.3, 2.3, 3.0, 'wCase']] },
    seven: { at: [0.16, 3.84, 0, 2.2], deep: 6.4, back: 'wFridge', side: 'wGoods', lamp: 1, floor: '#e3e4e0', top: '#f2f3f0', things: [[2.75, 3.8, 0, 1.35, 1.0, 2.4, 'wCase'], [0.35, 1.0, 0, 1.75, 1.4, 5.0, 'wGoods'], [1.7, 2.35, 0, 1.75, 1.9, 5.0, 'wGoods']] },
    mart: { at: [0.16, 3.84, 0, 2.4], deep: 6, back: 'wFridge', side: 'wGoods', lamp: 0.85, floor: '#dcd9d0', top: '#eeeeea', things: [[0.2, 1.4, 0, 1.35, 0.9, 1.6, 'wCase'], [1.9, 2.6, 0, 1.8, 1.6, 4.8, 'wGoods'], [3.1, 3.8, 0, 1.8, 1.6, 4.8, 'wGoods']] },
    bank: { at: [0.16, 2.95, 0, 2.95], deep: 5.4, back: 'wOffice', side: 'wOffice', lamp: 0.8, floor: '#c9c8c2', top: '#e8e8e4', things: [[0.16, 2.95, 0, 1.4, 3.6, 4.1, 'wWood'], stools(0.4, 2.7, 1.7, '#2f4f7a', 4)] },
    stall: { at: [0.14, 4, 0, 2.9], deep: 6, back: 'wGoods', side: 'wGoods', lamp: 0.6, floor: '#8a8780', top: '#8f8b80', things: [[0.25, 1.75, 0, 1.45, 0.12, 1.2, 'wFruit'], [2.35, 3.9, 0, 1.45, 0.12, 1.2, 'wFruit'], [0.25, 3.9, 0, 1.45, 2.8, 3.8, 'wFruit']] },
    stall2: { at: [0.14, 4, 0, 2.9], deep: 6, back: 'wGoods', side: 'wPlain', lamp: 0.6, floor: '#8a8780', top: '#8f8b80', things: [[0.25, 2.2, 0, 1.2, 0.12, 1.1, 'wCase'], [2.6, 3.9, 0, 2.3, 0.4, 1.6, 'wGoods'], [0.25, 2.4, 0, 1.45, 2.7, 3.6, 'wFruit']] },
    // (a market hall sells everything: no bay the same as the one beside it, see INSIDE)
    stall3: market('wClothes', 'wClothes', [[0.3, 0.75, 0, 1.6, 0.5, 2.6, 'wClothes'], [1.4, 3.0, 0, 0.95, 0.4, 1.3, 'wClothes'], [3.4, 3.85, 0, 1.6, 0.5, 2.6, 'wClothes']]),
    stall4: market('wShoes', 'wShoes', [[0.25, 3.1, 0, 0.95, 0.2, 1.2, 'wShoes'], [1.2, 2.6, 0, 1.35, 2.6, 3.4, 'wShoes']]),
    stall5: market('wToys', 'wGoods', [[0.25, 1.8, 0, 1.0, 0.15, 1.1, 'wToys'], [2.3, 3.9, 0, 1.0, 0.15, 1.1, 'wToys'], [1.3, 2.8, 0, 1.5, 2.6, 3.3, 'wToys']]),
    stall6: market('wSnack', 'wSnack', [[0.25, 2.0, 0, 1.1, 0.15, 1.0, 'wSnack'], [2.5, 3.9, 0, 1.1, 0.15, 1.0, 'wSnack'], [1.2, 2.8, 0, 1.6, 2.4, 3.2, 'wSnack']]),
    stall7: market('wCurry', 'wTile', [[0.25, 2.1, 0, 1.2, 0.2, 0.95, 'wCurry'], table(2.5, 3.7, 1.2, 2.0, '#c9a071'), stools(2.3, 3.8, 2.2, '#c23a2c', 3), table(0.6, 2.4, 3.2, 4.0, '#c9a071')]),
    stall8: market('wPhones', 'wGoods', [[0.25, 3.2, 0, 1.05, 0.2, 0.9, 'wPhones'], [1.0, 2.4, 0, 1.5, 2.6, 3.2, 'wPhones']]),
    // Behind the glass of a mall or a tower. They are wider than a bay, so that one sees along inside; and the ones of each
    // kind stand here in a row: the first is the one its layer names, and which of them it is, is thrown every three bays (INSIDE)
    mallGlass: { at: [-4, 8, 0, 2.75], deep: 9, back: 'wOffice', side: 'wOffice', lamp: 0.9, floor: '#dedcd4', top: '#f0f0ec', things: [[0.4, 1.9, 0, 1.15, 3.4, 4.2, '#d9c39a'], [2.7, 3.2, 0, 2.75, 3.0, 3.5, '#e4e3dd'], [-1.3, -0.8, 0, 2.75, 3.0, 3.5, '#e4e3dd'], [5.2, 7.0, 0, 1.0, 5.5, 6.3, 'wCase']] },
    mall1: mall('wClothes', [[0.4, 1.0, 0, 1.6, 1.4, 4.4, 'wClothes'], [2.2, 3.5, 0, 0.95, 1.5, 2.6, 'wClothes'], [5.0, 5.6, 0, 1.6, 1.4, 4.4, 'wClothes'], [2.3, 3.3, 0, 1.6, 4.4, 5.0, 'wClothes']]),
    mall2: mall('wShoes', [[0.5, 1.5, 0, 1.0, 1.6, 3.6, 'wShoes'], [2.6, 3.6, 0, 1.35, 2.4, 4.6, 'wShoes'], [5.2, 6.2, 0, 1.0, 1.6, 3.6, 'wShoes'], [-2.0, -1.2, 0, 1.35, 2.4, 4.6, 'wShoes']]),
    mall3: mall('wPills', [[0.3, 2.3, 0, 1.15, 1.5, 2.2, 'wPills'], [3.0, 3.5, 0, 2.75, 2.6, 3.1, '#f4f2ee'], [4.4, 6.4, 0, 1.15, 1.5, 2.2, 'wPills'], [0.3, 2.3, 0, 1.15, 4.0, 4.7, 'wPills']]),
    mall4: mall('wCafe', [[1.4, 3.8, 0, 1.3, 3.6, 4.3, 'wCake'], [0.4, 1.3, 0, 0.95, 1.2, 2.0, '#b98d60', 'legs'], [2.4, 3.3, 0, 0.95, 1.2, 2.0, '#b98d60', 'legs'], [5.0, 5.9, 0, 0.95, 1.2, 2.0, '#b98d60', 'legs']], '#a88a68', '#e9dfce'),
    mall5: mall('wPhones', [[0.3, 1.5, 0, 1.05, 1.4, 2.0, 'wPhones'], [2.4, 3.6, 0, 1.05, 1.4, 2.0, 'wPhones'], [1.2, 2.8, 0, 1.05, 3.8, 4.5, 'wPhones'], [5.0, 6.2, 0, 1.05, 1.4, 2.0, 'wPhones']]),
    mall6: mall('wGoods', [[0.3, 1.0, 0, 1.75, 1.2, 5.6, 'wGoods'], [2.4, 3.1, 0, 1.75, 1.2, 5.6, 'wGoods'], [4.5, 5.2, 0, 1.75, 1.2, 5.6, 'wGoods'], [-1.8, -1.1, 0, 1.75, 1.2, 5.6, 'wGoods']]),
    mall7: mall('wToys', [[0.4, 1.7, 0, 1.0, 1.3, 2.3, 'wToys'], [2.5, 3.7, 0, 1.0, 1.3, 2.3, 'wToys'], [1.0, 3.0, 0, 1.55, 4.2, 4.9, 'wToys']]),
    foyer: { at: [-3, 7, 0.16, 2.78], deep: 6.5, back: 'wLobby', side: 'wWood', lamp: 0.75, floor: '#c9bda6', top: '#efe8d8', things: [[1.0, 3.4, 0, 1.15, 4.4, 5.0, 'wWood'], [0.3, 1.0, 0, 0.75, 1.4, 3.2, 'wSofa'], [5.0, 5.7, 0, 0.75, 1.4, 3.2, 'wSofa'], [1.5, 2.3, 0, 0.5, 1.9, 2.7, '#5d4230']] },
    foyer1: { at: [-3, 7, 0.16, 2.78], deep: 5.5, back: 'wHall', side: 'wPlain', lamp: 0.55, floor: '#b9b2a4', top: '#e6e1d4', things: [[0.5, 2.4, 0, 0.75, 3.4, 4.2, 'wSofa'], [3.0, 3.4, 0, 1.5, 1.0, 1.4, '#3f6b35'], [1.0, 1.9, 0, 0.5, 2.2, 2.8, '#5d4230'], [5.2, 6.6, 0, 0.75, 3.4, 4.2, 'wSofa']] },
    // (the curtain is drawn)
    foyer2: { at: [-3, 7, 0.16, 2.78], deep: 0.55, back: 'wDrape', side: 'wPlain', lamp: 0.1, floor: '#8f887b', top: '#bdb7a9', things: [] },
    // (the dining room)
    foyer3: { at: [-3, 7, 0.16, 2.78], deep: 7, back: 'wWood', side: 'wPlain', lamp: 0.65, floor: '#9a7a5a', top: '#e9dfcb', things: [[0.5, 1.5, 0, 0.95, 1.2, 2.2, '#f3efe6'], [2.5, 3.5, 0, 0.95, 1.8, 2.8, '#f3efe6'], [1.2, 2.2, 0, 0.95, 3.8, 4.8, '#f3efe6'], [4.6, 5.6, 0, 0.95, 1.2, 2.2, '#f3efe6']] },
    // behind a folding gate that is shut: nobody is at home
    hGate: { at: [0.28, 3.72, 0, 2.75], deep: 6.6, back: 'wPlain', side: 'wPlain', lamp: 0, floor: '#a39c8f', top: '#b9b3a6', things: [[0.35, 1.1, 0, 1.7, 5.2, 6.4, 'wWood'], [2.6, 3.65, 0, 0.88, 5.2, 6.4, 'wCarton']] },
    hSlide: { at: [0.5, 3.5, 0.1, 2.55], deep: 4.6, back: 'wHome', side: 'wPlain', lamp: 0.2, floor: '#b8a78c', top: '#d6d1c4', things: [[0.7, 2.3, 0, 0.62, 2.4, 3.3, 'wSofa'], [2.7, 3.5, 0, 1.9, 3.7, 4.4, 'wWood']] },
    // the open upper floors: a wall with a door and a window one step back
    balcony: { at: [0.12, 3.88, 0.12, 2.87], deep: 1.5, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#c9c3b6' },
    arches: { at: [0.2, 3.8, 0.1, 3.0], deep: 1.5, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#c9c3b6' },
    // (the washing hangs in the cage before the window)
    cage2: {
      at: [0.45, 3.55, 0.8, 2.65], deep: 0.95, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#8f8a80', top: '#a8a398',
      things: [[0.75, 1.15, 1.45, 2.4, 0.4, 0.45, '#b55b4a'], [1.35, 1.65, 1.3, 2.4, 0.4, 0.45, '#d9d2c0'], [2.3, 2.75, 1.5, 2.4, 0.4, 0.45, '#6f8fae']],
    },
    hUp2: { at: [0.3, 3.7, 0.1, 2.6], deep: 1.4, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#b0987c', top: '#cfc9bb' },
    hotel: { at: [0.25, 3.75, 0.2, 2.85], deep: 1.4, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#d2cec2' },
    flats: { at: [0.16, 2.5, 0.15, 2.9], deep: 1.4, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#d2cec2' },
    flats2: { at: [1.5, 3.84, 0.15, 2.9], deep: 1.4, back: 'wDoor', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#d2cec2' },
    corridor: { at: [0.2, 4, 0.1, 2.85], deep: 2.2, back: 'wClass', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#c9c3b6' },
    corridor2: { at: [0.2, 4, 0.1, 2.85], deep: 2.2, back: 'wClass', side: 'wPlain', lamp: 0, floor: '#a59d8f', top: '#c9c3b6' },
    // (the front of an air conditioner is as large as a bay: here a metre is a fifth of one)
    coolerBox: { at: [0.2, 2.9, 0.1, 3.3], deep: 0.7, back: 'wFan', side: '#33363a', lamp: 0, floor: '#33363a', top: '#26282b' },
    // those of the shops of the map
    ...SHOP_ROOMS,
  }
})()
function paintFronts(size = FRONT.size) {
  const pen = () => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    return c.getContext('2d', { willReadFrequently: true })
  }
  const g = pen(),
    m = pen(), // the picture, and what each dot of it is made of
    o = pen(), // how much one sees through it
    X = size / FRONT.bay,
    Y = size / FRONT.storey,
    PAINT = '#f00', // the wall itself
    OWN = '#000', // something with a colour of its own
    GLASS = '#0ff', // mirrors the sky by day, lit from inside at night
    LIT = '#009', // a shop open to the street, a sign with lamps: shines at night
    HOLE = '#fff', // the open air: the room behind it shows
    PANE = '#0f0' // glass that one looks through
  // the three pens with what each of them has to draw with
  const pens = (color, of) => (of ? [[g, of === HOLE ? '#000' : color], [m, of === HOLE ? '#000' : of], [o, of === HOLE ? '#fff' : of === PANE ? '#d0d0d0' : '#000']] : [[g, color]])
  let s = 77
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
    any = (list) => list[Math.floor(rnd() * list.length)],
    grey = (v) => {
      const c = Math.round(min(1, v * 0.92) * 255) // (a little room above, for edges lighter than the wall)
      return `rgb(${c},${c},${c})`
    }
  // a rectangle, in metres from the bottom left corner of the bay
  const r = (x, y, w, h, color, of = OWN) => {
    for (const [ctx, c] of pens(color, of)) {
      ctx.fillStyle = c
      ctx.fillRect(x * X, size - (y + h) * Y, w * X, h * Y)
    }
  }
  const hole = (x, y, w, h) => r(x, y, w, h, '#000', HOLE),
    glass = (x, y, w, h) => {
      r(x, y, w, h, '#0c1113', PANE)
      r(x, y + h * 0.55, w, h * 0.05, 'rgba(255,255,255,0.05)', null)
    }
  // light and shadow on what is there, whatever it is made of
  const shade = (x, y, w, h, a) => r(x, y, w, h, a > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${-a})`, null)
  // from full strength at the top to nothing at the bottom
  const fade = (x, y, w, h, a, color = '0,0,0') => {
    const f = g.createLinearGradient(0, size - (y + h) * Y, 0, size - y * Y)
    f.addColorStop(0, `rgba(${color},${a})`)
    f.addColorStop(1, `rgba(${color},0)`)
    r(x, y, w, h, f, null)
  }
  const shape = (points, color, of = OWN) => {
    for (const [ctx, c] of pens(color, of)) {
      ctx.fillStyle = c
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x * X, size - y * Y) : ctx.moveTo(x * X, size - y * Y)))
      ctx.fill()
    }
  }
  const round = (x, y, rx, ry, color, of = OWN) => {
    for (const [ctx, c] of pens(color, of)) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.ellipse(x * X, size - y * Y, rx * X, ry * Y, 0, 0, 7)
      ctx.fill()
    }
  }
  const line = (x0, y0, x1, y1, w, color, of = OWN) => {
    for (const [ctx, c] of pens(color, of)) {
      ctx.strokeStyle = c
      ctx.lineWidth = w * X
      ctx.beginPath()
      ctx.moveTo(x0 * X, size - y0 * Y)
      ctx.lineTo(x1 * X, size - y1 * Y)
      ctx.stroke()
    }
  }
  // ---- the parts fronts are made of
  const wall = (v = 1) => {
    r(0, 0, 4, 3.4, grey(v), PAINT)
    // (faint clouds, soft at the rim)
    for (let i = 0; i < 26; i++) {
      const [x, y, rx, ry, a] = [rnd() * 4, rnd() * 3.4, 0.2 + rnd() * 0.7, 0.1 + rnd() * 0.5, 0.012 + rnd() * 0.02]
      g.save()
      g.translate(x * X, size - y * Y)
      g.scale(rx * X * 1.5, ry * Y * 1.5)
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 1)
      f.addColorStop(0, `rgba(0,0,0,${a * 1.5})`)
      f.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = f
      g.fillRect(-1, -1, 2, 2)
      g.restore()
    }
  }
  const drip = (x, y, h, w = 0.05, a = 0.16) => fade(x, y - h, w, h, a)
  const drips = (x, y, w, n, a = 0.13) => {
    for (let i = 0; i < n; i++) drip(x + rnd() * w, y, 0.3 + rnd() * 0.8, 0.02 + rnd() * 0.06, a * (0.4 + rnd()))
  }
  // the edge of a floor slab across the bay, with its shadow
  const slab = (y, h = 0.16, v = 1.08) => {
    r(0, y, 4, h, grey(v * 0.92), PAINT)
    shade(0, y - 0.07, 4, 0.07, 0.28)
    drips(0, y, 4, 5, 0.1)
  }
  const pane = (x, y, w, h, top = '#6f8793', low = '#2b3a42', of = GLASS) => {
    const f = g.createLinearGradient(0, size - (y + h) * Y, 0, size - y * Y)
    f.addColorStop(0, top)
    f.addColorStop(1, low)
    r(x, y, w, h, f, of)
  }
  // a window: hole, frame, n panes
  const sash = (x, y, w, h, n = 2, frame = '#d9dcda', o = {}) => {
    r(x - 0.05, y - 0.05, w + 0.1, h + 0.1, frame)
    const pw = (w - 0.04 * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      pane(x + i * (pw + 0.04), y, pw, h, o.top, o.low)
      if (o.curtain && rnd() < o.curtain) shade(x + i * (pw + 0.04) + rnd() * pw * 0.4, y, pw * (0.3 + rnd() * 0.3), h, -0.22)
    }
    if (o.bar) r(x, y + h * o.bar, w, 0.04, frame)
    fade(x, y + h * 0.6, w, h * 0.4, 0.42)
  }
  // a concrete eyebrow over an opening and a sill under it
  const brow = (x, y, w) => {
    r(x - 0.1, y, w + 0.2, 0.09, grey(1), PAINT)
    fade(x - 0.1, y - 0.3, w + 0.2, 0.3, 0.42)
  }
  const sill = (x, y, w) => {
    r(x - 0.08, y - 0.08, w + 0.16, 0.08, grey(0.98), PAINT)
    shade(x - 0.08, y - 0.12, w + 0.16, 0.04, 0.3)
    drips(x, y - 0.1, w, 6)
  }
  const slats = (x, y, w, h, color, pitch = 0.075, dark = 0.34) => {
    r(x, y, w, h, color)
    for (let q = y; q < y + h - 0.01; q += pitch) {
      shade(x, q, w, pitch * 0.34, dark)
      shade(x, q + pitch * 0.72, w, pitch * 0.2, -0.16)
    }
  }
  const louvre = (x, y, w, h, color, leaves = 2) => {
    const lw = w / leaves
    for (let i = 0; i < leaves; i++) {
      r(x + i * lw, y, lw, h, color)
      shade(x + i * lw, y, 0.025, h, 0.4)
      for (const [q, k] of [[y + 0.07, h * 0.42], [y + h * 0.5 + 0.03, h * 0.5 - 0.1]]) slats(x + i * lw + 0.07, q, lw - 0.14, k, color, 0.07, 0.3)
    }
  }
  const roller = (color, y = 0, x = 0.16, w = 3.68, to = 2.95) => {
    slats(x, y, w, to - y, color, 0.105, 0.2)
    r(x, y, w, 0.09, '#5d6062')
    r(x + w / 2 - 0.09, y + 0.12, 0.18, 0.1, '#3b3d3f')
    fade(x, to - 0.5, w, 0.5, 0.38)
    for (let i = 0; i < 7; i++) fade(x + rnd() * w, y + rnd(), 0.05 + rnd() * 0.3, 0.5 + rnd() * 1.4, 0.07, '80,50,20')
  }
  // columns on both sides and the beam over a ground floor
  const portal = (v = 0.95) => {
    r(0, 0, 0.16, 3.4, grey(v), PAINT)
    r(3.84, 0, 0.16, 3.4, grey(v), PAINT)
    r(0, 2.95, 4, 0.45, grey(1), PAINT)
    shade(0.16, 0, 0.03, 2.95, 0.3)
    fade(0, 0, 4, 0.5, 0)
    shade(0, 0, 0.16, 0.3, 0.18)
    shade(3.84, 0, 0.16, 0.3, 0.18)
  }
  // open to the street from column to column
  const room = (h = 2.95) => hole(0.16, 0, 3.68, h)
  const GOODS = ['#c8402f', '#e0a42c', '#3f7fb0', '#f0ead8', '#4f9a58', '#d9d4c5', '#8a4f7d', '#e37a35', '#2f5d8a', '#e8d15a', '#b9302a', '#7fb7c9']
  const shelf = (x, y, w, h, rows, tones = GOODS) => {
    r(x, y, w, h, '#4d463c', LIT)
    const rh = h / rows
    for (let k = 0; k < rows; k++) {
      let q = x + 0.03
      while (q < x + w - 0.08) {
        const bw = 0.06 + rnd() * 0.14,
          bh = rh * (0.45 + rnd() * 0.4)
        r(q, y + k * rh + 0.03, min(bw, x + w - 0.03 - q), bh, any(tones), LIT)
        q += bw + 0.012
      }
      r(x, y + k * rh, w, 0.03, '#b9b2a2', LIT)
    }
  }
  const balusters = (y, h, color = '#f1efe8') => {
    // (behind it: whatever is there already, in its shadow)
    shade(0, y, 4, h, 0.35)
    for (let x = 0.1; x < 3.98; x += 0.2) {
      r(x, y + 0.1, 0.05, h - 0.2, color)
      round(x + 0.025, y + h * 0.36, 0.055, h * 0.17, color)
    }
    r(0, y, 4, 0.1, color)
    r(0, y + h - 0.12, 4, 0.12, color)
    shade(0, y + h - 0.15, 4, 0.03, 0.4)
  }
  const cage = (x, y, w, h, color = '#e4e6e3', step = 0.13) => {
    for (let q = x; q <= x + w + 0.001; q += step) r(q, y, 0.022, h, color)
    for (const q of [0, 0.33, 0.66, 1]) r(x, y + (h - 0.03) * q, w, 0.03, color)
    shade(x, y - 0.06, w, 0.06, 0.35)
  }
  const T_ = {
    // ---- shops at street level
    roll: () => (wall(), roller('#a7abab'), portal()),
    rollBlue: () => (wall(), roller('#8fa3ad'), portal()),
    rollCream: () => (wall(), roller('#c9c1ab'), portal()),
    fold() {
      // a folding steel gate, half of it pushed aside
      wall()
      room()
      for (let x = 0.16; x < 3.84; x += x > 2.7 ? 0.06 : 0.24) r(x, 0, 0.03, 2.8, '#c4c1b6')
      for (let x = 0.16; x < 2.6; x += 0.24) for (const y of [0.1, 0.9, 1.7]) {
        line(x, y, x + 0.24, y + 0.8, 0.018, '#aeaba0')
        line(x + 0.24, y, x, y + 0.8, 0.018, '#aeaba0')
      }
      r(0.16, 2.78, 3.68, 0.12, '#8f8c82')
      portal()
    },
    boxes() {
      wall()
      room()
      portal()
    },
    glass() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#c9ccca')
      for (let i = 0; i < 4; i++) glass(0.22 + i * 0.91, 0.12, 0.85, 2.35)
      for (let i = 0; i < 4; i++) glass(0.22 + i * 0.91, 2.55, 0.85, 0.34)
      r(1.96, 1.1, 0.04, 0.6, '#efefec')
      r(2.08, 1.1, 0.04, 0.6, '#efefec')
      for (const [x, w, h, c] of [[0.3, 0.5, 0.7, '#e6e1d2'], [3.05, 0.55, 0.75, '#d8493a'], [0.36, 0.38, 0.4, '#3f7fb0']]) r(x, 1.1 + rnd() * 0.4, w, h, c)
      portal()
    },
    half() {
      wall()
      room(1.6)
      roller('#9fa5a6', 1.55)
      portal()
    },
    home() {
      // somebody lives here: folding glass doors behind a grille
      wall()
      r(0.16, 0, 3.68, 2.95, '#e2e0d8')
      for (let i = 0; i < 4; i++) {
        glass(0.24 + i * 0.9, 0.35, 0.8, 2.1)
        r(0.24 + i * 0.9, 0.08, 0.8, 0.25, '#cfcabd')
        glass(0.24 + i * 0.9, 2.52, 0.8, 0.35)
      }
      for (const [x, w] of [[0.24, 0.42], [3.3, 0.44]]) r(x, 0.35, w, 2.1, any(['#c9bda4', '#b9c2bd', '#d3b9a4']))
      cage(0.2, 0.35, 3.6, 2.45, '#bdbdb4', 0.3)
      portal()
    },
    // ---- shops that everybody knows by their fronts (the others: interiors.js)
    gold() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#8e1512')
      hole(0.42, 0, 3.16, 2.6)
      for (const x of [0.16, 3.58]) r(x, 0, 0.26, 2.95, '#d8a02c')
      r(0.16, 2.6, 3.68, 0.35, '#d8a02c')
      r(0.16, 2.68, 3.68, 0.18, '#b3201b')
      portal()
    },
    seven() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#e9ecec')
      for (let i = 0; i < 4; i++) glass(0.22 + i * 0.91, 0.08, 0.86, 2.08)
      r(1.98, 0.9, 0.05, 0.6, '#d9dcdc')
      r(0, 2.2, 4, 0.14, '#ee7f1b', '#00c')
      r(0, 2.36, 4, 0.14, '#d8292f', '#00c')
      r(0, 2.52, 4, 0.14, '#0b8457', '#00c')
      r(0, 2.66, 4, 0.74, '#f7f7f4', '#00c')
    },
    mart() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#eef0ee')
      for (let i = 0; i < 4; i++) glass(0.22 + i * 0.91, 0.08, 0.86, 2.28)
      for (const i of [0, 3]) r(0.22 + i * 0.91, 1.5, 0.86, 0.62, i ? '#f0c23c' : '#d8493a')
      r(0.16, 2.4, 3.68, 0.55, '#f7f7f4', '#00c')
      portal()
    },
    bank() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#b8c0c4')
      for (let i = 0; i < 3; i++) glass(0.22 + i * 0.9, 0.1, 0.85, 2.75)
      for (const x of [2.95, 3.38]) {
        r(x, 0.1, 0.4, 2.2, '#d5dadd')
        shade(x, 0.1, 0.03, 2.2, 0.3)
        pane(x + 0.07, 1.42, 0.26, 0.26, '#cfe8f5', '#6fa6c4')
        r(x + 0.07, 1.15, 0.26, 0.16, '#4a5054')
      }
      portal()
    },
    cafe() {
      wall()
      r(0.16, 0, 3.68, 2.95, '#4a382c')
      glass(0.3, 0.8, 1.95, 1.95)
      glass(2.45, 0.1, 1.2, 2.65)
      r(2.55, 1.05, 0.05, 0.6, '#d8c39a')
      r(0.3, 0.7, 1.95, 0.1, '#8d6a48')
      portal()
    },
    // ---- the floors above them
    louvre() {
      wall()
      slab(0)
      brow(0.35, 2.75, 3.3)
      for (const x of [0.4, 2.12]) {
        slats(x, 2.32, 1.48, 0.36, '#5b4a3a', 0.09)
        louvre(x, 0.92, 1.48, 1.34, '#7b5a41')
      }
      sill(0.35, 0.92, 3.3)
    },
    slide() {
      wall()
      slab(0)
      brow(0.4, 2.62, 3.2)
      sash(0.45, 1.0, 3.1, 1.55, 4, '#cfd3d2', { curtain: 0.5, bar: 0.72 })
      sill(0.4, 1.0, 3.2)
    },
    balcony() {
      // a deep balcony in the shade, door and window behind, steel railing
      wall()
      hole(0.12, 0.12, 3.76, 2.75)
      // (washing on a line)
      for (let i = 0; i < 4; i++) r(0.5 + i * 0.36 + rnd() * 0.1, 1.45 + rnd() * 0.2, 0.28, 0.75, any(['#c9d6dd', '#d88a7a', '#e9e2cf', '#5f86a8']))
      r(0.4, 2.2, 1.7, 0.02, '#d9d6cc')
      r(0, 0, 4, 0.14, grey(1), PAINT)
      for (let x = 0.1; x < 3.95; x += 0.125) r(x, 0.14, 0.024, 0.85, '#3f4245')
      r(0, 0.96, 4, 0.05, '#34373a')
      shade(0, -0.02, 4, 0.05, 0.3)
    },
    cage() {
      wall()
      slab(0)
      sash(0.75, 1.0, 2.5, 1.4, 3, '#b9bab4', { curtain: 0.4 })
      cage(0.6, 0.88, 2.8, 1.65)
      sill(0.6, 0.88, 2.8)
      drips(0.6, 0.8, 2.8, 8, 0.2)
    },
    fins() {
      // the modern style of the sixties: upright concrete blades
      wall()
      slab(0, 0.3)
      pane(0.1, 0.6, 3.8, 2.2, '#5d717a', '#2f3e45')
      r(0.1, 1.68, 3.8, 0.06, '#c3c5c0')
      for (let x = 0; x < 4; x += 0.5) {
        r(x, 0.3, 0.14, 2.8, grey(1.0), PAINT)
        shade(x + 0.14, 0.6, 0.1, 2.2, 0.38)
      }
      r(0, 2.8, 4, 0.6, grey(0.98), PAINT)
      drips(0, 0.6, 4, 9)
    },
    blocks() {
      // air bricks beside a window
      wall()
      slab(0)
      for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) {
        r(0.35 + i * 0.22, 0.6 + k * 0.22, 0.2, 0.2, grey(0.93), PAINT)
        r(0.39 + i * 0.22, 0.64 + k * 0.22, 0.12, 0.12, '#35302a')
      }
      sash(2.05, 1.0, 1.5, 1.4, 2, '#d5d6d0', { curtain: 0.5 })
      brow(2.0, 2.5, 1.6)
      sill(2.0, 1.0, 1.6)
    },
    arches() {
      // an arch over the whole bay and a white balustrade
      wall()
      hole(0.2, 0.1, 3.6, 1.9)
      for (const [ctx, c] of pens('#000', HOLE)) {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.ellipse(2 * X, size - 2.0 * Y, 1.8 * X, 1.0 * Y, 0, Math.PI, 2 * Math.PI)
        ctx.fill()
      }
      for (const [ctx, c] of pens('#f4f2ea', OWN)) {
        ctx.strokeStyle = c
        ctx.lineWidth = 0.09 * X
        ctx.beginPath()
        ctx.ellipse(2 * X, size - 2.0 * Y, 1.84 * X, 1.04 * Y, 0, Math.PI, 2 * Math.PI)
        ctx.stroke()
      }
      balusters(0.08, 0.95)
      r(0, 0, 4, 0.1, grey(1), PAINT)
    },
    grey() {
      // done up lately: dark glass in a grey surround
      wall(1)
      r(0.15, 0.25, 3.7, 2.8, '#5e6467')
      sash(0.35, 0.5, 3.3, 2.3, 3, '#33383b', { top: '#7f9aa8', low: '#30434e', bar: 0.3 })
      slab(0, 0.1)
    },
    cooler() {
      wall(0.98)
      slab(0)
      sash(0.4, 1.1, 1.7, 1.35, 2, '#c5c7c2', { curtain: 0.7 })
      sill(0.35, 1.1, 1.8)
      // (the air conditioners themselves hang in front of it: frontage.js)
      drips(0.3, 0.9, 3.3, 9, 0.2)
      line(2.45, 2.75, 2.45, 0.7, 0.06, '#cfcdc4')
    },
    closed() {
      wall(0.95)
      slab(0)
      for (let i = 0; i < 6; i++) r(0.6 + i * 0.47, 0.95, 0.44, 1.6, any(['#8a7a66', '#94836c', '#7c6d5a', '#a08e74']))
      r(0.55, 1.6, 2.9, 0.06, '#5d5142')
      brow(0.5, 2.6, 3)
      sill(0.5, 0.95, 3)
      drips(0.3, 2.6, 3.4, 12, 0.22)
    },
    cage2() {
      wall(0.97)
      slab(0)
      hole(0.45, 0.8, 3.1, 1.85)
      cage(0.4, 0.75, 3.2, 1.95, '#6e7476', 0.12)
      r(0.35, 2.68, 3.3, 0.1, '#8a4f3a')
      drips(0.4, 0.75, 3.2, 10, 0.24)
    },
    // ---- the old shophouses of ถนนนิพัทธ์อุทิศ 1: mouldings, sky-blue shutters
    blue() {
      wall()
      r(0, 0, 4, 0.34, grey(1.02), PAINT)
      shade(0, 0.3, 4, 0.05, 0.25)
      for (const x of [0, 3.72]) {
        r(x, 0.34, 0.28, 2.8, grey(1.04), PAINT)
        shade(x + (x ? -0.05 : 0.28), 0.34, 0.05, 2.8, 0.22)
      }
      r(0.75, 0.86, 2.5, 1.62, grey(1.06), PAINT)
      for (let i = 0; i < 4; i++) i === 1 || i === 2 ? pane(0.85 + i * 0.58, 0.95, 0.54, 1.42, '#46535a', '#23292d') : louvre(0.85 + i * 0.58, 0.95, 0.54, 1.42, '#4f9fbf', 1)
      r(0.85 + 0.58, 1.95, 1.12, 0.05, '#4f9fbf')
      r(0.85 + 1.13, 0.95, 0.05, 1.42, '#4f9fbf')
      shape([[0.7, 2.58], [3.3, 2.58], [2, 3.0]], grey(1.05), PAINT)
      shape([[1.05, 2.63], [2.95, 2.63], [2, 2.92]], grey(0.86), PAINT)
      sill(0.75, 0.9, 2.5)
      r(0, 3.12, 4, 0.28, grey(1.05), PAINT)
      shade(0, 3.08, 4, 0.05, 0.3)
    },
    blue2() {
      wall()
      r(0, 0, 4, 0.34, grey(1.02), PAINT)
      shade(0, 0.3, 4, 0.05, 0.25)
      for (const x of [0.45, 1.6, 2.75]) {
        r(x - 0.06, 0.8, 0.92, 1.75, grey(1.05), PAINT)
        louvre(x, 0.9, 0.8, 1.35, x === 1.6 ? '#5aa9c6' : '#4f9fbf')
        round(x + 0.4, 2.28, 0.4, 0.24, '#8fb6c2', GLASS)
        r(x, 2.22, 0.8, 0.05, '#4f9fbf')
      }
      sill(0.4, 0.86, 3.2)
      r(0, 3.12, 4, 0.28, grey(1.05), PAINT)
      shade(0, 3.08, 4, 0.05, 0.3)
    },
    // ---- the blind sides and the backs
    frame() {
      // the concrete frame shows, the rest is plastered brick
      wall(0.94)
      r(0, 0, 0.22, 3.4, grey(0.86), PAINT)
      r(0, 3.12, 4, 0.28, grey(0.86), PAINT)
      shade(0.22, 0, 0.02, 3.12, 0.16)
      shade(0.22, 3.1, 3.78, 0.02, 0.16)
      for (let i = 0; i < 12; i++) drip(rnd() * 4, 3.1, 0.6 + rnd() * 2.2, 0.05 + rnd() * 0.25, 0.12)
    },
    stains() {
      wall(0.96)
      for (let i = 0; i < 16; i++) drip(rnd() * 4, 3.4, 0.8 + rnd() * 2.6, 0.04 + rnd() * 0.3, 0.13)
      for (let i = 0; i < 5; i++) round(rnd() * 4, rnd() * 3, 0.2 + rnd() * 0.4, 0.15 + rnd() * 0.3, 'rgba(255,255,255,0.1)', null)
    },
    vents() {
      wall(0.96)
      sash(1.55, 1.7, 0.9, 0.7, 2, '#b9b8b0')
      sill(1.5, 1.7, 1)
      line(0.35, 0, 0.35, 3.4, 0.07, '#b9b6aa')
      for (let i = 0; i < 9; i++) drip(rnd() * 4, 3.4, 0.6 + rnd() * 1.6, 0.05 + rnd() * 0.2, 0.12)
    },
    pipes() {
      wall(0.95)
      sash(0.5, 1.2, 1.2, 1.1, 2, '#b5b3a8')
      cage(0.42, 1.1, 1.36, 1.3, '#8d9090', 0.14)
      sash(2.5, 1.7, 0.7, 0.55, 1, '#b5b3a8')
      line(3.55, 0, 3.55, 3.4, 0.09, '#c9c6ba')
      line(2.2, 0.4, 3.55, 0.6, 0.06, '#c9c6ba')
      drips(0.3, 3.4, 3.4, 12, 0.22)
    },
    kitchen() {
      wall(0.93)
      r(0.5, 0, 0.9, 2.1, '#74808a')
      shade(0.5, 0, 0.03, 2.1, 0.4)
      sash(2.0, 1.2, 1.4, 1.0, 2, '#a8a69c')
      line(1.7, 0, 1.7, 3.4, 0.08, '#bdbab0')
      drips(0.3, 3.4, 3.4, 10, 0.2)
    },
    bars() {
      wall(0.95)
      for (const x of [0.4, 2.3]) {
        sash(x, 1.1, 1.3, 1.25, 2, '#b8b7ae', { curtain: 0.5 })
        cage(x - 0.06, 1.04, 1.42, 1.38, '#9a9d9c', 0.12)
        sill(x, 1.1, 1.3)
      }
      drips(0.2, 3.4, 3.6, 10, 0.18)
    },
    // ---- houses
    hWindow() {
      wall()
      fade(0, 2.7, 4, 0.7, 0.3)
      brow(0.75, 2.4, 2.5)
      sash(0.8, 0.95, 2.4, 1.4, 4, '#ece9e0', { curtain: 0.8 })
      sill(0.8, 0.95, 2.4)
      r(0, 0, 4, 0.3, grey(0.78), PAINT)
    },
    hDoor() {
      wall()
      fade(0, 2.9, 4, 0.5, 0.3)
      r(0.45, 0, 1.2, 2.6, '#6b4a33')
      for (const y of [0.25, 1.45]) for (const x of [0.57, 1.08]) {
        r(x, y, 0.42, 0.95, '#573a27')
        shade(x, y + 0.9, 0.42, 0.05, 0.4)
        shade(x, y, 0.42, 0.04, -0.12)
      }
      r(1.5, 1.2, 0.06, 0.1, '#c9b98a')
      r(0.37, 0, 0.08, 2.68, '#e4dfd2')
      r(1.65, 0, 0.08, 2.68, '#e4dfd2')
      r(0.37, 2.6, 1.36, 0.08, '#e4dfd2')
      brow(0.35, 2.78, 1.4)
      sash(2.2, 1.0, 1.4, 1.5, 2, '#ece9e0', { curtain: 0.8 })
      brow(2.15, 2.62, 1.5)
      sill(2.2, 1.0, 1.4)
      r(1.73, 0, 2.27, 0.3, grey(0.78), PAINT)
      r(0, 0, 0.37, 0.3, grey(0.78), PAINT)
    },
    hSlide() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.35)
      r(0.45, 0.05, 3.1, 2.55, '#cfd2cf')
      for (let i = 0; i < 4; i++) glass(0.53 + i * 0.75, 0.14, 0.69, 2.38)
      for (const [x, w] of [[0.53, 0.5], [2.95, 0.52]]) r(x, 0.14, w, 2.38, any(['#d9cfb9', '#c3cbc6', '#d9c0ab']))
      r(1.98, 1.1, 0.04, 0.4, '#5d6265')
      brow(0.45, 2.66, 3.1)
    },
    hPlain() {
      wall()
      fade(0, 2.7, 4, 0.7, 0.3)
      sash(1.5, 1.75, 0.9, 0.5, 2, '#ece9e0')
      r(0, 0, 4, 0.3, grey(0.78), PAINT)
      drips(0.2, 2.6, 3.5, 5, 0.1)
    },
    hGate() {
      // the garage under the house, behind a folding gate that is shut (the open ones with a car in them: garages.js)
      wall()
      hole(0.28, 0, 3.44, 2.75)
      for (let x = 0.28; x < 3.72; x += 0.215) r(x, 0.05, 0.035, 2.6, '#aab4b0')
      for (let x = 0.28; x < 3.6; x += 0.215) for (const y of [0.12, 0.98, 1.84]) {
        line(x, y, x + 0.215, y + 0.8, 0.02, '#8f9a96')
        line(x + 0.215, y, x, y + 0.8, 0.02, '#8f9a96')
      }
      for (const y of [0, 0.93, 1.79, 2.62]) r(0.28, y, 3.44, 0.07, '#9da7a3')
      r(0.28, 2.69, 3.44, 0.08, '#6f7976')
      brow(0.28, 2.8, 3.44)
    },
    hUp() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.34)
      slab(0, 0.12)
      sash(0.85, 0.95, 2.3, 1.35, 4, '#ece9e0', { curtain: 0.9 })
      brow(0.8, 2.36, 2.4)
      sill(0.8, 0.95, 2.4)
    },
    hUp2() {
      wall()
      fade(0, 2.6, 4, 0.8, 0.34)
      hole(0.3, 0.1, 3.4, 2.5)
      balusters(0.05, 0.95)
    },
    hWood() {
      // the upper floor of an old Thai house: planks, wooden shutters
      wall()
      for (let y = 0; y < 3.4; y += 0.17) {
        r(0, y, 4, 0.17, any(['#8a6545', '#7e5b3d', '#94704e', '#85603f']))
        shade(0, y, 4, 0.03, 0.38)
      }
      for (const x of [0.5, 2.2]) {
        r(x - 0.06, 0.85, 1.42, 1.5, '#b08a60')
        louvre(x, 0.92, 1.3, 1.36, '#6b4a30')
      }
      fade(0, 2.6, 4, 0.8, 0.42)
    },
    hWood2() {
      wall()
      for (let x = 0; x < 4; x += 0.2) {
        r(x, 0, 0.2, 3.4, any(['#a89a80', '#9c8e74', '#b3a58a', '#a2947a']))
        shade(x, 0, 0.025, 3.4, 0.32)
      }
      r(0.9, 0.85, 2.2, 1.5, '#d9d2bf')
      for (let i = 0; i < 3; i++) louvre(0.98 + i * 0.7, 0.93, 0.62, 1.34, '#6d8f86', 1)
      fade(0, 2.6, 4, 0.8, 0.4)
    },
    // ---- hotels and flats
    hotel() {
      wall()
      hole(0.25, 0.2, 3.5, 2.65)
      r(0, 0, 4, 0.2, grey(1.05), PAINT)
      r(0.1, 0.2, 3.8, 0.75, grey(0.98), PAINT)
      shade(0.1, 0.92, 3.8, 0.04, -0.25)
      shade(0, 0, 4, 0.03, 0.25)
    },
    grid() {
      wall()
      for (const x of [0.4, 2.3]) {
        sash(x, 0.85, 1.3, 1.6, 2, '#aeb2b1', { curtain: 0.8, top: '#8ea3ad' })
        sill(x, 0.85, 1.3)
      }
      r(0, 0, 4, 0.14, grey(1.05), PAINT)
      r(1.88, 0, 0.24, 3.4, grey(1.04), PAINT)
      shade(2.12, 0, 0.03, 3.4, 0.2)
    },
    pane() {
      r(0, 0, 4, 3.4, '#8d999f')
      for (let i = 0; i < 4; i++) {
        pane(i + 0.03, 0.9, 0.94, 2.46, '#86a5b8', '#4d6c80')
        pane(i + 0.03, 0.04, 0.94, 0.82, '#5f7f92', '#46606f')
      }
    },
    piers() {
      // ribs from the street to the roof, and narrow windows deep between them: hotels of the eighties
      wall()
      for (let i = 0; i < 3; i++) {
        const x = i * 1.333 + 0.36
        shade(x - 0.14, 0, 0.9, 3.4, 0.14)
        sash(x, 0.85, 0.62, 1.75, 1, '#8c9391', { curtain: 0.7, top: '#8197a2', low: '#33434c' })
        r(x - 0.36, 0, 0.24, 3.4, grey(1.06), PAINT)
        shade(x - 0.12, 0, 0.06, 3.4, 0.26)
      }
      r(0.24, 2.9, 0.8, 0.5, grey(0.86), PAINT)
      drips(0, 3.4, 4, 5, 0.08)
    },
    // ---- condominiums: in every bay a balcony, and a strip of wall with a window and the louvre for the air conditioners
    flats() {
      wall()
      hole(0.16, 0.15, 2.34, 2.75)
      pane(0.16, 0.2, 2.34, 0.92, '#8fa9b5', '#5d7480')
      r(0.16, 1.1, 2.34, 0.06, '#d5d8d7')
      for (const x of [0.94, 1.72]) r(x, 0.2, 0.03, 0.9, '#c3c8c8')
      r(0, 0, 4, 0.17, grey(1.06), PAINT)
      shade(0, 0, 4, 0.03, 0.3)
      r(2.5, 0, 0.16, 3.4, grey(1.05), PAINT)
      shade(2.66, 0, 0.05, 3.4, 0.22)
      sash(2.95, 1.15, 0.75, 1.45, 1, '#dfe2e0', { curtain: 0.6, top: '#8ea6b1', low: '#3a4d57' })
      slats(2.9, 0.28, 0.85, 0.62, '#9aa0a0', 0.09, 0.3)
    },
    flats2() {
      // (a dark strip with a window runs up beside the balconies, whose rail is a wall)
      wall()
      r(0, 0, 1.3, 3.4, '#6a645d')
      shade(1.3, 0, 0.05, 3.4, 0.25)
      sash(0.22, 0.45, 0.86, 2.35, 1, '#46433f', { curtain: 0.5, top: '#7f96a2', low: '#2c3b44' })
      r(0.22, 1.25, 0.86, 0.05, '#46433f')
      hole(1.5, 0.15, 2.34, 2.75)
      r(1.5, 0.15, 2.34, 0.55, grey(1.0), PAINT)
      pane(1.5, 0.7, 2.34, 0.42, '#8fa9b5', '#6a818d')
      r(1.5, 1.1, 2.34, 0.05, '#d5d8d7')
      r(1.3, 0, 2.7, 0.17, grey(1.06), PAINT)
      shade(1.3, 0, 2.7, 0.03, 0.3)
    },
    // ---- schools, offices, hospitals
    corridor() {
      // the open gallery along every floor of a Thai school
      wall()
      hole(0.18, 0.1, 3.82, 2.75)
      r(0, 0, 4, 0.95, grey(1.0), PAINT)
      for (let x = 0.4; x < 3.9; x += 0.3) r(x, 0.3, 0.14, 0.4, grey(0.55), PAINT)
      shade(0, 0.9, 4, 0.05, -0.3)
      r(0, 0, 0.2, 3.4, grey(1.02), PAINT)
      shade(0.2, 0.95, 0.05, 1.9, 0.3)
    },
    corridor2() {
      wall()
      hole(0.18, 0.1, 3.82, 2.75)
      for (let x = 0.24; x < 3.98; x += 0.13) r(x, 0.12, 0.03, 0.85, '#6d86a0')
      r(0.18, 0.95, 3.82, 0.06, '#54708c')
      r(0, 0, 4, 0.13, grey(1.02), PAINT)
      r(0, 0, 0.2, 3.4, grey(1.02), PAINT)
      shade(0.2, 0.95, 0.05, 1.9, 0.3)
    },
    ribbon() {
      wall()
      sash(0, 1.0, 4, 1.4, 5, '#c9cecd', { top: '#8aa4b0', low: '#3a525f', curtain: 0.4 })
      r(0, 2.45, 4, 0.14, grey(1.08), PAINT)
      fade(0, 2.05, 4, 0.4, 0.4)
      r(0, 0.88, 4, 0.1, grey(1.05), PAINT)
      drips(0, 0.88, 4, 8, 0.1)
    },
    // ---- sheds
    sheet() {
      wall()
      for (let x = 0; x < 4; x += 0.2) {
        shade(x, 0, 0.05, 3.4, 0.2)
        shade(x + 0.1, 0, 0.05, 3.4, -0.18)
      }
      shade(0, 1.68, 4, 0.03, 0.28)
      for (let i = 0; i < 9; i++) fade(rnd() * 4, rnd() * 2, 0.05 + rnd() * 0.12, 0.6 + rnd() * 1.2, 0.2, '110,60,25')
    },
    sheet2() {
      T_.sheet()
      for (let i = 0; i < 5; i++) r(0.5 + i * 0.62, 2.2, 0.55, 0.6, '#7c8a8c', GLASS)
      r(0.45, 2.15, 3.15, 0.05, '#6c7476')
    },
    sheetDoor() {
      T_.sheet()
      slats(0.4, 0, 3.2, 2.9, '#93a0a8', 0.12, 0.2)
      r(0.3, 0, 0.1, 3.0, '#5a6063')
      r(3.6, 0, 0.1, 3.0, '#5a6063')
      r(0.3, 2.9, 3.4, 0.12, '#5a6063')
    },
    // ---- temples
    wat() {
      wall(1)
      r(0, 0, 4, 0.5, '#b8926a')
      r(0, 0.5, 4, 0.1, '#d9a93a')
      r(1.15, 0.85, 1.7, 1.75, '#d9a93a')
      r(1.32, 0.95, 1.36, 1.5, '#8f1f18')
      r(1.98, 0.95, 0.04, 1.5, '#d9a93a')
      for (const x of [1.42, 2.1]) for (const y of [1.1, 1.75]) {
        r(x, y, 0.48, 0.5, '#a82a20')
        round(x + 0.24, y + 0.25, 0.12, 0.14, '#e3b64a')
      }
      shape([[1.05, 2.6], [2.95, 2.6], [2.35, 2.95], [2.0, 3.3], [1.65, 2.95]], '#d9a93a')
      shape([[1.4, 2.65], [2.6, 2.65], [2.0, 3.0]], '#1f6b4a')
      for (const x of [0, 3.75]) {
        r(x, 0.5, 0.25, 2.9, '#f7f2e4', PAINT)
        r(x, 0.6, 0.25, 0.12, '#d9a93a')
        r(x, 3.1, 0.25, 0.2, '#d9a93a')
      }
    },
    watDoor() {
      T_.wat()
      r(1.1, 0.1, 1.8, 2.5, '#d9a93a')
      r(1.28, 0.1, 1.44, 2.35, '#8f1f18')
      r(1.98, 0.1, 0.04, 2.35, '#d9a93a')
      for (const x of [1.4, 2.1]) for (const y of [0.35, 1.05, 1.75]) round(x + 0.24, y + 0.25, 0.15, 0.22, '#e3b64a')
    },
    moon() {
      // a round Chinese window
      wall(1)
      r(0, 0, 4, 0.45, '#8f8a80')
      round(2, 1.7, 0.95, 0.95, '#1f7a55')
      round(2, 1.7, 0.8, 0.8, '#3a2a20', GLASS)
      for (let i = -2; i <= 2; i++) {
        line(2 + i * 0.32, 1.7 - Math.sqrt(0.64 - (i * 0.32) ** 2), 2 + i * 0.32, 1.7 + Math.sqrt(0.64 - (i * 0.32) ** 2), 0.05, '#2f9a6c')
        line(2 - Math.sqrt(0.64 - (i * 0.32) ** 2), 1.7 + i * 0.32, 2 + Math.sqrt(0.64 - (i * 0.32) ** 2), 1.7 + i * 0.32, 0.05, '#2f9a6c')
      }
      r(0, 3.0, 4, 0.4, '#a8201a')
      r(0, 2.95, 4, 0.06, '#e3b64a')
    },
    lattice() {
      wall(1)
      r(0, 0, 4, 0.4, '#8f8a80')
      for (const x of [0, 3.7]) r(x, 0, 0.3, 3.4, '#b3221b')
      r(0.5, 0.4, 3.0, 2.4, '#7a1a14')
      for (let i = 0; i < 4; i++) {
        r(0.58 + i * 0.73, 1.3, 0.65, 1.4, '#d8a02c')
        for (let k = 0; k < 5; k++) for (let q = 0; q < 3; q++) r(0.63 + i * 0.73 + q * 0.19, 1.36 + k * 0.26, 0.15, 0.2, '#4a1510', GLASS)
        r(0.58 + i * 0.73, 0.5, 0.65, 0.7, '#a8201a')
      }
      r(0, 2.9, 4, 0.5, '#1f7a55')
      r(0, 2.86, 4, 0.06, '#e3b64a')
    },
    // ---- malls and markets
    panel() {
      wall(1)
      for (let x = 0; x < 4; x += 1) for (let y = 0; y < 3.4; y += 0.85) shade(x + 0.01, y + 0.01, 0.98, 0.83, rnd() * 0.06)
      for (let x = 0; x < 4; x += 1) shade(x, 0, 0.02, 3.4, 0.3)
      for (let y = 0; y < 3.4; y += 0.85) shade(0, y, 4, 0.02, 0.3)
    },
    panel2() {
      T_.panel()
      for (let x = 0; x < 4; x += 0.25) shade(x, 0.85, 0.05, 1.7, 0.22)
    },
    mallGlass() {
      r(0, 0, 4, 3.4, '#d9dcdc')
      for (let i = 0; i < 3; i++) glass(0.06 + i * 1.32, 0.06, 1.24, 2.64)
      // (a strip on the glass, so that nobody walks into it, and the handles of the door in the middle)
      for (let i = 0; i < 3; i++) for (let k = 0; k < 12; k++) r(0.1 + i * 1.32 + k * 0.1, 1.22, 0.05, 0.05, '#dfe6e6')
      for (const x of [1.93, 2.05]) r(x, 0.85, 0.03, 0.75, '#b4babc')
      r(1.995, 0.06, 0.015, 2.64, '#9fa6a8')
      r(0, 2.75, 4, 0.65, '#f3f3ef')
    },
    foyer() {
      // hotels and condominiums: glass between pillars, a stone kerb below, a band of dark metal above
      wall(1)
      r(0.3, 0, 3.4, 0.16, '#6f6a62')
      r(0.3, 0.16, 3.4, 2.62, '#3c3a37')
      for (let i = 0; i < 3; i++) glass(0.36 + i * 1.12, 0.2, 1.04, 2.5)
      for (let i = 0; i < 3; i++) r(0.36 + i * 1.12, 2.12, 1.04, 0.04, '#3c3a37')
      r(0.3, 2.78, 3.4, 0.14, '#2c2b29')
      for (const x of [0, 3.7]) for (let i = 0; i < 3; i++) shade(x, 0.72 + i * 0.72, 0.3, 0.015, 0.25)
      shade(0.3, 2.66, 3.4, 0.12, 0.3)
    },
    stall() {
      // an open market hall under bare bulbs
      wall(0.9)
      hole(0.14, 0, 3.86, 2.9)
      for (let i = 0; i < 6; i++) {
        r(0.44 + i * 0.64, 2.42, 0.015, 0.48, '#2b2723')
        round(0.45 + i * 0.64, 2.38, 0.06, 0.07, '#fff2c4', '#00f')
      }
      for (let i = 0; i < 7; i++) r(0.3 + rnd() * 3.4, 2.0 + rnd() * 0.25, 0.12 + rnd() * 0.12, 0.5, any(GOODS))
      r(0, 2.9, 4, 0.5, grey(0.9), PAINT)
      r(0, 0, 0.14, 3.4, grey(0.85), PAINT)
    },
    stall2() {
      wall(0.9)
      hole(0.14, 0, 3.86, 2.9)
      // (clothes on a rail)
      r(0.3, 2.62, 1.9, 0.03, '#9a9d9b')
      for (let i = 0; i < 6; i++) r(0.32 + i * 0.31, 1.75 + rnd() * 0.12, 0.26, 0.86, any(GOODS))
      for (let i = 0; i < 5; i++) round(0.4 + i * 0.8, 2.75, 0.06, 0.07, '#fff2c4', '#00f')
      r(0, 2.9, 4, 0.5, grey(0.9), PAINT)
      r(0, 0, 0.14, 3.4, grey(0.85), PAINT)
    },
    stripe() {
      // ลีการ์เด้นส์ พลาซ่า: blue bands of glass between white ones
      r(0, 0, 4, 3.4, '#eef1f3', PAINT)
      pane(0, 0.75, 4, 1.75, '#4f86c2', '#2c5a96')
      for (let i = 0; i < 4; i++) r(i, 0.75, 0.05, 1.75, '#dfe6ea')
      shade(0, 2.42, 4, 0.08, 0.25)
    },
    // ---- parts that stick out: made into boxes and sheets in front of the wall (streets.js)
    coolerBox() {
      // (0.8 x 0.55 m: a metre here is a fifth of one across, a sixth up)
      r(0, 0, 4, 3.4, '#dcdbd4')
      for (const y of [0.0, 3.32]) r(0, y, 4, 0.08, '#c6c5bd')
      round(1.55, 1.7, 1.27, 1.52, '#bfc0ba')
      round(1.55, 1.7, 1.2, 1.44, '#000', HOLE)
      for (const q of [0.28, 0.5, 0.72, 0.9]) for (let i = 0; i < 28; i++) {
        const t = (i / 28) * 2 * PI, u = ((i + 1) / 28) * 2 * PI
        line(1.55 + 1.22 * q * cos(t), 1.7 + 1.46 * q * sin(t), 1.55 + 1.22 * q * cos(u), 1.7 + 1.46 * q * sin(u), 0.05, '#cfd0ca')
      }
      for (let i = 0; i < 8; i++) line(1.55, 1.7, 1.55 + 1.22 * cos((i * PI) / 4), 1.7 + 1.46 * sin((i * PI) / 4), 0.05, '#cfd0ca')
      round(1.55, 1.7, 0.2, 0.24, '#d6d6d0')
      r(3.0, 0, 0.04, 3.4, '#a9a9a1')
      for (let i = 0; i < 7; i++) r(3.2, 1.9 + i * 0.16, 0.6, 0.06, '#a6a69e')
      r(3.25, 0.55, 0.5, 0.35, '#3f7fb0')
    },
    canopy() {
      r(0, 0, 4, 3.4, grey(0.93), PAINT)
      for (let i = 0; i < 22; i++) drip(rnd() * 4, 3.4, 1 + rnd() * 2.2, 0.05 + rnd() * 0.3, 0.2)
    },
    tin() {
      r(0, 0, 4, 3.4, '#9aa3a6')
      for (let x = 0; x < 4; x += 0.25) {
        shade(x, 0, 0.09, 3.4, 0.28)
        shade(x + 0.13, 0, 0.06, 3.4, -0.2)
      }
      for (let i = 0; i < 10; i++) fade(rnd() * 4, 0, 0.1 + rnd() * 0.4, 1 + rnd() * 2.4, 0.3, '120,62,24')
    },
    rail() {
      r(0, 0, 4, 3.4, '#cfd2cc')
      for (let x = 0; x < 4; x += 0.4) r(x + 0.1, 0.4, 0.2, 2.6, '#3a3d3f')
    },
  }
  // ---- the rooms behind the holes: walls 4 m long
  Object.assign(T_, {
    wGoods() {
      r(0, 0, 4, 3.4, '#cdc7b7')
      shelf(0, 0.1, 4, 2.55, 6)
      for (let x = 0; x < 4; x += 1) r(x - 0.025, 0, 0.05, 2.7, '#a39d8e')
      r(0, 0, 4, 0.12, '#6f685b')
      for (let i = 0; i < 3; i++) r(0.3 + i * 1.3 + rnd() * 0.3, 2.82, 0.7, 0.45, any(['#c8402f', '#f0ead8', '#3f7fb0', '#e0a42c']))
    },
    wCarton() {
      r(0, 0, 4, 3.4, '#b9b2a2')
      for (let k = 0; k < 6; k++) for (let x = k % 2 ? -0.2 : 0; x < 4; x += 0.5) {
        const c = any(['#b48a56', '#c39a66', '#a67c4a', '#d0b28a', '#bf9a6c'])
        r(x + 0.01, k * 0.44, 0.48, 0.42, c)
        r(x + 0.21, k * 0.44, 0.08, 0.42, '#d9c49a')
        shade(x + 0.01, k * 0.44, 0.48, 0.03, 0.3)
        if (rnd() < 0.5) r(x + 0.05, k * 0.44 + 0.08, 0.13, 0.12, any(['#a8402f', '#2f5d8a', '#3a3a38']))
      }
    },
    wTile() {
      r(0, 0, 4, 3.4, '#ece4cf')
      r(0, 0, 4, 2.0, '#d3ddd2')
      for (let x = 0; x < 4; x += 0.25) shade(x, 0, 0.018, 2.0, 0.14)
      for (let y = 0; y < 2.0; y += 0.25) shade(0, y, 4, 0.018, 0.14)
      r(0, 1.96, 4, 0.06, '#7f9a84')
      r(0.5, 2.1, 1.3, 0.95, '#f3e6bd')
      for (let i = 0; i < 6; i++) r(0.58, 2.2 + i * 0.13, 0.5 + rnd() * 0.5, 0.05, '#9a3a2c')
      r(2.3, 2.15, 0.7, 0.85, '#c8402f')
      r(2.36, 2.2, 0.58, 0.42, '#f0d98a')
      round(3.5, 2.65, 0.22, 0.24, '#f4f2ea')
      line(3.5, 2.65, 3.5, 2.82, 0.03, '#33312d')
      line(3.5, 2.65, 3.62, 2.62, 0.03, '#33312d')
    },
    wHome() {
      r(0, 0, 4, 3.4, '#ddd3bd')
      r(2.55, 0, 1.15, 2.6, '#8a6a4a')
      r(2.65, 0, 0.95, 2.5, '#2c2824')
      r(0.35, 1.35, 1.25, 0.8, '#17191b')
      r(0.4, 1.4, 1.15, 0.7, '#2a3238')
      r(1.8, 2.2, 0.5, 0.65, '#f2efe4')
      r(1.86, 2.5, 0.38, 0.28, '#5f8a5a')
      r(0.6, 2.62, 0.75, 0.08, '#8e2a1f')
      round(0.97, 2.86, 0.12, 0.17, '#d8a02c')
      r(0, 0, 4, 0.14, '#8c7a62')
      fade(0, 2.4, 4, 1.0, 0.18)
    },
    wFridge() {
      r(0, 0, 4, 3.4, '#eceeec')
      for (let i = 0; i < 5; i++) {
        const x = 0.04 + i * 0.79
        r(x, 0.25, 0.74, 2.15, '#dfe8ea')
        for (let k = 0; k < 5; k++) for (let q = 0; q < 7; q++) r(x + 0.04 + q * 0.097, 0.3 + k * 0.42, 0.075, 0.31, any(GOODS))
        r(x, 0.25, 0.03, 2.15, '#9aa0a3')
        r(x + 0.66, 1.0, 0.03, 0.6, '#5d6366')
      }
      r(0, 2.42, 4, 0.4, '#2f8f5f')
      r(0, 0, 4, 0.24, '#8d9395')
    },
    wOffice() {
      r(0, 0, 4, 3.4, '#eceae2')
      r(0, 1.75, 4, 0.16, '#3f6f9a')
      r(0.45, 2.05, 1.2, 0.8, '#5f8fb5')
      r(0.52, 2.12, 1.06, 0.4, '#dfe8ee')
      r(2.7, 0, 1.0, 2.55, '#b8a184')
      r(3.55, 1.15, 0.06, 0.1, '#6d6a60')
      r(2.0, 1.2, 0.45, 0.6, '#f7f5ee')
      r(0, 0, 4, 0.14, '#9aa0a3')
      fade(0, 2.6, 4, 0.8, 0.1)
    },
    wCafe() {
      for (let x = 0; x < 4; x += 0.25) {
        r(x, 0, 0.25, 3.4, any(['#8a6446', '#7d5a3f', '#96704f']))
        shade(x, 0, 0.02, 3.4, 0.3)
      }
      r(0.4, 1.7, 1.7, 1.1, '#23282a')
      for (let i = 0; i < 6; i++) r(0.5, 1.8 + i * 0.15, 0.6 + rnd() * 0.8, 0.05, '#e8e2d2')
      for (const y of [1.7, 2.25]) {
        r(2.4, y, 1.4, 0.06, '#5b3f2b')
        for (let q = 2.45; q < 3.7; q += 0.17) r(q, y + 0.06, 0.12, 0.16 + rnd() * 0.16, any(['#f0ead8', '#3f6f5a', '#c98a45', '#d9d4c5']))
      }
    },
    wGold() {
      r(0, 0, 4, 3.4, '#a3221c')
      for (let i = 0; i < 4; i++) {
        r(0.06 + i, 1.1, 0.88, 1.5, '#d8a02c')
        r(0.11 + i, 1.15, 0.78, 1.4, '#c0211c')
        for (let k = 0; k < 4; k++) for (let q = 0; q < 6; q++) round(0.19 + i + q * 0.125, 1.32 + k * 0.33, 0.035, 0.13, any(['#ffcf4a', '#f3b52c', '#ffe08a']))
      }
      r(0, 2.72, 4, 0.1, '#d8a02c')
    },
    wPlain() {
      // plaster in the colour of the house
      r(0, 0, 4, 3.4, grey(0.93), PAINT)
      for (let i = 0; i < 20; i++) round(rnd() * 4, rnd() * 3.4, 0.2 + rnd() * 0.7, 0.1 + rnd() * 0.5, `rgba(0,0,0,${0.012 + rnd() * 0.025})`, null)
      r(0, 0, 4, 0.2, grey(0.7), PAINT)
      for (let i = 0; i < 7; i++) fade(rnd() * 4, 0.9 + rnd() * 1.6, 0.05 + rnd() * 0.2, 0.5 + rnd(), 0.09)
      r(3.1, 1.6, 0.16, 0.2, '#e9e7df')
    },
    wCase() {
      // counters, and glass cases on them
      r(0, 0, 4, 3.4, '#cfd4d5')
      r(0, 0, 4, 0.6, '#a07a52')
      for (let x = 0; x < 4; x += 0.8) shade(x, 0, 0.03, 0.6, 0.3)
      shelf(0, 0.62, 4, 0.62, 2)
      r(0, 1.22, 4, 0.1, '#e3e6e6')
      for (let x = 0; x < 4; x += 0.8) r(x, 0.6, 0.04, 0.7, '#b9bec0')
    },
    wFruit() {
      r(0, 0, 4, 3.4, '#3a342c')
      r(0, 0, 4, 0.75, '#5f8390')
      for (let x = 0; x < 4; x += 0.5) shade(x, 0, 0.03, 0.75, 0.3)
      for (let k = 0; k < 2; k++) for (let x = 0; x < 4; x += 0.5) {
        const c = any(['#c8402f', '#e0902c', '#6fa03c', '#d9c23a', '#4f8a3a', '#b03a5a', '#e8d9a0'])
        r(x, 0.75 + k * 0.34, 0.5, 0.34, '#4a4238')
        for (let i = 0; i < 16; i++) round(x + 0.05 + rnd() * 0.4, 0.82 + k * 0.34 + rnd() * 0.24, 0.07, 0.07, c)
      }
    },
    wDoor() {
      // what lies behind a balcony: a door and a window
      r(0, 0, 4, 3.4, grey(0.95), PAINT)
      sash(0.45, 1.05, 1.45, 1.45, 2, '#d9d6cb', { curtain: 0.7 })
      sill(0.45, 1.05, 1.45)
      r(2.35, 0, 1.15, 2.65, '#ded9cc')
      r(2.43, 0, 0.99, 2.57, '#6e4d35')
      r(2.52, 1.35, 0.36, 1.05, '#59402c')
      r(2.97, 1.35, 0.36, 1.05, '#59402c')
      r(2.52, 0.2, 0.36, 1.0, '#59402c')
      r(2.97, 0.2, 0.36, 1.0, '#59402c')
      r(0, 0, 4, 0.18, grey(0.7), PAINT)
    },
    wClass() {
      r(0, 0, 4, 3.4, grey(0.95), PAINT)
      r(0.4, 0, 1.15, 2.55, '#d9d8d0')
      r(0.48, 0, 0.99, 2.47, '#5d7f93')
      r(1.32, 1.1, 0.06, 0.2, '#d9d8d0')
      sash(1.95, 1.15, 1.8, 1.35, 3, '#d9d8d0', { curtain: 0.3 })
      r(0, 0, 4, 0.95, 'rgba(70,95,110,0.25)', null)
    },
    wFan() {
      // the fan of an air conditioner behind its grille
      r(0, 0, 4, 3.4, '#1d1f21')
      for (let i = 0; i < 3; i++) {
        const t = i * 2.094 + 0.4, at = (q, u) => [1.55 + 1.08 * q * cos(t + u), 1.7 + 1.3 * q * sin(t + u)]
        shape([at(0.15, 0), at(0.6, -0.1), at(1, 0.05), at(1, 0.95), at(0.6, 1.1), at(0.2, 0.9)], '#7e8486')
        shape([at(0.15, 0), at(0.6, -0.1), at(1, 0.05), at(1, 0.3), at(0.6, 0.25), at(0.2, 0.3)], '#9aa0a1')
      }
      round(1.55, 1.7, 0.26, 0.31, '#4a4e50')
    },
    wWood() {
      // cupboards, sideboards, counters
      r(0, 0, 4, 3.4, '#6f4a2d')
      for (let x = 0; x < 4; x += 0.5) {
        r(x + 0.03, 0.1, 0.44, 0.78, '#8a5f3c')
        r(x + 0.08, 0.16, 0.34, 0.66, '#7d5434')
        shade(x + 0.08, 0.79, 0.34, 0.03, 0.3)
        r(x + (x % 1 ? 0.08 : 0.38), 0.52, 0.04, 0.05, '#d9c48a')
        r(x + 0.03, 1.0, 0.44, 0.94, '#8a5f3c')
        r(x + 0.08, 1.06, 0.34, 0.82, x % 1 ? '#56666b' : '#7d5434')
        shade(x + 0.08, 1.85, 0.34, 0.03, 0.3)
      }
      r(0, 0.9, 4, 0.06, '#a4774e')
      r(0, 0, 4, 0.08, '#4a3120')
    },
    wSofa() {
      r(0, 0, 4, 3.4, '#5f6f7c')
      for (let x = -0.1; x < 4; x += 0.75) {
        r(x + 0.02, 0.1, 0.71, 0.2, '#6d7f8d')
        r(x + 0.02, 0.32, 0.71, 0.3, '#7b8e9c')
        shade(x + 0.02, 0.1, 0.71, 0.05, 0.25)
        shade(x + 0.02, 0.32, 0.71, 0.05, 0.25)
        shade(x + 0.02, 0.57, 0.71, 0.05, -0.12)
      }
      r(0, 0, 4, 0.07, '#33302c')
    },
  })
  // ---- the hoardings on blind walls
  const words = (text, x, y, w, h, color, weight = 700) => {
    // text of a given height (its middle at y) that is squeezed if it would run out of its width
    g.save()
    g.setTransform(X / 64, 0, 0, Y / 64, x * X, size - y * Y)
    g.font = `${weight} ${h * 64}px "Leelawadee UI", Leelawadee, "Sukhumvit Set", Thonburi, "Noto Sans Thai", Sarabun, Loma, Tahoma, sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = color
    const wide = g.measureText(text).width
    if (wide > w * 64) g.scale((w * 64) / wide, 1)
    g.fillText(text, 0, 0)
    g.restore()
  }
  Object.assign(T_, {
    advert0() {
      const f = g.createLinearGradient(0, 0, size, size)
      f.addColorStop(0, '#2f8fd0')
      f.addColorStop(1, '#0d4f8f')
      r(0, 0, 4, 3.4, f)
      // mandarins on a dish, the thing to take home from here
      round(3.05, 1.05, 0.85, 0.22, '#f4f1e8')
      for (const [x, y] of [[2.65, 1.3], [3.05, 1.25], [3.45, 1.3], [2.85, 1.7], [3.25, 1.7], [3.05, 2.1]]) {
        round(x, y, 0.27, 0.27, '#f08a24')
        round(x - 0.08, y + 0.08, 0.09, 0.08, '#ffc26b')
      }
      words('หาดใหญ่', 1.1, 2.6, 1.9, 0.7, '#ffffff')
      words('ยินดีต้อนรับ', 1.1, 1.9, 1.9, 0.45, '#ffd34d')
      r(0.25, 0.4, 1.6, 0.6, '#c8302a')
      words('WELCOME', 1.05, 0.7, 1.4, 0.36, '#ffffff')
    },
    advert1() {
      r(0, 0, 4, 3.4, '#f6f1e2')
      r(0, 0, 4, 1.1, '#c8302a')
      r(0.3, 1.4, 1.5, 1.6, '#7fb7c9')
      shape([[0.3, 1.4], [1.0, 2.5], [1.8, 1.4]], '#4f8a4f')
      round(1.4, 2.65, 0.18, 0.18, '#ffe08a')
      words('เที่ยว', 2.9, 2.6, 1.8, 0.62, '#1f3f8f')
      words('ภาคใต้', 2.9, 1.9, 1.8, 0.62, '#1f3f8f')
      words('จังหวัดสงขลา', 2, 0.55, 3.4, 0.62, '#ffffff')
    },
  })
  Object.assign(T_, shopArt({ r, hole, glass, shade, fade, shape, round, line, wall, portal, slats, roller, pane, shelf, rnd, any, grey, PAINT, HOLE, PANE, GOODS }))
  // ---- from the two pictures to the textures
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)),
    byte = (v) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255),
    half = size / 2,
    colour = new Uint8Array(size * size * 4 * LAYERS),
    marks = new Uint8Array(half * half * 4 * LAYERS), // glass, light at night, hole, and which room lies behind it
    rooms = Object.keys(ROOMS)
  for (const [name, k] of Object.entries(LAYER)) {
    s = 7919 * (k + 3)
    for (const ctx of [g, m, o]) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, size, size)
    }
    T_[name]()
    const a = g.getImageData(0, 0, size, size).data,
      b = m.getImageData(0, 0, size, size).data,
      behind = rooms.indexOf(name) + 1,
      // (behind the fronts of the known shops lies whatever room the shop has)
      open = behind || FRONT_LAYERS.known.includes(name),
      e = open && o.getImageData(0, 0, size, size).data
    // the first row of a texture is its lowest
    for (let y = 0; y < size; y++)
      for (let x = 0, p = (size - 1 - y) * size * 4, q = (k * size + y) * size * 4; x < size; x++, p += 4, q += 4) {
        const paint = b[p]
        if (paint < 255) {
          const own = 1 - paint / 255
          for (let i = 0; i < 3; i++) colour[q + i] = own === 1 ? a[p + i] : byte(linear[a[p + i]] * own)
        }
        colour[q + 3] = linear[a[p + 1]] * paint * 0.8
        const h = (k * half + (y >> 1)) * half * 4 + (x >> 1) * 4
        marks[h] += b[p + 1] / 4
        marks[h + 1] += b[p + 2] / 4
        if (open) marks[h + 2] += e[p] / 4
        marks[h + 3] = behind
      }
  }
  return { colour, marks, size, half }
}

// ---- which front goes where ----
// the ranges a wall picks from: the groups above, and parts of them
const RANGE = {
  shop: GROUP.shop, // (the first two are rows of shop houses: every pair of bays has its own coat of paint)
  soi: [LAYER.roll, 9],
  ...Object.fromEntries(Object.entries(GROUP).filter(([k]) => k !== 'shop')),
  houseFront: [LAYER.hDoor, 4],
  houseSide: [LAYER.hWindow, 2],
  lobby: [LAYER.mallGlass, 1],
  foyer: [LAYER.foyer, 1],
  hall: [LAYER.glass, 1],
  shed: [LAYER.sheet, 2],
  gate: [LAYER.sheetDoor, 1],
  panels: [LAYER.panel, 2],
  gallery: [LAYER.corridor, 2],
  bands: [LAYER.ribbon, 1],
  grid: [LAYER.grid, 1],
  prayer: [LAYER.arches, 1],
}
const RANGES = Object.keys(RANGE),
  rangeId = (name) => RANGES.indexOf(name),
  PLAIN = 255, // a roof
  HUNG = 254, // something that sticks out of a front and says itself which layer it shows
  KNOWN = 253, // the front of a shop of the map: its layer, and the number of the room behind it
  BOARD = 252 // the board over it: the colour of its letters; that of the board itself is the paint
// by building style: [facing a street, facing a soi, an open side or back, up against the neighbour], each
// [the front at street level, the floors above it]
const DRESS = (() => {
  const all = (a, b, party) => [[a, b], [a, b], [a, b], [party || b, party || b]],
    houses = [['houseFront', 'houseUp'], ['houseFront', 'houseUp'], ['houseSide', 'houseUp'], ['houseSide', 'side']],
    shops = [['shop', 'upper'], ['soi', 'upper'], ['back', 'back'], ['side', 'side']]
  return [
    houses,
    shops,
    [['foyer', 'tower'], ['hall', 'tower'], ['bands', 'tower'], ['side', 'side']],
    all('gallery', 'office', 'side'), // schools
    [['watDoor', 'wat'], ['wat', 'wat'], ['wat', 'wat'], ['wat', 'wat']].map((w) => w.map((k) => (k === 'watDoor' || k === 'wat' ? 'temple' : k))),
    all('prayer', 'prayer', 'side'),
    all('shrine', 'shrine', 'side'),
    all('bands', 'gallery', 'side'), // hospitals
    [['gate', 'shed'], ['gate', 'shed'], ['shed', 'shed'], ['shed', 'shed']],
    all('shed', 'shed'),
    [['lobby', 'panels'], ['lobby', 'panels'], ['panels', 'panels'], ['panels', 'panels']],
    all('bands', 'bands', 'side'), // offices
    all('prayer', 'bands'),
    [['market', 'blocks_'], ['market', 'blocks_'], ['market', 'blocks_'], ['side', 'side']].map(([a, b]) => [a, b === 'blocks_' ? 'back' : b]),
    [['lobby', 'panels'], ['lobby', 'panels'], ['panels', 'panels'], ['panels', 'panels']],
    [['lobby', 'stripe'], ['lobby', 'stripe'], ['stripe', 'stripe'], ['stripe', 'stripe']],
    all('market', 'bands'),
    all('bands', 'bands', 'side'),
    all('lobby', 'bands'),
    [['foyer', 'condo'], ['hall', 'condo'], ['bands', 'condo'], ['side', 'condo']], // condominiums
    [['market', 'shed'], ['market', 'shed'], ['market', 'shed'], ['shed', 'shed']], // market halls
  ].map((w) => w.map(([a, b]) => [rangeId(a), rangeId(b)]))
})()
// the same throw of the dice here and on the graphics card: a number from 0 to 1 for three whole numbers
function dice(a, b, c) {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b) ^ Math.imul(c + 1, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 8) / 16777216
}
// how a row of shop houses is laid out, bay by bay (the numbers are the third one of the throw; two bays share an awning,
// a coat of paint and a kind of window)
const SHOP = { awning: 2, cloth: 3, paint: 6, window: 7, alike: 8 }
const PAINTS = ['#ece8de', '#d9d6cd', '#e8d9a8', '#b9cfb4', '#b4cbd8', '#dcb7a2', '#cfc3ac', '#e6e0d2']
// ---- the sky and the street as glass and car paint mirror them (set by the drive mode's sky)
const skyTint = { top: { value: new T.Color(0x4b8fdc) }, haze: { value: new T.Color(0xe6e1d3) }, ground: { value: new T.Color(0x4a4a48) }, sun: { value: new T.Vector3(0, 1, 0) }, day: { value: 1 } }
// the rooms as a table the graphics card can read, twelve dots for each: the opening; how deep, back, sides, lamp; floor;
// ceiling; and twice four for the things in it. A plain colour is a number below nought
const ROOM_DOTS = 12,
  roomId = (() => {
    const all = Object.keys(ROOMS)
    return (name) => all.indexOf(name) + 1
  })()
function roomTable() {
  const names = Object.keys(ROOMS),
    data = new Float32Array((names.length + 1) * ROOM_DOTS * 4),
    skin = (q) => (q[0] === '#' ? -1 - parseInt(q.slice(1), 16) : LAYER[q])
  names.forEach((name, i) => {
    const { at, deep, back, side, lamp, floor, top, things = [] } = ROOMS[name],
      put = (k, ...v) => data.set(v, ((i + 1) * ROOM_DOTS + k) * 4)
    put(0, ...at)
    put(1, deep, skin(back), skin(side), lamp)
    put(2, skin(floor))
    put(3, skin(top))
    things.forEach(([x0, x1, y0, y1, z0, z1, cover, kind = 0], k) => {
      put(4 + k * 2, x0, x1, y0, y1)
      put(5 + k * 2, z0, z1, skin(cover), kind === 'legs' ? -1 : kind)
    })
  })
  const t = new T.DataTexture(data, ROOM_DOTS, names.length + 1, T.RGBAFormat, T.FloatType)
  t.needsUpdate = true
  return t
}
let fronts = null
function frontTextures() {
  if (fronts) return fronts
  const { colour, marks, size, half } = paintFronts(),
    make = (data, n, format, space) => {
      const t = new T.DataArrayTexture(data, n, n, LAYERS)
      t.format = format
      t.colorSpace = space
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.magFilter = T.LinearFilter
      t.minFilter = T.LinearMipmapLinearFilter
      t.generateMipmaps = true
      // (sharp down the street; without a graphics card that would cost too much)
      t.anisotropy = pacer.soft ? 1 : min(8, renderer.capabilities.getMaxAnisotropy())
      t.needsUpdate = true
      return t
    }
  return (fronts = { colour: make(colour, size, T.RGBAFormat, T.SRGBColorSpace), marks: make(marks, half, T.RGBAFormat, T.NoColorSpace), rooms: roomTable() })
}
// the material of walls, roofs and all that hangs on them. Where a dot lies on its wall comes with it: how many bays
// along (vAt.x) and how many storeys up (vAt.y); and what the wall wears: vFront = the range at street level, the
// range above, the building's own number for the dice, how many storeys it has
// The map is a toy town seen from above (an orthographic camera): its colours are a little stronger than in the street
const CHEER = `
        vec3 cheer(vec3 c, float k) { return max(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, k), 0.0); }`
// dice(a, b, c) as in the script below, and weathered concrete: blotches, damp patches, and specks as you come nearer (px:
// how much of it one dot of the picture covers)
const WEATHER = `
        float dice(int a, int b, int c) {
          uint h = uint(a + 1) * 0x9e3779b1u ^ uint(b + 1) * 0x85ebca6bu ^ uint(c + 1) * 0xc2b2ae35u;
          h = (h ^ (h >> 15)) * 0x2c1b3c6du;
          h = (h ^ (h >> 12)) * 0x297a2d39u;
          h ^= h >> 15;
          return float(h >> 8) / 16777216.0;
        }
        float speck(vec2 p) {
          vec2 i = floor(p), f = p - i;
          f *= f * (3.0 - 2.0 * f);
          int a = int(i.x), b = int(i.y);
          return mix(mix(dice(a, b, 3), dice(a + 1, b, 3), f.x), mix(dice(a, b + 1, 3), dice(a + 1, b + 1, 3), f.x), f.y);
        }
        float weathered(vec2 p, float px) {
          float c = 1.0 + (speck(p * 7.0) - 0.5) * 0.2 - 0.17 * smoothstep(0.62, 0.8, speck(p * 11.0 + 40.0));
          if (px < 0.02) c += (speck(p * 41.0) - 0.5) * 0.15 * (1.0 - smoothstep(0.006, 0.02, px));
          if (px < 0.003) c += (speck(p * 290.0) - 0.5) * 0.13 * (1.0 - smoothstep(0.001, 0.003, px));
          return c;
        }`
// What one sees through a hole in a front: the walls, the floor or the ceiling of the room behind it, or one of the four
// things that stand in it, whichever the line from the eye through that spot meets first. p: the spot, in the metres of a bay;
// d: the way the line runs on, in the same metres for every unit of the town; from: how many units the eye is away; gx, gy: how
// far the spot moves on the front from one dot of the picture to the next (from which follows how much of a wall one dot sees).
// The fourth number is how light the room is by itself
const INSIDE = `
        uniform highp sampler2D uRooms;
        const vec2 BAY = vec2(${FRONT.bay.toFixed(1)}, ${FRONT.storey.toFixed(1)});
        vec3 skin(float s, vec2 at, vec2 gx, vec2 gy, vec3 paint) {
          if (s < 0.0) {
            float v = -s - 1.0;
            vec3 c = vec3(floor(v / 65536.0), floor(mod(v, 65536.0) / 256.0), mod(v, 256.0)) / 255.0;
            return c * c;
          }
          vec4 f = textureGrad(uFronts, vec3(at / BAY, s), gx / BAY, gy / BAY);
          return f.rgb + paint * f.a * 1.5;
        }
        vec4 inside(int room, vec3 p, vec3 d, float from, vec2 gx, vec2 gy, vec3 paint) {
          vec4 box = texelFetch(uRooms, ivec2(0, room), 0), way = texelFetch(uRooms, ivec2(1, room), 0);
          d = mix(d, vec3(1e-3), vec3(lessThan(abs(d), vec3(1e-3))));
          p.xy = clamp(p.xy, box.xz + 0.001, box.yw - 0.001);
          vec3 ends = (vec3(d.x < 0.0 ? box.x : box.y, d.y < 0.0 ? box.z : box.w, way.x) - p) / d;
          float t = min(ends.x, min(ends.y, ends.z)), s = way.y, shade = 1.0;
          vec3 q = p + d * t;
          vec2 at = q.xy, side = vec2(-d.z, -d.y) / d.x;
          int face = 0;
          if (t < ends.z) {
            if (t == ends.x) {
              face = 1;
              at = vec2(q.z + 0.6, q.y);
              s = way.z;
              shade = 0.82;
            } else {
              s = texelFetch(uRooms, ivec2(d.y < 0.0 ? 2 : 3, room), 0).x;
              shade = d.y < 0.0 ? 1.0 : 0.62;
            }
          }
          for (int i = 4; i < ${ROOM_DOTS}; i += 2) {
            vec4 a = texelFetch(uRooms, ivec2(i, room), 0);
            if (a.y <= a.x) break;
            vec4 b = texelFetch(uRooms, ivec2(i + 1, room), 0);
            vec3 u = (vec3(a.x, a.z, b.x) - p) / d, v = (vec3(a.y, a.w, b.y) - p) / d, near = min(u, v), far = max(u, v);
            float first = max(near.x, max(near.y, near.z));
            if (first <= 0.0 || first >= t || first >= min(far.x, min(far.y, far.z))) continue;
            vec3 h = p + d * first;
            bool front = first == near.z, flank = first == near.x;
            // (a table is a top on four posts; a row of stools has gaps)
            if (b.w < 0.0 && (front || flank) && h.y < a.w - 0.09 && (front ? min(h.x - a.x, a.y - h.x) : min(h.z - b.x, b.y - h.z)) > 0.08) continue;
            if (b.w > 0.0 && fract((h.x - a.x) / (a.y - a.x) * (b.w - 0.3)) > 0.7) continue;
            t = first;
            q = h;
            s = b.z;
            face = flank ? 1 : 0;
            at = front ? h.xy : flank ? h.zy : vec2(h.x, a.w - 0.03);
            shade = front ? 0.92 : flank ? 0.7 : 1.12;
            // (darker towards the floor)
            shade *= mix(0.7, 1.0, smoothstep(0.0, 0.5, h.y));
          }
          float grow = 1.0 + t / from;
          if (face == 1) {
            gx = vec2(gx.x * side.x, gx.y + gx.x * side.y);
            gy = vec2(gy.x * side.x, gy.y + gy.x * side.y);
          }
          vec3 c = skin(s, at, gx * grow, gy * grow, paint);
          // a tube on the ceiling
          if (d.y > 0.0 && t == ends.y && way.w > 0.2 && abs(q.x - 0.5 * (box.x + box.y)) < 0.75 && abs(q.z - 0.45 * way.x) < 0.07) c = vec3(1.6);
          // daylight falls in from the street, and in every corner it is a little darker
          float corner = min(min(q.x - box.x, box.y - q.x), min(q.y - box.z, way.x - q.z));
          shade *= mix(0.74, 1.0, smoothstep(0.0, 0.45, corner + step(0.001, abs(t - ends.y)) * 0.1));
          return vec4(c * shade * (mix(0.2, 0.86, exp(-0.42 * q.z)) + way.w * 0.34), way.w);
        }`
function wallMaterial(o = {}) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, ...o })
  mat.onBeforeCompile = (sh) => {
    const { colour, marks, rooms } = frontTextures()
    Object.assign(sh.uniforms, {
      uFronts: { value: colour },
      uMarks: { value: marks },
      uRooms: { value: rooms },
      uRange: { value: RANGES.map((k) => new T.Vector2(...RANGE[k])) },
      uPaints: { value: PAINTS.map((c) => new T.Color(c)) },
      uDusk: windowGlow,
      uTop: skyTint.top,
      uHaze: skyTint.haze,
      uFloorTint: skyTint.ground,
      uGrain: { value: grain },
    })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 wl;\nattribute vec4 wt;\nvarying vec2 vAt;\nvarying vec4 vFront;\nvarying vec3 vSpot;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = wl / 256.0 - vec2(0.0, 1.0);\nvFront = wt;\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mediump sampler2DArray uFronts, uMarks;
        uniform vec2 uRange[${RANGES.length}];
        uniform vec3 uPaints[${PAINTS.length}], uTop, uHaze, uFloorTint;
        uniform float uDusk;
        uniform sampler2D uGrain;
        varying vec2 vAt;
        varying vec4 vFront;
        varying vec3 vSpot;${WEATHER}${CHEER}${INSIDE}`,
      )
      .replace(
        '#include <color_fragment>',
        `vec3 paint = vColor.rgb, shines = vec3(0.0);
        int kind = int(vFront.x + 0.5);
        // (within a building it is as light as its last number says: the garages)
        float glassy = 0.0, inner = kind >= ${HUNG} && vFront.w > 1.5 ? vFront.w / 255.0 : 1.0;
        // (what sticks out of a wall; a shop of the map; a bay may be the mirror image of the one beside it)
        bool loose = kind == ${HUNG} || kind == ${BOARD}, known = kind == ${KNOWN};
        float turned = 1.0;
        #ifdef STREET
        // the wall's own directions as the camera has them: up, out of the wall, to the right for whoever stands before it
        vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), wallUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, wallOut = normalize(cross(vx, vy)), wallRight = normalize(cross(wallUp, wallOut));
        vec2 cu = vSpot.xz * 0.61 + vSpot.y * 0.37, cx = dFdx(cu), cy = dFdy(cu);
        vec4 cloudy = vec4(0.5);
        if (kind == ${PLAIN}) {
          cloudy = textureGrad(uGrain, cu, cx, cy);
          if (vFront.y > 1.5) {
            // sheet metal: ribs down the slope, a lap every few metres, and no sheet quite like the next; rust where the rain stands
            float rib = vAt.x * 15.0, fine = 1.0 - smoothstep(0.25, 0.6, fwidth(rib)), at_ = fract(rib), lap = fract(vAt.y * 0.8);
            float rust = smoothstep(0.58, 0.82, cloudy.b * 0.7 + cloudy.a * 0.4), other = dice(int(floor(vAt.x * 1.25)), int(floor(vAt.y * 0.8)), 6);
            paint *= (0.84 + 0.24 * cloudy.g) * (0.9 + 0.2 * other) * (1.0 - 0.3 * smoothstep(0.66, 0.9, at_) * fine) * (1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.03 + fwidth(vAt.y), lap)));
            paint = mix(paint, vec3(0.2, 0.09, 0.045), 0.45 * rust);
            bump = (wallRight * mat3(viewMatrix)) * 0.5 * (step(0.66, at_) - step(0.9, at_) * 2.0) * fine;
            gloss = 0.3 * (1.0 - rust);
          } else if (vFront.y > 0.5) {
            // tiles: each row lies over the next one, and not all of them are as old
            float row = vSpot.y * 190.0, rows = 1.0 - smoothstep(0.25, 0.6, fwidth(row)), at_ = fract(row);
            vec2 id = vec2(floor(row), floor(dot(vSpot.xz, normalize(wallRight * mat3(viewMatrix)).xz) * 110.0));
            paint *= (1.0 - 0.45 * smoothstep(0.72, 1.0, at_) * rows) * (0.86 + 0.28 * cloudy.g) * (0.9 + 0.2 * mix(0.5, dice(int(id.x), int(id.y), 5), rows));
            bump = vec3(0.0, 0.3 * (at_ - 0.5) * rows, 0.0);
            gloss = 0.22;
          } else {
            // concrete, cast in fields of four metres, with the marks of old puddles
            vec4 s = flatStuff(vSpot.xz, ${STUFF.concrete}.0, 25.0, 0.5);
            vec2 joint = abs(fract(vAt + 0.5) - 0.5), w = fwidth(vAt), dark = (1.0 - smoothstep(vec2(0.003), 0.003 + w * 1.2, joint)) * clamp(0.007 / w, 0.0, 1.0);
            paint *= s.z * (0.8 + 0.3 * cloudy.r) * (1.0 - 0.28 * smoothstep(0.5, 0.75, cloudy.b * 0.6 + cloudy.a * 0.4)) * (1.0 - 0.4 * max(dark.x, dark.y));
            bump.xz = s.xy * 0.4;
          }
          diffuseColor.rgb = paint * inner;
        } else {
          vec2 at = vAt, gx = dFdx(vAt), gy = dFdy(vAt);
          if (known) turned = gx.x * dot(vx, wallRight) + gy.x * dot(vy, wallRight) < 0.0 ? -1.0 : 1.0;
        #else
        if (kind == ${PLAIN}) {
          // a roof: rows of tiles or sheet metal on a slope, weathered concrete on a flat one
          float row = vSpot.y * 190.0, rows = 1.0 - smoothstep(0.25, 0.6, fwidth(row));
          if (vFront.y > 1.5) paint *= 1.0 - 0.3 * smoothstep(0.6, 0.9, fract(vAt.x * 15.0)) * (1.0 - smoothstep(0.25, 0.6, fwidth(vAt.x * 15.0)));
          else paint *= vFront.y > 0.5 ? 1.0 - 0.3 * smoothstep(0.55, 1.0, fract(row)) * rows : 1.0;
          if (vFront.y < 0.5 && !isOrthographic) {
            // (cast in fields of four metres: vAt counts them)
            float px = max(length(dFdx(vSpot.xz)), length(dFdy(vSpot.xz)));
            vec2 joint = abs(fract(vAt + 0.5) - 0.5), w = fwidth(vAt), dark = (1.0 - smoothstep(vec2(0.003), 0.003 + w * 1.2, joint)) * clamp(0.007 / w, 0.0, 1.0);
            paint *= weathered(vSpot.xz, px) * (1.0 - 0.34 * max(dark.x, dark.y));
          }
          diffuseColor.rgb = (isOrthographic ? cheer(paint, 1.3) : paint) * inner;
        } else {
          vec2 at = vAt, gx = dFdx(vAt), gy = dFdy(vAt);
          vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition);
          if (known) {
            vec3 right_ = cross((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, cross(vx, vy));
            turned = gx.x * dot(vx, right_) + gy.x * dot(vy, right_) < 0.0 ? -1.0 : 1.0;
          }
        #endif
          float wide = max(abs(gx.x) + abs(gy.x), abs(gx.y) + abs(gy.y)), layer = kind == ${BOARD} ? ${LAYER.plate}.0 : vFront.y, lit = 1.0, dim = inner;
          if (!loose) {
            // (where a bay is no bigger than a dot, one front stands for the whole wall)
            bool far = wide > 0.45;
            if (!known) {
            int bay = far ? 0 : int(floor(at.x)), storey = far ? min(int(max(at.y, 0.0)), 1) : int(max(at.y, 0.0)), own = int(vFront.z + 0.5), pair = bay >> 1;
            bool shop = kind < 2;
            vec2 from = uRange[storey == 0 ? kind : int(vFront.y + 0.5)];
            float pick = storey == 0 ? dice(bay, own, 1) : dice(!shop || dice(0, own, ${SHOP.alike}) < 0.6 ? 0 : pair, own, ${SHOP.window});
            layer = from.x + floor(pick * from.y);
            lit = step(storey == 0 ? 0.25 : 0.55, dice(bay, own, 40 + storey));
            if (shop) {
              int hue = int(dice(pair, own, ${SHOP.paint}) * ${(PAINTS.length * 1.8).toFixed(1)});
              if (hue < ${PAINTS.length}) paint = mix(paint, uPaints[hue], 0.8);
              if (storey > 0 && dice(bay, own, 16 + storey) < 0.17) layer = uRange[${rangeId('worn')}].x + floor(dice(bay, own, 70 + storey) * uRange[${rangeId('worn')}].y);
            }
            }
            // dirt splashed up from the street, a ledge along the top
            float up = vFront.w - vAt.y;
            dim = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.16, vAt.y));
            if (!far) dim *= up < 0.035 ? 1.12 : up < 0.075 ? 0.72 : 1.0;
          }
          #ifdef STREET
          {
            // (from close by the edge between two dots of the drawing is crisp, and not a soft blend as wide as a dot)
            vec2 t = at * ${FRONT.size}.0, b = floor(t - 0.5) + 0.5, w = clamp((abs(gx) + abs(gy)) * ${FRONT.size}.0, 0.02, 1.0);
            at = (b + clamp((t - b - 0.5) / w + 0.5, 0.0, 1.0)) / ${FRONT.size}.0;
          }
          vec4 f = textureGrad(uFronts, vec3(at, layer), gx, gy);
          const vec2 PER = vec2(${(1 / (FRONT.bay * 0.024)).toFixed(2)}, ${(1 / (FRONT.storey * 0.024)).toFixed(2)});
          // (far down the street that is less than a dot)
          float RECESS = 0.0034 * (1.0 - smoothstep(0.05, 0.08, wide));
          bool sunk_ = !loose && wide < 0.08 && f.a < 0.2;
          if (sunk_) {
            // Whatever is not wall, windows, doors, shutters, lies a hand's breadth deeper: from the side one sees past the edge
            // of the opening, or what thickness the wall has; and the sun does not reach into its corner
            vec3 look = normalize(-vViewPosition), sun = (viewMatrix * vec4(uSunWay, 0.0)).xyz;
            float into = max(-dot(look, wallOut), 0.12), so = dot(sun, wallOut);
            vec2 slip = clamp(vec2(dot(look, wallRight) * turned, dot(look, wallUp)) / into, -4.0, 4.0) * RECESS * PER;
            vec4 g = textureGrad(uFronts, vec3(at + slip, layer), gx, gy);
            if (g.a < 0.2) {
              at += slip;
              f = g;
            } else {
              f = vec4(0.0, 0.0, 0.0, 0.52);
              bump = (abs(slip.x) * PER.y > abs(slip.y) * PER.x ? -sign(slip.x) * turned * wallRight : -sign(slip.y) * wallUp) * mat3(viewMatrix) * 1.6;
              cave = 0.75;
            }
            if (so > 0.04) veil = 1.0 - smoothstep(0.1, 0.3, textureGrad(uFronts, vec3(at + vec2(dot(sun, wallRight) * turned, dot(sun, wallUp)) / so * RECESS * PER, layer), gx, gy).a);
          }
          // (where a wall is nothing but paint there is no glass, no lamp and no hole, and where it is not painted no plaster
          // is to be seen: of the two looks into the drawers each dot takes only the one that tells it something)
          vec4 mark = loose || f.a < 0.45 || wide > 0.02 ? textureGrad(uMarks, vec3(at, layer), gx, gy) : vec4(0.0);
          if (!loose && f.a > 0.04) {
            cloudy = textureGrad(uGrain, cu, cx, cy);
            // plaster with pores, washed out and streaked by the rain, the older the worse; here and there a net of cracks
            float years = dice(3, int(vFront.z + 0.5), 91), up = vFront.w - vAt.y;
            vec2 uv = vAt * vec2(${(FRONT.bay / 2.4).toFixed(4)}, ${(FRONT.storey / 2.4).toFixed(4)}) + vFront.z * 0.37;
            float fine = 1.0 - smoothstep(0.02, 0.035, wide);
            vec4 plaster = vec4(0.5);
            if (fine > 0.0) plaster = mix(plaster, textureGrad(uStuff, vec3(uv, ${STUFF.concrete}.0), gx * vec2(${(FRONT.bay / 2.4).toFixed(4)}, ${(FRONT.storey / 2.4).toFixed(4)}), gy * vec2(${(FRONT.bay / 2.4).toFixed(4)}, ${(FRONT.storey / 2.4).toFixed(4)})), fine);
            float streak = texture2D(uGrain, vec2(vSpot.x + vSpot.z, vSpot.y * 0.09) * 2.7).g, torn = fine * 0.5 * smoothstep(0.55, 1.0, years) * smoothstep(0.5, 0.64, cloudy.a);
            vec4 net = vec4(0.5);
            if (torn > 0.004) net = textureGrad(uStuff, vec3(uv * 0.31, ${STUFF.cracks}.0), gx * vec2(${((FRONT.bay / 2.4) * 0.31).toFixed(4)}, ${((FRONT.storey / 2.4) * 0.31).toFixed(4)}), gy * vec2(${((FRONT.bay / 2.4) * 0.31).toFixed(4)}, ${((FRONT.storey / 2.4) * 0.31).toFixed(4)}));
            float grime = smoothstep(0.42, 0.75, streak) * (0.16 + 0.5 * exp(-up * 1.7)) * (0.25 + years) + 0.22 * years * (1.0 - smoothstep(0.0, 0.35 + 0.3 * cloudy.b, vAt.y));
            paint = mix(paint, vec3(dot(paint, vec3(0.3333))), 0.3 * grime) * (0.94 + 0.12 * cloudy.r) * (1.0 - 0.75 * grime) * (0.72 + 0.56 * plaster.z) * mix(1.0, min(net.z * 2.0, 1.0), torn);
            vec2 tilt = (plaster.xy * 2.0 - 1.0) * 0.4 + (net.xy * 2.0 - 1.0) * torn * 0.8;
            bump += (wallRight * tilt.x + wallUp * tilt.y) * mat3(viewMatrix) * step(0.2, f.a) * (1.0 - smoothstep(0.02, 0.1, wide));
          }
          // glass: no colour of its own to speak of, but it mirrors; no two panes hang quite alike
          float pane = mark.r * step(f.a, 0.2);
          f.rgb *= 1.0 - 0.6 * pane;
          gloss = mix(gloss, 0.985, pane);
          sheen = mix(sheen, 0.05, pane);
          if (pane > 0.5) {
            vec2 id = floor(at * vec2(4.0, 2.0));
            bump += (wallRight * (dice(int(id.x), int(id.y), 11) - 0.5) + wallUp * (dice(int(id.x), int(id.y), 12) - 0.5)) * mat3(viewMatrix) * 0.05;
          }
          // (into a room the sun hardly falls)
          veil *= 1.0 - 0.8 * step(0.02, mark.b);
          #else
          vec4 f = textureGrad(uFronts, vec3(at, layer), gx, gy), mark = textureGrad(uMarks, vec3(at, layer), gx, gy);
          #endif
          // (of a board the picture only says where its letters are)
          if (kind == ${BOARD}) f = vec4(paint * f.g + vFront.yzw / 255.0 * (f.r + f.b), 0.0);
          diffuseColor.rgb = (f.rgb + paint * f.a * 1.5) * dim;
          // windows with a lamp behind them, shops open to the street, lighted signs
          shines = uDusk * lit * mark.g * mix(f.rgb * 1.7, vec3(1.0, 0.7, 0.36) * 0.85, mark.r);
          #ifdef STREET
          if (uDusk > 0.0 && !loose && mark.r > 0.02) {
            // from close by no two of them are alike: bulbs, tubes, somewhere a television; curtains; lighter towards the ceiling
            int b = int(floor(vAt.x)), k = int(max(vAt.y, 0.0)), o = int(vFront.z + 0.5);
            float which = dice(b, o, 44 + k), drawn = dice(b, o, 61 + k), y = fract(at.y);
            vec3 hue = which < 0.5 ? vec3(1.0, 0.72, 0.4) : which < 0.9 ? vec3(0.86, 0.95, 0.9) : vec3(0.42, 0.55, 0.95) * 0.6;
            float fold = drawn > 0.45 ? 0.72 + 0.2 * sin(at.x * 110.0 + 4.0 * sin(at.x * 19.0 + drawn * 40.0)) : mix(0.45, 1.25, smoothstep(0.42, 0.78, y + 0.05 * sin(at.x * 25.0 + drawn * 60.0)));
            shines = mix(shines, uDusk * lit * mark.g * hue * mix(0.7, fold, 1.0 - smoothstep(0.1, 0.4, wide)) * (0.32 + 0.5 * dice(b, o, 80 + k)), mark.r);
          }
          #endif
          if (mark.b > 0.004) {
            // through a hole into the room behind it. (Far off, where a bay is only a dozen dots wide: the colour of its back
            // wall, as light as it is in there)
            int room = known ? int(vFront.z + 0.5) : int(mark.a * 255.0 + 0.5);
            if (!known && (room == ${roomId('stall')} || room == ${roomId('stall2')})) {
              int o = int(vFront.z + 0.5), n = int(max(floor(vAt.x), 0.0));
              room = ${roomId('stall')} + (n * 3 + int(dice(n / 8, o, 98) * 8.0)) % 8;
            } else if (!known && (room == ${roomId('mallGlass')} || room == ${roomId('foyer')})) {
              int o = int(vFront.z + 0.5);
              room += int(dice((int(max(floor(vAt.x), 0.0)) + int(dice(0, o, 93) * 3.0)) / 3, o, 97) * (room == ${roomId('foyer')} ? 4.0 : 8.0));
            }
            float near = 1.0 - smoothstep(0.07, 0.1, wide);
            vec4 seen = vec4(0.0);
            if (near < 1.0) {
              vec4 way = texelFetch(uRooms, ivec2(1, room), 0);
              seen = vec4(skin(way.y, BAY * 0.5, vec2(BAY.x, 0.0), vec2(0.0, BAY.y), paint) * (0.2 + 0.66 * exp(-0.3 * way.x) + way.w * 0.34), way.w);
            }
            if (near > 0.0) {
              // the wall's own directions as the camera has them: up, out of the wall, to the right; and how many of its metres go into
              // a unit of the town
              vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, out_ = normalize(cross(vx, vy)), right = normalize(cross(up, out_)),
                eye = isOrthographic ? vec3(0.0, 0.0, -1.0) : normalize(-vViewPosition);
              vec2 metres = BAY * vec2(length(vec2(gx.x, gy.x)) / max(length(vec2(dot(vx, right), dot(vy, right))), 1e-9), length(vec2(gx.y, gy.y)) / max(length(vec2(dot(vx, up), dot(vy, up))), 1e-9));
              vec4 deep = inside(room, vec3(fract(at) * BAY, 0.0), vec3(dot(eye, right) * metres.x * turned, dot(eye, up) * metres.y, -dot(eye, out_) * sqrt(metres.x * metres.y)), isOrthographic ? 1e6 : length(vViewPosition), gx * BAY, gy * BAY, paint);
              seen = mix(seen, deep, near);
            }
            diffuseColor.rgb += seen.rgb * mark.b * dim;
            shines += seen.rgb * mark.b * uDusk * lit * (0.25 + seen.a);
            #ifdef STREET
            // (and by day the lamps in there are on as well)
            shines += seen.rgb * mark.b * seen.a * lit * 0.3 * (1.0 - uDusk);
            #endif
          }
          // (at dusk there is a lamp on in every other garage)
          if (inner < 1.0) shines = diffuseColor.rgb * uDusk * step(110.0, vFront.z) * 0.6;
          if (isOrthographic) diffuseColor.rgb = cheer(diffuseColor.rgb, 1.2);
          #ifndef STREET
          glassy = mark.r * (1.0 - smoothstep(0.18, 0.3, wide));
          #endif
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shines;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif (inner < 1.0) reflectedLight.directDiffuse *= 0.12;')
      .replace(
        '#include <opaque_fragment>',
        `if (glassy > 0.02) {
          vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, ray = reflect(-eye, normal);
          float h = dot(ray, up), edge = 1.0 - max(dot(eye, normal), 0.0);
          vec3 env = mix(uFloorTint, mix(uHaze, uTop, sqrt(clamp(h * 1.3, 0.0, 1.0))), smoothstep(-0.12, 0.08, h));
          outgoingLight = mix(outgoingLight, env, glassy * (0.14 + 0.6 * edge * edge * edge));
        }
        #include <opaque_fragment>`,
      )
  }
  mat.customProgramCacheKey = () => 'walls'
  return mat
}
// ---- the shops of the map ----
// `town.boards`: the name of every one, its trade, the middle of its front on the wall, the house, a second line for its board,
// how many bays it has, and its Chinese name if it goes by one. What follows from the trade (trades.js) is settled here, once
// for all: how it opens to the street, the room behind that, the colours of its board
const shopList = [],
  // what is beside the entrance of a front that has only one
  ASIDE = { lobby: 'glass', bank: 'glass', cafe: 'clear', white: 'clear', tiled: 'open', grille: 'clear' }
const shopOf = (() => {
  const hues = new Map() // the colours of the boards so far, by squares of a quarter of a unit
  return ([name, kind, x, z, house, small = '', bays = 1, han = '']) => {
    const trade = tradeOf(kind),
      n = shopList.length,
      choices = trade.front.split(' '),
      front = choices[Math.floor(dice(n, house, 120) ** 1.5 * choices.length)], // (the first is the usual one)
      i = Math.floor(x * 4),
      j = Math.floor(z * 4),
      near = []
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of hues.get(cellKey(a, b)) || []) if (hypot(q.x - x, q.z - z) < 0.12 + 0.05 * bays) near.push(q.color)
    const paint = boardPaint(name, kind, dice(n, house, 121), near),
      key = cellKey(i, j)
    hues.set(key, [...(hues.get(key) || []), { x, z, color: paint[0] }])
    const main = bays > 2 ? 1 : 0,
      fronts = [...Array(bays).keys()].map((q) => LAYER[q === main ? front : ASIDE[front] || front]),
      die = dice(n, house, 122),
      // (how much of the height there is its board takes: they are never all of a size)
      high = trade.wide || bays > 1 ? 1 : [1, 0.88, 1, 0.76][Math.floor(((die * 61) % 1) * 4)],
      shop = { n, name, kind, trade, x, z, house, small, bays, han, front, fronts, room: roomId(trade.room), paint, die, high, brand: BRAND_PAINT.some(([word]) => name.includes(word)), a: 0, b: 0 }
    shopList.push(shop)
    return shop
  }
})()
// ---- all walls and roofs of the town in one mesh ----
// the walls along the streets, for what sticks out of them when you drive past (frontage.js). kind: 0 a row of shops on a
// street, 1 on a soi, 2 any other front; shops: those of the map on it, from which bay to which
const shopFronts = []
// Every wall of the houses once, for whoever looks for a place on it (yards.js, garages.js): the first of its four corners in
// the mesh, and where its two triangles begin in the index. A wall that is cut open for a shop has NO triangles of its own
const houseWalls = [],
  NO = 0xffffffff,
  // the shops on a wall, by its first corner
  shopsOn = new Map()
// an outline drawn inwards from all its sides: every corner by its own distance d[i]
const inwards = (side, out, d) =>
  side.map((s, i) => {
    const p = side[(i + side.length - 1) % side.length],
      m = d[i] / max(0.3, 1 + p.ux * s.ux + p.uz * s.uz)
    return [s.x - (p.uz + s.uz) * out * m, s.z + (p.ux + s.ux) * out * m]
  })
// the corners that went too far in: an edge turned round there, another side is nearer than their own, or two
// edges cut through each other
function crossed(side, pts, d) {
  const bad = new Set(),
    n = side.length,
    left = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0
  side.forEach((s, i) => {
    const j = (i + 1) % n,
      [x, z] = pts[i]
    if ((pts[j][0] - x) * s.ux + (pts[j][1] - z) * s.uz < 0.002) bad.add(i).add(j)
    for (const q of side) {
      const u = clamp((x - q.x) * q.ux + (z - q.z) * q.uz, 0, q.l)
      if (hypot(x - q.x - q.ux * u, z - q.z - q.uz * u) < d[i] * 0.97) bad.add(i)
    }
    // (against the edges drawn in and against the walls)
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n,
        wall = [[side[k].x, side[k].z], [side[k].X, side[k].Z]]
      if (left(pts[i], pts[j], wall[0]) !== left(pts[i], pts[j], wall[1]) && left(...wall, pts[i]) !== left(...wall, pts[j])) bad.add(i).add(j)
      if (k !== i && k !== j && m !== i && left(pts[i], pts[j], pts[k]) !== left(pts[i], pts[j], pts[m]) && left(pts[k], pts[m], pts[i]) !== left(pts[k], pts[m], pts[j])) bad.add(i).add(j).add(k).add(m)
    }
  })
  return bad
}
// how far in from every corner the tiles of a roof can run: the same all round where the wings are wide enough,
// else less in the narrow ones
function tiles(side, out) {
  for (const far of [0.12, 0.1, 0.08, 0.064, 0.05, 0.038]) {
    const d = side.map(() => far)
    if (!crossed(side, inwards(side, out, d), d).size) return d
  }
  const d = side.map(() => 0.1)
  for (let i = 0; i < 12; i++) {
    const bad = crossed(side, inwards(side, out, d), d)
    if (!bad.size) return d
    for (const k of bad) d[k] *= 0.6
  }
  return null
}
const SLAB = new T.Color('#a8a298')
// (from this height on, in decimetres, a house is a tower: it has a parapet, and a house for the lifts on its roof)
const HIGH_RISE = 250
// (but not where a roof made by hand goes on top: a sign that says so, today.js)
const roofed = (pts) => (town.signs || []).some((s) => s.roof && insidePoly(pts, ...s.at))
// (the corners and triangles of all houses: their roofs carry you, see solids.js)
let houseMesh = null
function raise(blds, styles, HS) {
  const BAY = FRONT.bay / MPU,
    STOREY = FRONT.storey / MPU
  let nv = 0,
    ni = 0
  for (const { b, pts } of blds) {
    const tiled = styles[b[0]]?.hip
    if (styles[b[0]]?.gables) [nv, ni] = [nv + 900, ni + 1500]
    nv += (tiled ? 7 : 5) * pts.length + 2 + (b[1] > HIGH_RISE ? 20 : 0)
    ni += (tiled ? 15 : 9) * pts.length + 12 + (b[1] > HIGH_RISE ? 30 : 0)
  }
  // (a shop of the map cuts its wall into pieces: 20 corners more at the most, and as many for every wall round a bend)
  nv += (town.boards?.length || 0) * 28
  ni += (town.boards?.length || 0) * 42
  let pos = new Float32Array(nv * 3),
    col = new Uint8Array(nv * 3),
    wl = new Uint16Array(nv * 2),
    wt = new Uint8Array(nv * 4),
    idx = new Uint32Array(ni)
  let v = 0,
    f = 0
  const put = (x, y, z, c, u, s, a, b, own, floors) => {
    pos[v * 3] = x
    pos[v * 3 + 1] = y
    pos[v * 3 + 2] = z
    col[v * 3] = c.r * 255
    col[v * 3 + 1] = c.g * 255
    col[v * 3 + 2] = c.b * 255
    wl[v * 2] = u * 256
    wl[v * 2 + 1] = max(0, s + 1) * 256
    wt[v * 4] = a
    wt[v * 4 + 1] = b
    wt[v * 4 + 2] = own
    wt[v * 4 + 3] = floors
    return v++
  }
  const tri = (a, b, c) => {
    idx[f++] = a
    idx[f++] = b
    idx[f++] = c
  }
  // what a wall looks out on: 0 a street, 1 a soi, 2 nothing near, 3 the neighbour's wall
  const PROBE = [0.035, 0.07, 0.11, 0.16, 0.22, 0.29, 0.37]
  const outlook = (x, z, nx, nz) => {
    for (const t of PROBE) {
      const c = plotAt(x + nx * t, z + nz * t)
      if (c & 3) return c & 2 ? 0 : 1
      if (c & 4 && t > 0.06) return 3
    }
    return 2
  }
  // the old row of ถนนนิพัทธ์อุทิศ 1: two floors, stucco, painted shutters
  const oldRow = roads.filter((_, i) => town.roadNames?.[i] === 'ถนนนิพัทธ์อุทิศ 1').flatMap((r) => r.parts),
    OLD = ['#dd8357', '#e19a86', '#84c3a0', '#e8cf8e', '#92c1d4', '#e8dfcb', '#d9795a'].map((c) => new T.Color(c)),
    [oldShop, oldUp, blind] = [rangeId('shop'), rangeId('old'), rangeId('side')]
  const low = new T.Color(),
    tone = new T.Color(),
    ink = new T.Color(),
    shades_ = [new T.Color(), new T.Color()]
  // the shops of the map by their houses
  const shops = new Map()
  for (const row of town.boards || []) {
    const list = shops.get(row[4])
    list ? list.push(row) : shops.set(row[4], [row])
  }
  let homeless = 0
  for (const { b, k, pts } of blds) {
    const st = styles[b[0]] || styles[1],
      n = pts.length,
      hash = (Math.imul(k + 1, 2654435761) >>> 0) / 4294967296,
      own = Math.floor(dice(k, 3, 5) * 256)
    let h = ((b[1] / 10) * HS) / MPU,
      cx = 0,
      cz = 0,
      g0 = Infinity,
      area = 0,
      x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [x, z] = pts[i]
      cx += x / n
      cz += z / n
      g0 = min(g0, hillAt(x, z))
      area += pts[j][0] * z - x * pts[j][1]
      x0 = min(x0, x)
      x1 = max(x1, x)
      z0 = min(z0, z)
      z1 = max(z1, z)
    }
    // the walls in stretches from one sharp corner to the next: whole bays fit into each, and run on round a bend
    const side = pts.map(([x, z], i) => {
      const [X, Z] = pts[(i + 1) % n],
        l = hypot(X - x, Z - z) || 1e-6
      return { x, z, X, Z, l, ux: (X - x) / l, uz: (Z - z) / l }
    })
    const sharp = side.map((s, i) => {
      const q = side[(i + n - 1) % n]
      return q.ux * s.ux + q.uz * s.uz < 0.9
    })
    const first = max(0, sharp.indexOf(true)),
      out = area > 0 ? 1 : -1,
      runs = []
    for (let i = 0; i < n; i++) {
      const s = side[(first + i) % n]
      if (!i || sharp[(first + i) % n]) runs.push({ l: 0, sides: [] })
      const r = runs.at(-1)
      s.at = r.l
      r.l += s.l
      r.sides.push(s)
    }
    let best = 3
    for (const r of runs) {
      r.look = 3
      const tries = clamp(Math.round(r.l / 0.4), 1, 5)
      for (let i = 0; i < tries; i++) {
        const m = (r.l * (i + 0.5)) / tries,
          s = r.sides.find((q) => q.at + q.l >= m) || r.sides.at(-1),
          d = m - s.at
        r.look = min(r.look, outlook(s.x + s.ux * d, s.z + s.uz * d, s.uz * out, -s.ux * out))
      }
      if (r.l > BAY * 0.55) best = min(best, r.look)
    }
    // a corner shop shows its front to the street; along the soi it has windows. A house has one front
    if (b[0] <= 1) {
      let seen = false
      for (const r of runs.slice().sort((p, q) => p.look - q.look || q.l - p.l)) {
        if (r.look < 2 && ((b[0] === 1 && r.look > best) || (b[0] === 0 && seen))) r.look = 2
        if (r.look < 2) seen = true
      }
    }
    // the shops of the map: on which wall each is, and which of its bays it has
    for (const row of shops.get(k) || []) {
      const [, , x, z, , , wide = 1] = row
      let on = null,
        least = 0.02,
        along = 0
      for (const r of runs) {
        if (r.l < BAY * 0.55) continue
        for (const s of r.sides) {
          const u = clamp((x - s.x) * s.ux + (z - s.z) * s.uz, 0, s.l),
            d = hypot(x - s.x - s.ux * u, z - s.z - s.uz * u)
          if (d < least) [on, least, along] = [r, d, s.at + u]
        }
      }
      if (!on) {
        homeless++
        continue
      }
      const bays = max(1, Math.round(on.l / BAY)),
        shop = shopOf(row)
      shop.a = clamp(Math.round((out > 0 ? 1 - along / on.l : along / on.l) * bays - wide / 2), 0, max(0, bays - wide))
      shop.b = min(bays, shop.a + wide)
      ;(on.shops ||= []).push(shop)
      on.look = min(on.look, 1)
      pts.shop = true
    }
    let wall = st.walls[Math.floor(hash * st.walls.length)],
      old = false
    if (b[0] === 1 && best === 0 && oldRow.length && b[1] < 80 && near(cx, cz, oldRow, 0.32) && dice(k, 9, 1) < 0.8) {
      old = true
      wall = OLD[Math.floor(dice(k, 9, 2) * OLD.length)]
      h = 8.4 / MPU
    }
    // On a slope the floor of a shop, or of a house with its front to the street, is as high as the street before it and not as
    // the lowest corner: what is below that is a plinth
    const lowest = g0,
      levels = [],
      before = (r, u) => {
        const s = r.sides.find((q) => q.at + q.l >= u) || r.sides.at(-1),
          d = u - s.at
        return hillAt(s.x + s.ux * d + s.uz * out * 0.03, s.z + s.uz * d - s.ux * out * 0.03)
      }
    for (const r of runs)
      for (const q of r.shops || []) {
        const m = (q.a + q.b) / 2 / max(1, Math.round(r.l / BAY))
        levels.push(before(r, r.l * (out > 0 ? 1 - m : m)))
      }
    if (!levels.length && b[0] <= 1 && best < 2) {
      const r = runs.filter((q) => q.look === best && q.l > BAY * 0.55).sort((p, q) => q.l - p.l)[0]
      if (r) levels.push(before(r, r.l / 2))
    }
    if (levels.length) {
      const up = min(max(...levels), min(...levels) + 0.5 / MPU)
      if (up > g0 + 0.3 / MPU) g0 = up
    }
    const base = g0 - 0.01,
      top = max(hillAt(cx, cz) + h, g0 > lowest ? g0 + 3.2 / MPU : 0),
      floors = max(1, Math.round(((top - g0) * MPU - 0.6) / FRONT.storey)),
      rise = (y) => ((y - g0) / (top - g0)) * floors
    // roof height, for the drive camera (it is pulled in front of a building rather than into it)
    pts.top = top
    pts.style = b[0]
    pts.wall = wall
    buildingTops.push([cx, cz, top])
    const wear = DRESS[b[0]] || DRESS[1],
      s0 = rise(base)
    low.copy(wall).multiplyScalar(0.93)
    // the eaves, if it has any: how far they reach out over the walls
    const hip = st.hip && n === 4 && (x1 - x0) * (z1 - z0) < 0.5 && b[1] < 140,
      drawnIn = !hip && st.hip && b[1] < 140 && tiles(side, out),
      eaves_ = hip ? min(0.017, (min(side[0].l + side[2].l, side[1].l + side[3].l) / 2) * 0.12) : drawnIn ? min(0.015, min(...drawnIn) * 0.25) : 0,
      // How high the fronts of its shops are, and where their boards begin and end, in storeys: over the ground floor; in a house
      // of one floor on the edge of its eaves, or along the edge of its flat roof
      onEaves = floors < 1.5 && eaves_ > 0,
      storey_ = (top - g0) / floors,
      foot = floors > 1.5 || onEaves ? 0.86 : 0.74,
      signs_ = onEaves ? [1 - (eaves_ * 0.68 + 0.005) / storey_, 1 + (0.024 - eaves_ * 0.68) / storey_] : [foot, foot + (floors > 1.5 ? 0.34 : 0.32)]
    for (const r of runs) {
      let [a, up] = wear[r.look],
        bays = max(1, Math.round(r.l / BAY)),
        u0 = 0
      // (what rises over the roofs of its neighbours, or over its own podium, has windows on that side too)
      if (r.look === 3 && floors > 6.5) up = wear[2][1]
      if (old && r.look < 2) [a, up] = [oldShop, oldUp]
      if (r.l < BAY * 0.55) {
        // too narrow for a front of any kind: a strip from the middle of a plain wall
        a = up = blind
        bays = r.l / BAY
        u0 = 0.5 - bays / 2
      }
      for (const s of r.sides) {
        // (counted from left to right for whoever stands in front, so that signs can be read)
        const ua = u0 + (out > 0 ? 1 - s.at / r.l : s.at / r.l) * bays,
          ub = u0 + (out > 0 ? 1 - (s.at + s.l) / r.l : (s.at + s.l) / r.l) * bays,
          p = put(s.x, base, s.z, low, ua, s0, a, up, own, floors),
          here = []
        put(s.X, base, s.Z, low, ub, s0, a, up, own, floors)
        put(s.X, top, s.Z, wall, ub, floors, a, up, own, floors)
        put(s.x, top, s.z, wall, ua, floors, a, up, own, floors)
        for (const shop of r.shops || []) {
          const from = max(shop.a, min(ua, ub)),
            to = min(shop.b, max(ua, ub))
          if (to - from > 0.06) here.push({ a: from, b: to, shop })
        }
        if (!here.length) {
          houseWalls.push(p, f)
          tri(p, p + 1, p + 2)
          tri(p, p + 2, p + 3)
        } else {
          // Cut open. Of the ground floor every bay of a shop is a piece by itself, with the board over it; what is between them is
          // wall as before; and over all that goes the rest of the wall in one piece
          houseWalls.push(p, NO)
          shopsOn.set(p, here)
          here.sort((q, w) => q.a - w.a)
          const spot = (u) => {
              const t = clamp((u - ua) / (ub - ua), 0, 1)
              return [mix(s.x, s.X, t), mix(s.z, s.Z, t)]
            },
            // from bay to bay, from storey to storey; what it shows from there to there; in which colour
            piece = (a0, a1, q0, q1, u0, u1, t0, t1, c0, c1, ...wear_) => {
              const [A, B] = [spot(a0), spot(a1)],
                [y, Y] = [q0, q1].map((q) => (q === s0 ? base : q === floors ? top : g0 + q * storey_)),
                e = put(A[0], y, A[1], c0, u0, t0, ...wear_)
              put(B[0], y, B[1], c0, u1, t0, ...wear_)
              put(B[0], Y, B[1], c1, u1, t1, ...wear_)
              put(A[0], Y, A[1], c1, u0, t1, ...wear_)
              tri(e, e + 1, e + 2)
              tri(e, e + 2, e + 3)
            },
            // the paint of the wall at some height (it is a little darker at the foot)
            at = (q, c, to = 0) => shades_[to].copy(c).multiplyScalar(mix(0.93, 1, (q - s0) / (floors - s0))),
            belt = min(floors, onEaves ? foot : signs_[1]),
            plain = (from, to) => to - from > 0.002 && piece(from, to, s0, belt, from, to, s0, belt, at(s0, wall), at(belt, wall, 1), a, up, own, floors)
          let done = min(ua, ub)
          for (const q of here) {
            plain(done, q.a)
            done = q.b
            // (all bays of a shop have the paint of its first two)
            tone.copy(wall)
            if (a < 2) {
              const hue = Math.floor(dice(q.shop.a >> 1, own, SHOP.paint) * PAINTS.length * 1.8)
              if (hue < PAINTS.length) tone.lerp(ink.set(PAINTS[hue]), 0.8)
            }
            for (let i = Math.floor(q.a + 0.001); i < q.b - 0.001; i++) {
              const from = max(i, q.a),
                to = min(i + 1, q.b),
                j = i - q.shop.a,
                // (every other one the other way round)
                [u0, u1] = j % 2 ? [2 * i + 1 - from, 2 * i + 1 - to] : [from, to]
              piece(from, to, s0, foot, u0, u1, s0, foot, at(s0, tone), at(foot, tone, 1), KNOWN, q.shop.fronts[j] ?? q.shop.fronts[0], q.shop.room, floors)
            }
            // the board, flat on the wall: for the map, and for whoever is far away
            tone.set(q.shop.paint[0])
            ink.set(q.shop.paint[1])
            const k_ = Math.floor(q.shop.die * 3),
              show = [(k_ + 0.03) / 3, (k_ + 0.97) / 3, tone, tone, BOARD, ink.r * 255, ink.g * 255, ink.b * 255]
            if (onEaves) {
              const [A, B] = [spot(q.a), spot(q.b)],
                o = eaves_ + 0.004,
                e = v
              for (const [P, u, t] of [[A, 0, 0], [B, 1, 0], [B, 1, 1], [A, 0, 1]])
                put(P[0] + s.uz * out * o, g0 + mix(signs_[0], signs_[1], t * q.shop.high) * storey_, P[1] - s.ux * out * o, tone, (u ? q.b : q.a) - q.shop.a, show[t], BOARD, show[5], show[6], show[7])
              tri(e, e + 1, e + 2)
              tri(e, e + 2, e + 3)
            } else {
              const over = mix(foot, belt, q.shop.high)
              piece(q.a, q.b, foot, over, q.a - q.shop.a, q.b - q.shop.a, ...show)
              if (over < belt - 0.001) piece(q.a, q.b, over, belt, q.a, q.b, over, belt, at(over, wall), at(belt, wall, 1), a, up, own, floors)
            }
          }
          plain(done, max(ua, ub))
          if (belt < floors - 0.001) piece(min(ua, ub), max(ua, ub), belt, floors, min(ua, ub), max(ua, ub), belt, floors, at(belt, wall), at(floors, wall, 1), a, up, own, floors)
        }
        if ((b[0] && r.look < 2 && r.l >= BAY * 0.55) || here.length)
          shopFronts.push({ x: s.x, z: s.z, ux: s.ux, uz: s.uz, nx: s.uz * out, nz: -s.ux * out, l: s.l, ua, ub, kind: b[0] ? min(a, 2) : 2, own, floors, y: g0, storey: storey_, wall, old, id: k, shops: here, foot, board: signs_, eaves: onEaves ? eaves_ : 0, house: !b[0] })
      }
    }
    if (g0 > lowest)
      for (const s of side) {
        if (min(hillAt(s.x, s.z), hillAt(s.X, s.Z)) > base) continue
        const e = put(s.x, lowest - 0.01, s.z, low, 0.3, 0, blind, blind, own, 1)
        put(s.X, lowest - 0.01, s.Z, low, 0.7, 0, blind, blind, own, 1)
        put(s.X, base, s.Z, low, 0.7, 0.9, blind, blind, own, 1)
        put(s.x, base, s.z, low, 0.3, 0.9, blind, blind, own, 1)
        tri(e, e + 1, e + 2)
        tri(e, e + 2, e + 3)
      }
    const roofC = st.roofs[Math.floor(((hash * 7919) % 1) * st.roofs.length)]
    if ((b[0] === 1 || b[0] === 2) && !hip && b[1] <= HIGH_RISE && (x1 - x0) * (z1 - z0) > 0.004 && hash > 0.3) {
      // a water tank, right on the roof
      const tx = cx + ((hash * 13) % 1 - 0.5) * (x1 - x0) * 0.4,
        tz = cz + ((hash * 29) % 1 - 0.5) * (z1 - z0) * 0.4
      frame(tx, tz, 0, top, 1)(0, 0.018, 0, 0.03, 0.036, 0.03, hash > 0.62 ? 0x2f6fa8 : 0xc9cdd1, disc)
    }
    if (st.gables) {
      // a market hall: gables side by side over all its depth, of sheet metal, their ridges along its longest wall
      const run = side.reduce((a, b) => (b.l > a.l ? b : a)),
        over = (x, z) => (x - run.x) * run.uz - (z - run.z) * run.ux, // across the ridges
        far = (x, z) => (x - run.x) * run.ux + (z - run.z) * run.uz, // along them
        w0 = min(...pts.map(([x, z]) => over(x, z))),
        deep = max(...pts.map(([x, z]) => over(x, z))) - w0,
        start = min(...pts.map(([x, z]) => far(x, z))) - 0.05,
        many = clamp(Math.round((deep * MPU) / st.gables), 1, 8),
        half = deep / many / 2,
        high = (w) => {
          const k = (w - w0) / half
          return half * 0.27 * (k < 0 ? k : k > 2 * many ? 2 * many - k : 1 - Math.abs((k % 2) - 1))
        }
      // the walls go up under the gables
      for (const s of side) {
        const [a, b_] = [over(s.x, s.z), over(s.X, s.Z)],
          cuts = [0, 1]
        for (let k = 0; k <= 2 * many; k++) {
          const t = (w0 + k * half - a) / (b_ - a || 1e-9)
          if (t > 0.001 && t < 0.999) cuts.push(t)
        }
        cuts.sort((p, q) => p - q)
        for (let i = 1; i < cuts.length; i++) {
          const [p, q] = [cuts[i - 1], cuts[i]],
            [hp, hq] = [p, q].map((t) => max(0, high(mix(a, b_, t))))
          if (max(hp, hq) < 0.002) continue
          const [up] = [(DRESS[b[0]] || DRESS[1])[2][1]],
            corner = (t, y) => put(mix(s.x, s.X, t), y, mix(s.z, s.Z, t), wall, (t * s.l) / BAY, floors + (y - top) / STOREY, up, up, own, floors + 1),
            e = corner(p, top)
          corner(q, top)
          corner(q, top + hq)
          corner(p, top + hp)
          tri(e, e + 1, e + 2)
          tri(e, e + 2, e + 3)
        }
      }
      // the slopes, a little wider than the walls, cut at every ridge and every gutter
      const f0 = f,
        wide = inwards(side, out, side.map(() => -0.015)),
        below = (list, at, sign) =>
          list.flatMap((p, i) => {
            const q = list[(i + 1) % list.length],
              [a, b_] = [(over(...p) - at) * sign, (over(...q) - at) * sign],
              t = a / (a - b_)
            return [...(a <= 0 ? [p] : []), ...(a < 0 !== b_ < 0 && a !== 0 && b_ !== 0 ? [[mix(p[0], q[0], t), mix(p[1], q[1], t)]] : [])]
          })
      for (let k = 0; k < 2 * many; k++) {
        let piece = wide
        if (k) piece = below(piece, w0 + k * half, -1)
        if (k < 2 * many - 1) piece = below(piece, w0 + (k + 1) * half, 1)
        if (piece.length < 3) continue
        const e = piece.map(([x, z]) => put(x, top + high(over(x, z)) + 0.003, z, roofC, (far(x, z) - start) / BAY, (over(x, z) - w0 + 0.05) / BAY, PLAIN, 2, own, 0))
        for (const [a, b_, c] of T.ShapeUtils.triangulateShape(piece.map(([x, z]) => new T.Vector2(x, z)), [])) tri(e[a], e[b_], e[c])
      }
      pts.tiles = [f0, f]
      continue
    }
    const f0 = f
    if (hip) {
      // hipped roof: a ridge along the long side, the typical Thai house and temple roof, with its eaves
      const len = (a, b) => hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]),
        [A, B, C, Dd] = len(0, 1) + len(2, 3) >= len(1, 2) + len(3, 0) ? [0, 1, 2, 3] : [1, 2, 3, 0],
        mBC = [(pts[B][0] + pts[C][0]) / 2, (pts[B][1] + pts[C][1]) / 2],
        mDA = [(pts[Dd][0] + pts[A][0]) / 2, (pts[Dd][1] + pts[A][1]) / 2],
        L = hypot(mBC[0] - mDA[0], mBC[1] - mDA[1]) || 1e-6,
        ux = (mBC[0] - mDA[0]) / L,
        uz = (mBC[1] - mDA[1]) / L,
        short = (len(B, C) + len(Dd, A)) / 2,
        hs = min(short / 2, L / 2),
        rh = short * 0.34,
        e = min(0.017, short * 0.12),
        rf = pts.map(([x, z], i) => {
          const p = side[(i + 3) % 4],
            q = side[i],
            nx = (p.uz + q.uz) * out,
            nz = -(p.ux + q.ux) * out,
            m = e / max(0.5, 1 + p.ux * q.ux + p.uz * q.uz)
          return put(x + nx * m, top - e * 0.68, z + nz * m, roofC, 0, 0, PLAIN, 1, own, 0)
        }),
        rC = put(mBC[0] - ux * hs, top + rh, mBC[1] - uz * hs, roofC, 0, 0, PLAIN, 1, own, 0),
        rA = put(mDA[0] + ux * hs, top + rh, mDA[1] + uz * hs, roofC, 0, 0, PLAIN, 1, own, 0)
      tri(rf[A], rf[B], rC)
      tri(rf[A], rC, rA)
      tri(rf[B], rf[C], rC)
      tri(rf[C], rf[Dd], rA)
      tri(rf[C], rA, rC)
      tri(rf[Dd], rf[A], rA)
    } else {
      // an outline with wings, or a large hall: the tiles rise from every edge to a flat middle
      const d = drawnIn,
        tower = b[1] > HIGH_RISE,
        flat = d ? inwards(side, out, d) : pts,
        y = (i) => (d ? top + d[i] * 0.68 : tower ? top - 0.026 : top),
        deck = d && max(...d) > 0.09 ? SLAB : roofC,
        // (the fields of its concrete run along its longest wall)
        run = side.reduce((a, b) => (b.l > a.l ? b : a)),
        cu = flat.map(([x, z]) => ((x - run.x) * run.ux + (z - run.z) * run.uz) / BAY),
        cw = flat.map(([x, z]) => ((x - run.x) * run.uz - (z - run.z) * run.ux) / BAY),
        u0 = Math.floor(min(...cu)),
        w0 = Math.floor(min(...cw)),
        rf = flat.map(([x, z], i) => put(x, y(i), z, deck, cu[i] - u0, cw[i] - w0, PLAIN, 0, own, 0))
      for (const [a, b2, c] of T.ShapeUtils.triangulateShape(flat.map(([x, z]) => new T.Vector2(x, z)), [])) tri(rf[a], rf[b2], rf[c])
      if (tower && !roofed(pts)) {
        // the house over the lifts and the stairs, somewhere near the middle, along the longest wall
        const inside = (x, z) => pts.reduce((on, [X0, Z0], i) => { const [X1, Z1] = pts[(i + 1) % n]; return Z0 > z !== Z1 > z && x < ((X1 - X0) * (z - Z0)) / (Z1 - Z0) + X0 ? !on : on }, false)
        let spot = null
        for (const k_ of [1, 0.75, 0.5])
          for (const [su, sw] of [[0, 0], [-0.25, 0], [0.25, 0], [0, 0.2], [0, -0.2]]) {
            if (spot) break
            const wide = max(...cu) - u0 - (min(...cu) - u0), deep = max(...cw) - w0 - (min(...cw) - w0),
              [u, w, hu, hw] = [((min(...cu) + max(...cu)) / 2 + su * wide) * BAY, ((min(...cw) + max(...cw)) / 2 + sw * deep) * BAY, min(0.15, wide * BAY * 0.22) * k_, min(0.09, deep * BAY * 0.26) * k_],
              c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [u + hu * p, w + hw * q]).map(([p, q]) => [run.x + run.ux * p + run.uz * q, run.z + run.uz * p - run.ux * q])
            if (hw > 0.03 && c4.every(([x, z]) => inside(x, z))) spot = c4
          }
        if (spot) {
          const [y0, y1] = [top - 0.03, top + 0.075], lid = []
          for (let i = 0; i < 4; i++) {
            const [[xa, za], [xb, zb]] = [spot[i], spot[(i + 1) % 4]], e = put(xa, y0, za, low, 0.3, 0, blind, blind, own, 1)
            put(xb, y0, zb, low, 0.7, 0, blind, blind, own, 1)
            put(xb, y1, zb, wall, 0.7, 1, blind, blind, own, 1)
            put(xa, y1, za, wall, 0.3, 1, blind, blind, own, 1)
            tri(e, e + 1, e + 2)
            tri(e, e + 2, e + 3)
          }
          for (const [x, z] of spot) lid.push(put(x, y1, z, deck, 0, 0, PLAIN, 0, own, 0))
          tri(lid[0], lid[1], lid[2])
          tri(lid[0], lid[2], lid[3])
        }
      }
      if (d) {
        const e = d.map((q) => -min(0.015, q * 0.25)),
          eaves = inwards(side, out, e).map(([x, z], i) => put(x, top + e[i] * 0.68, z, roofC, 0, 0, PLAIN, 1, own, 0)),
          upper = flat.map(([x, z], i) => put(x, y(i), z, roofC, 0, 0, PLAIN, 1, own, 0))
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          tri(eaves[i], eaves[j], upper[j])
          tri(eaves[i], upper[j], upper[i])
        }
        pts.tiles = [f0, f]
      }
    }
    // (which triangles are the roof, where it is not simply flat)
    if (hip) pts.tiles = [f0, f]
  }
  if (window.tinyTownStats) Object.assign(window.tinyTownStats, { shops: shopList.length, homeless })
  // (nothing keeps the room that was not needed)
  if (v * 3 < pos.length * 0.97) [pos, col, wl, wt] = [pos.slice(0, v * 3), col.slice(0, v * 3), wl.slice(0, v * 2), wt.slice(0, v * 4)]
  if (f < idx.length * 0.97) idx = idx.slice(0, f)
  houseMesh = { pos, idx }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos.subarray(0, v * 3), 3))
  geo.setAttribute('color', new T.BufferAttribute(col.subarray(0, v * 3), 3, true))
  geo.setAttribute('wl', new T.BufferAttribute(wl.subarray(0, v * 2), 2))
  geo.setAttribute('wt', new T.BufferAttribute(wt.subarray(0, v * 4), 4))
  geo.setIndex(new T.BufferAttribute(idx.subarray(0, f), 1))
  geo.computeBoundingSphere()
  const mesh = new T.Mesh(geo, wallMaterial())
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return { vertices: v, triangles: f / 3 }
}
