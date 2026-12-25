// Meniul BIGOS – prețuri din panourile din restaurant (decembrie 2026).
// Ingredientele și gramajele sunt preluate din Bolt Food.
// v = variante [eticheta, pret, gramaj, ingrediente]; p = pret (produs fara variante)
// img = fisier din assets/menu/ ; icon = beer | coffee | drink | can | sauce | dessert ; tag = 'Nou' / 'Popular'
window.BIGOS_INFO = {
  name: 'Bigos Burger',
  address: 'Strada Ion Maiorescu 1, Craiova',
  phone: '+40 730 866 636',
  phoneRaw: '+40730866636',
  hours: '11:15 – 01:00',
  bolt: 'https://food.bolt.eu/ro-ro/1052-craiova/p/89130-bigos-burger/',
  glovo: 'https://glovoapp.com/ro/ro/craiova/bigos-crv/',
  updated: 'decembrie 2026'
};
// Locațiile BIGOS. hours: null = program necunoscut (nu se afișează Deschis/Închis); phone: null = numărul principal.
window.BIGOS_INFO.locations = [
  { id: 'maiorescu', name: 'BIGOS Ion Maiorescu', short: 'Ion Maiorescu', address: 'Strada Ion Maiorescu 1, Craiova', hours: '11:15 – 01:00', phone: null, phoneRaw: null },
  { id: 'ford', name: 'BIGOS Ford', short: 'Henry Ford', address: 'Strada Henry Ford 5A, Craiova', hours: null, phone: null, phoneRaw: null }
];

const BB = (n, w) => [w, ['Chiflă', 'Sos BBQ', 'Castraveți murați', 'Ceapă crispy', 'Palină carne vită ' + n + ' x 100g', 'Cheddar x' + n, 'Bacon', 'Sos burger', 'Roșie', 'Sos BIGOS']];
const BP = (n, w) => [w, ['Chiflă', 'Mayo', 'Salată', 'Strips pui ' + n + ' x 150g', 'Cheddar', 'Hashbrown x1', 'Sos sweet chilli', 'Roșie', 'Sos BIGOS']];
const OR = (n, w) => [w, ['Chiflă', 'Sos burger', 'Ceapă fresh', 'Palină vită ' + n + ' x 100g', 'Cheddar x' + n, 'Sos BIGOS']];
const ON = (n, w) => [w, ['Chiflă', 'Muștar', 'Ketchup', 'Castraveți murați', 'Ceapă fresh', 'Palină carne vită ' + n + ' x 100g', 'Cheddar x' + n, 'Bacon', 'Sos BIGOS']];
const AP = (n, w) => [w, ['Chiflă Martin’s', 'Maioneză', 'Salată', (n === 1 ? 3 : n === 2 ? 6 : 8) + 'x crispy pui', n + 'x cheddar felie', 'Sos BIGOS']];
const AV = (n, w) => [w, ['Chiflă Martin’s', 'Maioneză, ketchup', 'Salată', 'Ceapă fresh', n + 'x palină carne vită', n + 'x cheddar felie', 'Sos BIGOS']];
const TR = n => ['', ['Chiflă Martin’s', 'Sos trufe', 'Salată', n + 'x palină de carne', (n * 2) + 'x cașcaval felie']];
const JA = n => ['', ['Cremă de brânză 50g', n + 'x palină de carne 125g', 'Ardei iute ' + (30 + n * 10) + 'g', 'Ceapă fresh 30g', 'Ketchup 50g', 'Maioneză 30g', 'Chiflă 90g']];
const v3 = (p, f) => [['Simplu', p[0], ...f(1)], ['Dublu', p[1], ...f(2)], ['Triplu', p[2], ...f(3)]];

