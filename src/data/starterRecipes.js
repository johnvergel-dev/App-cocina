/**
 * A small set of everyday recipes offered on first use. They are added as
 * "por probar", like any recipe the user saves, and can be edited or deleted.
 * Calories are rough per-serving estimates.
 */
const ing = (name, quantity = '', unit = '') => ({ name, quantity, unit })

export const STARTER_SOURCE = 'Receta de ejemplo de Mi Cocina'

export const STARTER_RECIPES = [
  {
    title: 'Arroz con pollo',
    servings: 4, prepTime: 45, difficulty: 2, estimatedCalories: 480,
    tags: ['almuerzo', 'familiar'],
    ingredients: [
      ing('arroz', '2', 'taza/s'), ing('pollo', '500', 'g'), ing('cebolla', '1', 'unidades'),
      ing('ajo', '2', 'unidades'), ing('zanahoria', '1', 'unidades'), ing('tomate', '2', 'unidades'),
      ing('aceite', '2', 'cda'), ing('comino', '1', 'cdta'), ing('sal'),
    ],
    steps: [
      'Cortar el pollo en trozos y dorarlo en una olla con el aceite, unos 5 minutos.',
      'Agregar la cebolla, el ajo, la zanahoria y el tomate picados. Sofreír 5 minutos.',
      'Sumar el arroz, el comino y la sal. Revolver 1 minuto.',
      'Añadir 4 tazas de agua caliente, tapar y cocinar a fuego bajo 20 minutos.',
      'Dejar reposar tapado 5 minutos antes de servir.',
    ],
  },
  {
    title: 'Huevos pericos',
    servings: 2, prepTime: 10, difficulty: 1, estimatedCalories: 230,
    tags: ['desayuno', 'rápido'],
    ingredients: [
      ing('huevos', '4', 'unidades'), ing('tomate', '1', 'unidades'), ing('cebolla', '1/2', 'unidades'),
      ing('mantequilla', '1', 'cda'), ing('sal'),
    ],
    steps: [
      'Picar fino el tomate y la cebolla.',
      'Derretir la mantequilla en una sartén y sofreír la cebolla y el tomate 3 minutos.',
      'Agregar los huevos batidos con sal y revolver a fuego bajo 2 minutos, hasta que cuajen.',
    ],
  },
  {
    title: 'Pasta con salsa de tomate',
    servings: 4, prepTime: 25, difficulty: 1, estimatedCalories: 430,
    tags: ['almuerzo', 'vegetariano'],
    ingredients: [
      ing('pasta', '400', 'g'), ing('tomate', '6', 'unidades'), ing('cebolla', '1', 'unidades'),
      ing('ajo', '2', 'unidades'), ing('aceite', '2', 'cda'), ing('orégano', '1', 'cdta'), ing('sal'),
    ],
    steps: [
      'Sofreír la cebolla y el ajo picados en el aceite, 3 minutos.',
      'Agregar los tomates picados, el orégano y la sal. Cocinar a fuego bajo 15 minutos.',
      'Mientras tanto, hervir la pasta en agua con sal unos 10 minutos (o lo que indique el paquete).',
      'Escurrir la pasta y mezclarla con la salsa.',
    ],
    adjustmentNotes: 'Queda muy bien con queso rallado por encima.',
  },
  {
    title: 'Lentejas guisadas',
    servings: 4, prepTime: 40, difficulty: 1, estimatedCalories: 340,
    tags: ['almuerzo', 'vegetariano', 'rinde'],
    ingredients: [
      ing('lentejas', '2', 'taza/s'), ing('papa', '2', 'unidades'), ing('zanahoria', '1', 'unidades'),
      ing('cebolla', '1', 'unidades'), ing('tomate', '1', 'unidades'), ing('ajo', '2', 'unidades'),
      ing('aceite', '1', 'cda'), ing('comino', '1', 'cdta'), ing('sal'),
    ],
    steps: [
      'Lavar las lentejas.',
      'Sofreír la cebolla, el ajo y el tomate picados en el aceite, 5 minutos.',
      'Agregar las lentejas, la papa y la zanahoria en cubos, el comino y 5 tazas de agua.',
      'Cocinar tapado a fuego medio 30 minutos, hasta que estén blandas. Ajustar la sal al final.',
    ],
  },
  {
    title: 'Tortilla de papa',
    servings: 4, prepTime: 35, difficulty: 2, estimatedCalories: 310,
    tags: ['cena', 'vegetariano'],
    ingredients: [
      ing('papa', '4', 'unidades'), ing('huevos', '5', 'unidades'), ing('cebolla', '1', 'unidades'),
      ing('aceite', '4', 'cda'), ing('sal'),
    ],
    steps: [
      'Pelar las papas y cortarlas en láminas finas. Picar la cebolla.',
      'Cocinarlas en una sartén con el aceite a fuego medio 15 minutos, hasta que estén tiernas.',
      'Batir los huevos con sal y mezclarlos con las papas escurridas.',
      'Volver a la sartén y cocinar 5 minutos por lado, dándole vuelta con ayuda de un plato.',
    ],
  },
  {
    title: 'Avena con banano',
    servings: 1, prepTime: 10, difficulty: 1, estimatedCalories: 320,
    tags: ['desayuno', 'rápido'],
    ingredients: [ing('avena', '1/2', 'taza/s'), ing('leche', '1', 'taza/s'), ing('banano', '1', 'unidades')],
    steps: [
      'Calentar la leche con la avena a fuego medio.',
      'Revolver 5 minutos, hasta que espese.',
      'Servir con el banano en rodajas.',
    ],
  },
  {
    title: 'Ensalada de atún',
    servings: 2, prepTime: 10, difficulty: 1, estimatedCalories: 290,
    tags: ['cena', 'rápido', 'sin cocción'],
    ingredients: [
      ing('atún en lata', '2', 'unidades'), ing('tomate', '2', 'unidades'), ing('cebolla', '1/2', 'unidades'),
      ing('aguacate', '1', 'unidades'), ing('limón', '1', 'unidades'), ing('aceite', '1', 'cda'), ing('sal'),
    ],
    steps: [
      'Escurrir el atún.',
      'Picar el tomate, la cebolla y el aguacate.',
      'Mezclar todo con el jugo del limón, el aceite y sal al gusto.',
    ],
  },
  {
    title: 'Panqueques',
    servings: 3, prepTime: 25, difficulty: 1, estimatedCalories: 260,
    tags: ['desayuno', 'postre'],
    ingredients: [
      ing('harina', '1', 'taza/s'), ing('leche', '1', 'taza/s'), ing('huevos', '2', 'unidades'),
      ing('azúcar', '1', 'cda'), ing('mantequilla', '1', 'cda'), ing('sal', '1', 'pizca'),
    ],
    steps: [
      'Batir la harina, la leche, los huevos, el azúcar y la sal hasta que no queden grumos.',
      'Dejar reposar la mezcla 10 minutos.',
      'Calentar una sartén con un poco de mantequilla y verter un cucharón de mezcla.',
      'Cocinar 2 minutos por lado. Repetir con el resto.',
    ],
  },
]
