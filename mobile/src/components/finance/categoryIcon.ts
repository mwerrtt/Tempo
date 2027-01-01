import type { Category } from '../../data/finance';
import type { IconName } from '../Icon';

/** Hazır kategorilerin simgeleri (`system_key`); kullanıcının kendi kategorisi etiket simgesi alır. */
const BY_KEY: Record<string, IconName> = {
  rent: 'home',
  dues: 'building',
  electricity: 'bolt',
  water: 'drop',
  natural_gas: 'flame',
  internet: 'wifi',
  phone: 'phone',
  subscriptions: 'repeat',
  education: 'book',
  groceries: 'basket',
  health: 'health',
  transport: 'bus',
  fuel: 'fuel',
  vehicle_maintenance: 'wrench',
  pets: 'paw',
  dining: 'dining',
  coffee: 'coffee',
  fitness: 'fitness',
  entertainment: 'ticket',
  shopping: 'bag',
  clothing: 'shirt',
  technology: 'laptop',
  travel: 'suitcase',
  gifts: 'gift',
  other_expense: 'more',
  salary: 'cash',
  freelance: 'laptop',
  side_income: 'cash',
  gift_income: 'gift',
  other_income: 'more',
};

export const categoryIcon = (category: Pick<Category, 'systemKey'> | undefined): IconName => (category?.systemKey ? BY_KEY[category.systemKey] : undefined) ?? 'tag';