window.BIGOS_MENU = [
  { id: 'burgers', name: 'Burgers', items: [
    { n: 'Bigos Burger', img: 'bigos-vita', tag: 'Popular', v: v3([38, 46, 54], n => BB(n, ['325g', '450g', '555g'][n - 1])) },
    { n: 'Bigos Burger Pui', img: 'bigos-pui', v: v3([38, 46, 54], n => BP(n, ['335g', '440g', '545g'][n - 1])) },
    { n: 'Original Smash', img: 'original', tag: 'Popular', v: v3([35, 44, 52], n => OR(n, ['295g', '410g', '525g'][n - 1])) },
    { n: 'Onion Smash', img: 'onion', v: v3([37, 46, 53], n => ON(n, ['365g', '520g', '675g'][n - 1])) },
    { n: 'American Smash Pui', img: 'american-pui', v: v3([36, 45, 54], n => AP(n, ['295g', '395g', '495g'][n - 1])) },
    { n: 'American Smash', img: 'american-vita', v: v3([36, 45, 54], n => AV(n, ['295g', '395g', '495g'][n - 1])) },
    { n: 'Smash Truffle', img: 'truffle', tag: 'Nou', v: v3([38, 46, 54], TR) },
    { n: 'Bigos Combo', img: 'combo', p: 17 },
    { n: 'Jalapeno Smash', img: 'jalapenio', v: v3([35, 44, 52], JA) }
  ]},
  { id: 'cevabun', name: 'Ceva bun', items: [
    { n: 'Box', img: 'box-vita', v: [['Pui', 31, '300g', ['Pui 100g', 'Cartofi', 'Sos BIGOS', 'Ceapă crispy', 'Maioneză', 'Castravete']], ['Vită', 33, '300g', ['Vită 100g', 'Cartofi', 'Sos BIGOS', 'Ceapă crispy', 'BBQ', 'Castravete']]] },
    { n: 'Burrito', img: 'burito-vita', v: [['Pui', 31, '400g', ['Lipie', 'Pui (goujon) 100g', 'Cartofi', 'Bacon', 'Castraveți murați', 'Cremette', 'Roșii', 'Sos BIGOS', 'Sos mayo', 'Ceapă crispy']], ['Vită', 33, '400g', ['Lipie', 'Vită 100g', 'Cartofi', 'Bacon', 'Castraveți murați', 'Cremette', 'Roșii', 'Sos BIGOS', 'Sos BBQ', 'Ceapă crispy']]] },
    { n: 'Meniu Crispy', img: 'crispy', p: 39, d: '5 crispy pui + 2 sosuri + cartofi prăjiți' },
    { n: 'Meniu Aripioare', img: 'aripioare', p: 35, d: '5 aripioare + 2 sosuri + cartofi prăjiți' },
    { n: 'Meniu Mozza Sticks', img: 'mozza-sticks', p: 23, tag: 'Nou', d: '7 mozzarella sticks + un sos' }
  ]},
  { id: 'minibox', name: 'Mini Burger Box', items: [
    { n: 'Burger Box vită / pui', img: 'minibox', tag: 'Popular', v: [
      ['Mic', 51, '', ['4 mini burgeri', '150g sos BIGOS', 'Cartofi prăjiți']],
      ['Mediu', 70, '', ['6 mini burgeri', '200g sos BIGOS', 'Cartofi prăjiți']],
      ['Mare', 92, '', ['8 mini burgeri', '250g sos BIGOS', 'Cartofi prăjiți']]] }
  ]},
  { id: 'cartofi', name: 'Cartofi prăjiți', items: [
    { n: 'Cartofi crocanți', img: 'cartofi', p: 9, w: '165g', d: ['Cartofi', 'Mix condimente'] },
    { n: 'Cartofi Bigos', img: 'cartofi-bigos', p: 17, w: '230g', tag: 'Popular', d: ['Cartofi', 'Sos BIGOS', 'Bacon', 'Ceapă crispy'] }
  ]},
  { id: 'sosuri', name: 'Sosuri', items: [
    { n: 'Sos Truffle', img: 'sos-maioneza', p: 7 },
    { n: 'Injecția Bigos', img: 'injectia', p: 7 },
    { n: 'Dip in Bigos', img: 'sos-bigos', p: 15 },
    { n: 'Sos Bigos', img: 'sos-bigos', p: 5 },
    { n: 'Sos maioneză', img: 'sos-maioneza', p: 5 },
    { n: 'Sos BBQ', img: 'sos-bbq', p: 5 },
    { n: 'Sos usturoi', img: 'sos-usturoi', p: 5 },
    { n: 'Sos ketchup', img: 'ketchup', p: 5 },
    { n: 'Sos burger', img: 'sos-bigos', p: 5 },
    { n: 'Sos sweet chilli', img: 'sos-chilli', p: 5 }
  ]},
  { id: 'desert', name: 'Desert', items: [
    { n: 'Papanași cu afine', img: 'papanasi-afine', p: 29, d: ['Papanași 100g', 'Smântână', 'Dulceață de afine'] },
    { n: 'Papanași cu ciocolată', img: 'papanasi-ciocolata', p: 25, d: ['Papanași 100g', 'Smântână', 'Ciocolată'] },
    { n: 'Burger cu ciocolată', icon: 'dessert', c: '#6b3a1e', p: 12 },
    { n: 'Burger cu ciocolată și fructe', icon: 'dessert', c: '#b0305a', p: 15 }
  ]},
  { id: 'bere', name: 'Bere', items: [
    { n: 'Staropramen draft', img: 'bere-draft', p: 7, tag: 'Popular' },
    { n: 'Becks', img: 'becks', p: 10 },
    { n: 'Corona Original', img: 'corona', p: 15 },
    { n: 'Fresh', img: 'fresh-radler', p: 9 },
    { n: 'Leffe Blondă', img: 'leffe-blonda', p: 17 },
    { n: 'Leffe Brună', img: 'leffe-bruna', p: 17 },
    { n: 'Staropramen 0,33L', img: 'staropramen', p: 10 },
    { n: 'Stella Artois', img: 'stella', p: 12 },
    { n: 'Stella Artois 0,0%', img: 'stella', p: 12 },
    { n: 'Bere la metru', img: 'bere-draft', p: 50 }
  ]},
  { id: 'specialcoffee', name: 'Special Coffee', items: [
    { n: 'Iced Cappuccino', img: 'iced-cap', p: 16 },
    { n: 'Frappe', img: 'frappe', p: 17 },
    { n: 'Ciocolată caldă neagră', img: 'ciocolata', p: 15 },
    { n: 'Ciocolată caldă albă', img: 'ciocolata-alba', p: 16 },
    { n: 'Latte zmeură', img: 'latte', p: 25 },
    { n: 'Latte căpșuni', img: 'latte', p: 25 },
    { n: 'Chai Latte', img: 'chai', v: [['Mic', 15, '', null], ['Mare', 20, '', null]] }
  ]},
  { id: 'coffee', name: 'Coffee', items: [
    { n: 'Cappuccino', img: 'cappuccino', v: [['Normal', 15, '', null], ['Grande', 19, '', null]] },
    { n: 'Latte', img: 'latte', v: [['Normal', 16, '', null], ['Grande', 19, '', null]] },
    { n: 'Espresso', img: 'espresso', p: 11 },
    { n: 'Espresso Doppio', img: 'espresso', p: 13 },
    { n: 'Americano', img: 'americano', p: 11 },
    { n: 'Sirop Monin', img: 'monin', p: 2 }
  ]},
  { id: 'racoritoare', name: 'Băuturi răcoritoare', items: [
    { n: 'Smoothie fructe', img: 'smoothie', p: 25 },
    { n: 'Limonadă', img: 'limonada', p: 14 },
    { n: 'Limonadă cu fructe', img: 'limonada-fructe', p: 16 },
    { n: 'Fresh portocale', img: 'fresh-portocale', p: 16 },
    { n: 'Fresh grapefruit', img: 'fresh-rodie', p: 17 },
    { n: 'Fresh rodie', img: 'fresh-rodie', p: 18 },
    { n: 'Fresh mixt', img: 'fresh-portocale', p: 16 },
    { n: 'Red Bull', img: 'redbull', p: 12 },
    { n: 'Figa', icon: 'can', c: '#43a047', p: 16 },
    { n: 'Apă plată', img: 'apa', p: 8 },
    { n: 'Apă minerală', img: 'apa', p: 8 },
    { n: 'Suc doză', icon: 'can', c: '#e53935', p: 10 }
  ]}
];
