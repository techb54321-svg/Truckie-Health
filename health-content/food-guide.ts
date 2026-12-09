/**
 * Roadhouse and fast-food guide.
 *
 * EVERYTHING HERE IS PLACEHOLDER DATA AND NEEDS CHECKING.
 * Menus change. Nothing here was checked against a current menu or nutrition panel.
 * Brand names are used only to tell drivers which place a tip is about. The app is not
 * connected to, or endorsed by, any of these businesses.
 *
 *   green = best pick, amber = OK sometimes, red = now and then
 * No calories are shown anywhere, on purpose.
 */
import type { ContentMeta } from './schema.ts'
import { S } from './sources.ts'

const meta: ContentMeta = {
  id: 'food-guide',
  title: 'Roadhouse and fast-food guide',
  usedFor: 'The searchable food guide with a traffic-light rating for each pick.',
  review: 'needs-clinical-review',
  reviewNote: [
    'Placeholder data, marked "needs checking" in the app. No pick was checked against a current menu or nutrition panel.',
    'The green, amber and red ratings follow the general idea on healthdirect and the Heart Foundation pages (water first; fried food, pastries and sugary drinks only sometimes), but each rating is our own guess. Have a dietitian check every pick before launch.',
    'DECIDE: the guide names real businesses and gives their food a green, amber or red light. The app is not connected to, or endorsed by, any of them. This is a legal question, not a clinical one: is naming them acceptable, or should the guide use general names only (such as "any servo")?',
  ].join('\n'),
  sources: [S.placeholder, S.healthdirectBalancedDiet, S.hfDrinks, S.healthdirectCaffeine, S.dietaryGuidelines],
}

