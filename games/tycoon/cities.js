// Orașele din România în care se pot deschide restaurante BIGOS (reședințele de județ + București).
// tier: 1 oraș mic, 2 mediu, 3 mare, 4 capitala. Prețul crește cu mărimea orașului și cu numărul de restaurante deținute.
const T = {
  1: { cost: 6000, mult: 1.0, label: 'Oraș mic' },
  2: { cost: 15000, mult: 1.25, label: 'Oraș mediu' },
  3: { cost: 40000, mult: 1.6, label: 'Oraș mare' },
  4: { cost: 110000, mult: 2.2, label: 'Capitala' }
};
// teme: culoarea cărămizii din sală, tonul lemnului, accentul
const THEMES = [
  { brick: '#a8553a', wood: '#c08a55', accent: '#da291c' },
  { brick: '#8e4a36', wood: '#a8774a', accent: '#c0392b' },
  { brick: '#b7654a', wood: '#d3a26c', accent: '#e67e22' },
  { brick: '#7d5a4f', wood: '#9c6b43', accent: '#da291c' },
  { brick: '#a35f45', wood: '#b88b5f', accent: '#d35400' },
  { brick: '#9b4f3f', wood: '#caa06e', accent: '#c0392b' }
];
// coordonate [longitudine, latitudine] pentru harta 3D
const LL = {
  craiova: [23.80, 44.32], bucuresti: [26.10, 44.43], cluj: [23.59, 46.77], timisoara: [21.23, 45.75], iasi: [27.60, 47.16], constanta: [28.63, 44.18],
  brasov: [25.60, 45.65], galati: [28.05, 45.44], ploiesti: [26.02, 44.94], oradea: [21.92, 47.06], braila: [27.96, 45.27], arad: [21.31, 46.18],
  pitesti: [24.87, 44.86], sibiu: [24.15, 45.79], bacau: [26.91, 46.57], targumures: [24.56, 46.54], baiamare: [23.58, 47.66], buzau: [26.82, 45.15],
  botosani: [26.67, 47.75], satumare: [22.88, 47.79], valcea: [24.37, 45.10], severin: [22.66, 44.63], suceava: [26.25, 47.65], piatraneamt: [26.38, 46.93],
  targujiu: [23.27, 45.04], targoviste: [25.46, 44.93], focsani: [27.18, 45.70], bistrita: [24.50, 47.13], tulcea: [28.80, 45.18], resita: [21.89, 45.30],
  slatina: [24.37, 44.43], calarasi: [27.33, 44.20], albaiulia: [23.58, 46.07], giurgiu: [25.97, 43.90], deva: [22.90, 45.88], zalau: [23.06, 47.19],
  sfantugheorghe: [25.79, 45.86], vaslui: [27.73, 46.64], alexandria: [25.33, 43.97], slobozia: [27.37, 44.56], miercureaciuc: [25.80, 46.36]
};
// clima și specificul orașului: decid fenomenele zilnice din BIGOS Tycoon
const TAGS = {
  munte: ['brasov', 'sibiu', 'miercureaciuc', 'sfantugheorghe', 'suceava', 'bistrita', 'piatraneamt', 'baiamare', 'valcea', 'targujiu', 'resita', 'deva'],
  mare: ['constanta', 'tulcea'],
  dunare: ['galati', 'braila', 'giurgiu', 'calarasi', 'severin', 'tulcea'],
  campie: ['craiova', 'alexandria', 'slobozia', 'calarasi', 'giurgiu', 'slatina', 'bucuresti', 'buzau', 'braila', 'ploiesti', 'pitesti', 'targoviste', 'arad', 'timisoara'],
  student: ['cluj', 'iasi', 'timisoara', 'bucuresti', 'craiova'],
  capitala: ['bucuresti']
};
const RAW = [
  ['craiova', 'Craiova', 'Dolj', 3], ['bucuresti', 'București', 'București', 4], ['cluj', 'Cluj-Napoca', 'Cluj', 3], ['timisoara', 'Timișoara', 'Timiș', 3],
  ['iasi', 'Iași', 'Iași', 3], ['constanta', 'Constanța', 'Constanța', 3], ['brasov', 'Brașov', 'Brașov', 3], ['galati', 'Galați', 'Galați', 2],
  ['ploiesti', 'Ploiești', 'Prahova', 2], ['oradea', 'Oradea', 'Bihor', 2], ['braila', 'Brăila', 'Brăila', 2], ['arad', 'Arad', 'Arad', 2],
  ['pitesti', 'Pitești', 'Argeș', 2], ['sibiu', 'Sibiu', 'Sibiu', 2], ['bacau', 'Bacău', 'Bacău', 2], ['targumures', 'Târgu Mureș', 'Mureș', 2],
  ['baiamare', 'Baia Mare', 'Maramureș', 2], ['buzau', 'Buzău', 'Buzău', 2], ['botosani', 'Botoșani', 'Botoșani', 1], ['satumare', 'Satu Mare', 'Satu Mare', 1],
  ['valcea', 'Râmnicu Vâlcea', 'Vâlcea', 1], ['severin', 'Drobeta-Turnu Severin', 'Mehedinți', 1], ['suceava', 'Suceava', 'Suceava', 1], ['piatraneamt', 'Piatra Neamț', 'Neamț', 1],
  ['targujiu', 'Târgu Jiu', 'Gorj', 1], ['targoviste', 'Târgoviște', 'Dâmbovița', 1], ['focsani', 'Focșani', 'Vrancea', 1], ['bistrita', 'Bistrița', 'Bistrița-Năsăud', 1],
  ['tulcea', 'Tulcea', 'Tulcea', 1], ['resita', 'Reșița', 'Caraș-Severin', 1], ['slatina', 'Slatina', 'Olt', 1], ['calarasi', 'Călărași', 'Călărași', 1],
  ['albaiulia', 'Alba Iulia', 'Alba', 1], ['giurgiu', 'Giurgiu', 'Giurgiu', 1], ['deva', 'Deva', 'Hunedoara', 1], ['zalau', 'Zalău', 'Sălaj', 1],
  ['sfantugheorghe', 'Sfântu Gheorghe', 'Covasna', 1], ['vaslui', 'Vaslui', 'Vaslui', 1], ['alexandria', 'Alexandria', 'Teleorman', 1], ['slobozia', 'Slobozia', 'Ialomița', 1],
  ['miercureaciuc', 'Miercurea Ciuc', 'Harghita', 1]
];
export const CITIES = RAW.map(([id, name, county, tier], i) => ({ id, name, county, tier, ...T[tier], theme: THEMES[i % THEMES.length], ll: LL[id], tags: Object.keys(TAGS).filter(k => TAGS[k].includes(id)) }));
export const city = id => CITIES.find(c => c.id === id) || CITIES[0];
export const countyTxt = c => c.id === 'bucuresti' ? 'Municipiul București' : 'Județul ' + c.county;
export const cityCost = (c, owned) => c.id === 'craiova' ? 0 : Math.round(c.cost * (1 + .3 * Math.max(0, owned - 1)) / 50) * 50;
