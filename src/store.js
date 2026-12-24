const TAX_RATE = 0.085;
const PROMO_CODE = 'FOGON10';
const PROMO_DISCOUNT_RATE = 0.10;

export const MENU = Object.freeze([
  {
    id: 'pit-barbacoa-1lb',
    name: '14-Hour Pit Beef Barbacoa (1 lb)',
    category: 'By the Pound',
    spiceLevel: 'Mild',
    price: 22.50,
    calories: 1120,
    description: 'Maguey-wrapped beef cheek and brisket slow-smoked overnight, served with 12 warm heirloom corn tortillas, white onion, cilantro, and lime.'
  },
  {
    id: 'quesabarbacoa-plate',
    name: 'Crispy Quesabarbacoa & Consomé (3)',
    category: 'Tacos & Quesabarbacoa',
    spiceLevel: 'Medium',
    price: 15.50,
    calories: 780,
    description: 'Griddled Oaxaca cheese-crusted tortillas filled with tender shredded barbacoa, pickled red onion, and rich bone-broth dipping consomé.'
  },
  {
    id: 'street-barbacoa-tacos',
    name: 'El Fogón Street Barbacoa Tacos (3)',
    category: 'Tacos & Quesabarbacoa',
    spiceLevel: 'Mild',
    price: 12.75,
    calories: 560,
    description: 'Hand-pressed blue and yellow corn tortillas piled with juicy pit-smoked barbacoa, fresh cilantro, white onion, and charred tomatillo salsa.'
  },
  {
    id: 'family-fiesta-box',
    name: 'Family Pit Fiesta Box (2 lb)',
    category: 'Family Boxes',
    spiceLevel: 'Medium',
    price: 44.00,
    calories: 2450,
    description: 'Two pounds of pit-smoked beef barbacoa, 24 handmade corn tortillas, 1 quart spiced consomé, frijoles charros, and three molcajete salsas.'
  },
  {
    id: 'diabla-barbacoa-torta',
    name: 'Diabla Habanero Barbacoa Torta',
    category: 'Tortas & Bowls',
    spiceLevel: 'Fuego',
    price: 14.25,
    calories: 840,
    description: 'Toasted artisan telera roll layered with shredded barbacoa, black bean spread, avocado, chihuahua cheese, and blistered habanero salsa.'
  },
  {
    id: 'smoked-barbacoa-bowl',
    name: 'Smoked Brisket Barbacoa Bowl',
    category: 'Tortas & Bowls',
    spiceLevel: 'Mild',
    price: 13.95,
    calories: 720,
    description: 'Cilantro-lime rice, slow-simmered frijoles charros, pit barbacoa, charred sweet corn, queso fresco, and avocado crema.'
  },
  {
    id: 'elote-and-consome',
    name: 'Charred Elote & Bone Consomé',
    category: 'Sides & Consomé',
    spiceLevel: 'Mild',
    price: 6.75,
    calories: 360,
    description: 'Fire-roasted sweet corn brushed with ancho crema and cotija cheese alongside a steaming 12 oz cup of spiced barbacoa consomé.'
  },
  {
    id: 'frijoles-charros',
    name: 'Frijoles Charros & Chicharrón',
    category: 'Sides & Consomé',
    spiceLevel: 'Medium',
    price: 5.95,
    calories: 410,
    description: 'Slow-simmered pinto beans cooked with smoked bacon, jalapeño, chorizo, cilantro, and crispy pork cracklings.'
  },
  {
    id: 'horchata-grande',
    name: 'Cinnamon Horchata (24 oz)',
    category: 'Aguas Frescas',
    spiceLevel: 'Mild',
    price: 4.50,
    calories: 240,
    description: 'House-steeped long-grain rice milk infused with Mexican canela cinnamon, toasted almond, and Madagascar vanilla.'
  },
  {
    id: 'jamaica-agua',
    name: 'Hibiscus Agua de Jamaica (24 oz)',
    category: 'Aguas Frescas',
    spiceLevel: 'Mild',
    price: 4.25,
    calories: 140,
    description: 'Sun-brewed tart hibiscus blossoms lightly sweetened with organic cane sugar and fresh-squeezed lime.'
  }
]);