export const foodGuide = {
  meta,
  lights: {
    green: { label: 'Best pick', meaning: 'A good choice most days.' },
    amber: { label: 'OK sometimes', meaning: 'Fine now and then. Watch the extras.' },
    red: { label: 'Now and then', meaning: 'Keep it for a treat.' },
  },
  needsCheckingLabel: 'Needs checking',
  needsCheckingNote: 'Sample data for the demo. Menus change. Not yet checked by a dietitian.',
  venueTypes: [
    { id: 'roadhouse', name: 'Roadhouses' },
    { id: 'servo', name: 'Servo shops' },
    { id: 'fastfood', name: 'Fast food' },
    { id: 'bakery', name: 'Bakeries' },
    { id: 'supermarket', name: 'Supermarkets' },
  ],
  /**
   * For the Stops map: which part of this guide to offer when a driver opens a place.
   * The map knows the brand on the sign for many fuel stops and service centres.
   */
  atStops: {
    /**
     * The brand on the sign (lower case, with dashes for spaces) and the place below that covers it.
     * "coles-express" shops sit at Shell fuel stops, so they share the Shell page.
     */
    brands: [
      { sign: 'bp', venue: 'bp-truckstop' },
      { sign: 'ampol', venue: 'ampol' },
      { sign: 'shell', venue: 'shell' },
      { sign: 'coles-express', venue: 'shell' },
      { sign: '7-eleven', venue: 'seven-eleven' },
    ],
    /** Any other brand, or no brand: the kind of place to show for a service centre and for a fuel stop. */
    otherwise: { services: 'roadhouse', fuel: 'servo' },
  },
  venues: [
    {
      id: 'roadhouse-kitchen',
      name: 'Any roadhouse kitchen',
      type: 'roadhouse',
      items: [
        { id: 'grill-salad', name: 'Grilled chicken or steak with salad or veg', light: 'green', tip: 'Ask for veg or salad instead of chips.', needsChecking: true },
        { id: 'roast-veg', name: 'Roast of the day with veg', light: 'green', tip: 'Go easy on the gravy.', needsChecking: true },
        { id: 'eggs-toast', name: 'Eggs on toast', light: 'green', tip: 'Poached or scrambled. Add tomato or mushrooms.', needsChecking: true },
        { id: 'salad-sandwich', name: 'Salad sandwich or wrap', light: 'green', tip: 'Grainy bread if they have it.', needsChecking: true },
        { id: 'steak-sandwich', name: 'Steak sandwich', light: 'amber', tip: 'Have it with salad. Skip or share the chips.', needsChecking: true },
        { id: 'toastie', name: 'Ham, cheese and tomato toastie', light: 'amber', tip: 'Add a piece of fruit.', needsChecking: true },
        { id: 'works-burger', name: 'Burger with the lot and chips', light: 'red', tip: 'Big on fat and salt. Keep it for now and then.', needsChecking: true },
        { id: 'deep-fried', name: 'Deep-fried from the bain-marie', light: 'red', tip: 'Dim sims, battered fish, chips. Keep for a treat.', needsChecking: true },
        { id: 'pie', name: 'Meat pie or sausage roll', light: 'red', tip: 'If it is all there is, have one and add fruit.', needsChecking: true },
      ],
    },
    {
      id: 'bp-truckstop',
      name: 'BP truck stops',
      type: 'roadhouse',
      items: [
        { id: 'grill-veg', name: 'Grilled meal with veg or salad', light: 'green', tip: 'Ask what can be grilled instead of fried.', needsChecking: true },
        { id: 'sandwich', name: 'Fresh sandwich or wrap from the fridge', light: 'green', tip: 'Look for salad fillings.', needsChecking: true },
        { id: 'brekky-roll', name: 'Bacon and egg roll', light: 'amber', tip: 'Skip the hash brown.', needsChecking: true },
        { id: 'hot-box', name: 'Hot box: chips, nuggets, pastries', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'ampol',
      name: 'Ampol',
      type: 'servo',
      items: [
        { id: 'sandwich', name: 'Fresh sandwich or wrap', light: 'green', tip: 'Check the label for salad and lean meat.', needsChecking: true },
        { id: 'fruit-nuts', name: 'Fruit, plain nuts or yoghurt', light: 'green', tip: 'Good snacks to keep in the cab.', needsChecking: true },
        { id: 'pie-warmer', name: 'Pie warmer', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'shell',
      name: 'Shell',
      type: 'servo',
      items: [
        { id: 'sandwich', name: 'Fresh sandwich or wrap', light: 'green', tip: 'Salad fillings are the best bet.', needsChecking: true },
        { id: 'fruit-water', name: 'Fruit and a bottle of water', light: 'green', tip: 'Simple and it works.', needsChecking: true },
        { id: 'sausage-roll', name: 'Sausage roll or pastry', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'seven-eleven',
      name: '7-Eleven',
      type: 'servo',
      items: [
        { id: 'sandwich', name: 'Fresh sandwich, wrap or sushi', light: 'green', tip: 'Check the use-by date.', needsChecking: true },
        { id: 'yoghurt-fruit', name: 'Yoghurt or fruit cup', light: 'green', tip: 'Pick plain or low-sugar yoghurt.', needsChecking: true },
        { id: 'slushie', name: 'Large frozen drink', light: 'red', tip: 'Mostly sugar. Go small, or go water.', needsChecking: true },
      ],
    },
    {
      id: 'any-servo-drinks',
      name: 'Drinks fridge (any servo)',
      type: 'servo',
      items: [
        { id: 'water', name: 'Water or sparkling water', light: 'green', tip: 'The best drink for the road.', needsChecking: true },
        { id: 'small-flat-white', name: 'Small coffee', light: 'green', tip: 'Go easy on the sugar.', needsChecking: true },
        { id: 'diet-soft', name: 'Diet or no-sugar soft drink', light: 'amber', tip: 'Better than the full-sugar one.', needsChecking: true },
        { id: 'iced-coffee', name: 'Large iced coffee or flavoured milk', light: 'amber', tip: 'Lots of sugar. Pick the small one.', needsChecking: true },
        { id: 'energy-drink', name: 'Energy drink', light: 'red', tip: 'High in caffeine and often sugar. It does not replace sleep.', needsChecking: true },
        { id: 'soft-drink', name: 'Full-sugar soft drink', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'mcdonalds',
      name: "McDonald's",
      type: 'fastfood',
      items: [
        { id: 'grilled-chicken', name: 'Grilled chicken wrap or salad', light: 'green', tip: 'Dressing on the side.', needsChecking: true },
        { id: 'plain-burger', name: 'Small plain burger with a side salad', light: 'amber', tip: 'Water instead of soft drink.', needsChecking: true },
        { id: 'large-meal', name: 'Large meal with fries and soft drink', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'hungry-jacks',
      name: "Hungry Jack's",
      type: 'fastfood',
      items: [
        { id: 'grilled-chicken', name: 'Grilled chicken burger or salad', light: 'green', tip: 'Skip the mayo.', needsChecking: true },
        { id: 'small-burger', name: 'Small burger, no meal deal', light: 'amber', tip: 'Add water, not a soft drink.', needsChecking: true },
        { id: 'double-meal', name: 'Double burger meal, upsized', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'kfc',
      name: 'KFC',
      type: 'fastfood',
      items: [
        { id: 'small-with-sides', name: 'One or two pieces with coleslaw or corn', light: 'amber', tip: 'Pick veg sides over chips.', needsChecking: true },
        { id: 'wrap', name: 'Chicken wrap or twister', light: 'amber', tip: 'One is plenty. Add water.', needsChecking: true },
        { id: 'bucket', name: 'Boxed meal with chips, gravy and soft drink', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'subway',
      name: 'Subway',
      type: 'fastfood',
      items: [
        { id: 'six-inch-salad', name: 'Six-inch on grainy bread with lean meat and all the salad', light: 'green', tip: 'Go light on sauces.', needsChecking: true },
        { id: 'salad-bowl', name: 'Salad bowl with chicken', light: 'green', tip: 'A good pick on a long day.', needsChecking: true },
        { id: 'footlong-meatball', name: 'Footlong with meatballs, cheese and creamy sauce', light: 'red', tip: 'Go six-inch and add salad.', needsChecking: true },
      ],
    },
    {
      id: 'red-rooster',
      name: 'Red Rooster',
      type: 'fastfood',
      items: [
        { id: 'roast-chicken-veg', name: 'Roast chicken with veg or salad', light: 'green', tip: 'Take the skin off.', needsChecking: true },
        { id: 'chicken-roll', name: 'Chicken roll', light: 'amber', tip: 'Skip the chips.', needsChecking: true },
        { id: 'fried-box', name: 'Fried chicken box with chips', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'oporto',
      name: 'Oporto',
      type: 'fastfood',
      items: [
        { id: 'grilled-bowl', name: 'Grilled chicken bowl or salad', light: 'green', tip: 'Sauce on the side.', needsChecking: true },
        { id: 'grilled-burger', name: 'Grilled chicken burger', light: 'amber', tip: 'Have it without the chips.', needsChecking: true },
        { id: 'meal-chips', name: 'Burger meal with chips and soft drink', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'guzman-y-gomez',
      name: 'Guzman y Gomez',
      type: 'fastfood',
      items: [
        { id: 'bowl', name: 'Burrito bowl with chicken, beans and salad', light: 'green', tip: 'Go easy on cheese and sour cream.', needsChecking: true },
        { id: 'burrito', name: 'Regular burrito', light: 'amber', tip: 'A big feed. Mini size is plenty for most.', needsChecking: true },
        { id: 'nachos-fries', name: 'Nachos or loaded fries', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'dominos',
      name: "Domino's",
      type: 'fastfood',
      items: [
        { id: 'thin-veg', name: 'Thin-crust pizza with veg toppings', light: 'amber', tip: 'A few slices, not the whole box. Add a salad.', needsChecking: true },
        { id: 'meat-lovers', name: 'Deep-pan meat pizza with sides', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'bakery',
      name: 'Any bakery',
      type: 'bakery',
      items: [
        { id: 'salad-roll', name: 'Salad roll on grainy bread', light: 'green', tip: 'Add chicken, egg or tuna.', needsChecking: true },
        { id: 'plain-pie', name: 'Plain pie', light: 'amber', tip: 'One, not two. Skip the iced bun.', needsChecking: true },
        { id: 'pastries', name: 'Sausage roll, pasty or sweet pastry', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
    {
      id: 'supermarket',
      name: 'Any supermarket',
      type: 'supermarket',
      items: [
        { id: 'fruit-veg', name: 'Fruit, cherry tomatoes, carrots, bagged salad', light: 'green', tip: 'Wash and eat. Keeps well in an esky.', needsChecking: true },
        { id: 'hot-chook', name: 'Hot roast chicken with a bagged salad', light: 'green', tip: 'Take the skin off. Two meals for the price of one.', needsChecking: true },
        { id: 'tuna-wraps', name: 'Tinned tuna, wraps and yoghurt', light: 'green', tip: 'Easy cab food for the week.', needsChecking: true },
        { id: 'deli-fried', name: 'Deli fried chicken or chips', light: 'red', tip: 'Keep it for now and then.', needsChecking: true },
      ],
    },
  ],
} as const
