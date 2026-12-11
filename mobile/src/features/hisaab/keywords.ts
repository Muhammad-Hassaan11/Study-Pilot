// Built-in words for sorting items into the default categories (English and Roman Urdu).
// A word also matches longer words that start with it ("rickshaws", "printouts").
export const KEYWORDS: Record<string, string[]> = {
  canteen: ['chai', 'tea', 'coffee', 'samosa', 'pakora', 'pakoray', 'roll', 'paratha', 'biryani', 'burger', 'shawarma', 'fries', 'juice', 'cold drink', 'coke', 'pepsi', 'sprite', 'water', 'pani', 'lunch', 'breakfast', 'nashta', 'khana', 'canteen', 'cafe', 'dhaba', 'sandwich', 'chips', 'biscuit', 'lassi', 'ice cream', 'icecream', 'chaat', 'dahi', 'naan', 'roti', 'daal', 'anda', 'egg', 'fruit', 'snack', 'food', 'mess', 'doodh', 'milk', 'bun', 'cake', 'patties', 'chocolate', 'meal'],
  transport: ['rickshaw', 'rikshaw', 'auto', 'bus', 'van', 'wagon', 'metro', 'careem', 'uber', 'indrive', 'yango', 'bykea', 'taxi', 'cab', 'petrol', 'fuel', 'fare', 'kiraya', 'qingqi', 'chingchi', 'train', 'ride', 'parking', 'travel', 'safar'],
  books: ['photocop', 'copy', 'copies', 'print', 'notes', 'book', 'kitab', 'register', 'pen', 'pencil', 'stationery', 'stationary', 'file', 'folder', 'assignment', 'binding', 'lab manual', 'manual', 'marker', 'highlighter', 'calculator', 'paper', 'scan', 'project'],
  load: ['load', 'balance', 'package', 'bundle', 'recharge', 'easyload', 'internet', 'data', 'sim', 'mb', 'gb', 'jazz', 'zong', 'telenor', 'ufone', 'wifi'],
  outings: ['movie', 'cinema', 'outing', 'party', 'treat', 'birthday', 'gift', 'game', 'gaming', 'pizza', 'kfc', 'mcdonalds', 'dinner', 'trip', 'picnic', 'bowling', 'arcade', 'netflix', 'concert', 'mall', 'shopping'],
  fees: ['fee', 'fees', 'fine', 'dues', 'admission', 'registration', 'society', 'tuition', 'academy', 'semester', 'challan'],
};

// Other words a student may type to name a category directly ("books 300").
export const CATEGORY_ALIASES: Record<string, string[]> = {
  canteen: ['canteen'],
  transport: ['transport'],
  books: ['books', 'prints'],
  load: ['mobile load', 'mobile'],
  outings: ['outings', 'outing'],
  fees: ['fees'],
  other: ['other', 'misc'],
};

// Words that carry no meaning for the label ("chai ka 60", "60 for rickshaw").
export const FILLER = new Set(['ka', 'ki', 'ke', 'ko', 'for', 'on', 'pe', 'par', 'per', 'rs', 'rs.', 'rupay', 'rupees', 'rupee', 'of', 'the', 'a', 'an', 'my', 'mera', 'meri', 'liye', 'lia', 'liya', 'diye', 'diya']);

// Extra starter words used only by category suggestions (the parser keeps its own lists above).
export const SUGGEST_EXTRA: Record<string, string[]> = {
  canteen: ['nihari', 'haleem', 'pulao', 'karahi', 'tikka', 'bbq', 'kebab', 'chicken', 'tea', 'chae', 'dinner khana', 'nashta', 'halwa', 'puri', 'kulfi', 'faluda'],
  transport: ['careem', 'bykea', 'metro bus', 'orange line', 'rickshaw', 'bike', 'rapido', 'toll'],
  books: ['photocopy', 'xerox', 'printout', 'notebook', 'diary', 'stapler', 'glue'],
  load: ['top up', 'topup', 'phone card'],
  outings: ['hangout', 'outing', 'ice skating', 'cinepax', 'movie ticket'],
  fees: ['exam fee', 'library fine', 'hostel fee'],
};