const FREE_SALSA_CUPS = new Set(['salsa-tomatillo', 'salsa-borracha', 'salsa-macha', 'salsa-habanero']);

// Custom boxes. Keep these in step with BUILDER_OPTIONS in public/index.html.
const BASES = { 'half-lb': 12.50, 'full-lb': 21.00, trio: 10.50 };
const CUTS = { mixta: 2.00, cachete: 3.00, costilla: 4.00, lamb: 4.50, mushroom: 1.50 };
const EXTRAS = { consome: 3.50, tortillas: 2.50, guac: 2.25, frijoles: 3.00 };
const anyOf = (prices) => Object.keys(prices).join('|');
// The page builds these ids as custom-base-cut-salsa-extra_extra; the extras can be empty.
const CUSTOM_BOX = new RegExp(
  `^custom-(${anyOf(BASES)})-(${anyOf(CUTS)})-(?:verde|borracha|habanero)-((?:${anyOf(EXTRAS)})(?:_(?:${anyOf(EXTRAS)}))*)?$`
);

/** Unit price of an item, or null when the shop does not sell it. */
export function priceOf(id) {
  if (FREE_SALSA_CUPS.has(id)) return 0;
  const custom = CUSTOM_BOX.exec(id);
  if (custom) {
    const [, base, cut, extras = ''] = custom;
    return extras.split('_').filter(Boolean).reduce((sum, e) => sum + EXTRAS[e], BASES[base] + CUTS[cut]);
  }
  return MENU.find((item) => item.id === id)?.price ?? null;
}

export function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function createStore() {
  const orders = new Map();
  let orderSequence = 1000;

  function getMenu({ category, spiceLevel } = {}) {
    return MENU.filter((item) => {
      const categoryMatch =
        !category ||
        category.trim() === '' ||
        category.trim().toLowerCase() === 'all' ||
        item.category.toLowerCase() === category.trim().toLowerCase();
      const spiceMatch =
        !spiceLevel ||
        spiceLevel.trim() === '' ||
        spiceLevel.trim().toLowerCase() === 'all' ||
        item.spiceLevel.toLowerCase() === spiceLevel.trim().toLowerCase();
      return categoryMatch && spiceMatch;
    });
  }

  function placeOrder(payload) {
    if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) {
      return { error: 'Order must contain at least one item.' };
    }

    let subtotal = 0;
    for (const item of payload.items) {
      // Prices come from here. A price sent by the browser could be anything.
      const unitPrice = priceOf(item?.id);
      const quantity = Number.isFinite(Number(item?.quantity))
        ? Math.max(1, Math.floor(Number(item.quantity)))
        : 1;
      if (unitPrice === null) {
        return { error: 'Each item must be on the menu.' };
      }
      subtotal += unitPrice * quantity;
    }

    const promoApplied =
      typeof payload.promoCode === 'string' &&
      payload.promoCode.trim().toUpperCase() === PROMO_CODE;
    const discount = promoApplied ? subtotal * PROMO_DISCOUNT_RATE : 0;
    const taxable = Math.max(0, subtotal - discount);
    const total = roundCurrency(taxable * (1 + TAX_RATE));

    orderSequence += 1;
    const orderId = `EF-${orderSequence}`;
    const customerName =
      typeof payload.customerName === 'string' && payload.customerName.trim().length > 0
        ? payload.customerName.trim().slice(0, 60)
        : 'Amigo';

    const order = {
      orderId,
      customerName,
      status: 'ON_THE_PIT',
      subtotal: roundCurrency(subtotal),
      discount: roundCurrency(discount),
      total,
      promoApplied,
      createdAt: new Date().toISOString()
    };

    orders.set(orderId, order);
    return { order };
  }

  function getOrder(orderId) {
    return orders.get(orderId) ?? null;
  }

  function getOrderCount() {
    return orders.size;
  }

  return {
    getMenu,
    placeOrder,
    getOrder,
    getOrderCount
  };
}
