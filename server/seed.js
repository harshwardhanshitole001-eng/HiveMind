// Seed dilemmas. Day N uses 5 consecutive items (wraps around), so the pool yields 8 unique days.
// Add more lines here to extend the unique-day runway; community submissions land in submissions:queue.
export const DILEMMAS = [
  ['Sleeping with one foot out of the blanket', 'Psycho behavior', 'Elite temperature control'],
  ['Best way to eat a KitKat', 'Break the fingers', 'Bite straight in'],
  ['Pineapple on pizza', 'Crime against Italy', 'Perfectly fine'],
  ['Toilet paper roll', 'Over the top', 'Under'],
  ['Cereal order', 'Milk first', 'Cereal first'],
  ['Replying to a text', 'Instantly', 'When I feel like it'],
  ['Showers', 'Morning', 'Night'],
  ['Hot dog is a sandwich', 'Yes', 'No'],
  ['Leaving a party', 'Irish goodbye', 'Full goodbye tour'],
  ['Movie theater snack', 'Popcorn', 'Candy'],
  ['Dark mode', 'Always', 'Light mode forever'],
  ['Group chat voice notes', 'Totally fine', 'Unforgivable'],
  ['Cold pizza for breakfast', 'Peak cuisine', 'Reheat it, animal'],
  ['Window seat or aisle', 'Window', 'Aisle'],
  ['Tabs or spaces', 'Tabs', 'Spaces'],
  ['Reading the book first', 'Book then movie', 'Movie then book'],
  ['Alarm snooze button', 'Hit it repeatedly', 'Up on the first ring'],
  ['Putting ketchup on eggs', 'Sure', 'Never'],
  ['Spoilers', 'Ruin everything', 'Barely matter'],
  ['Socks with sandals', 'Fashion crime', 'Comfort king'],
  ['Phone on a call', 'Speaker on in public', 'Headphones always'],
  ['Pets on the bed', 'Of course', 'Absolutely not'],
  ['Subtitles on', 'Always', 'Only when needed'],
  ['Mint chocolate chip', 'Toothpaste, no thanks', 'Best flavor'],
  ['Going to the gym', 'Morning', 'Evening'],
  ['Leaving the last slice', 'Take it', 'Politely abstain forever'],
  ['Standing at the escalator', 'Stand right', 'Walk and pass'],
  ['Texting', 'Short bursts', 'One long paragraph'],
  ['Coffee', 'Black', 'Loaded with sugar and milk'],
  ['Shoes in the house', 'Shoes off', 'Shoes on'],
  ['Reclining your airplane seat', 'Fair game', 'Rude'],
  ['Water temperature', 'Ice cold', 'Room temp'],
  ['Making the bed', 'Every day', 'Pointless'],
  ['Emoji reactions to messages', 'Great shortcut', 'Just reply with words'],
  ['Reply all', 'Necessary', 'Villain behavior'],
  ['Soup is a drink', 'If you sip it, yes', 'No, it is food'],
  ['Biggest life hack', 'Wake up early', 'Sleep in'],
  ['Vacation style', 'Packed itinerary', 'Do nothing'],
  ['Pizza crust', 'Eat it', 'Leave it'],
  ['Gum in class or work', 'Totally fine', 'Disgusting'],
];

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function dayIndex(date) { return Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000); }

export function roundsFor(date) {
  const base = dayIndex(date) * 5;
  return [0, 1, 2, 3, 4].map((r) => {
    const [q, a, b] = DILEMMAS[(base + r) % DILEMMAS.length];
    return { n: r + 1, q, a, b };
  });
}

// Baseline votes ~15-20 per option on average, skewed deterministically so splits are interesting.
export function baseline(date, n) {
  const h = hash(`${date}:${n}`);
  const total = 30 + (h % 11);                 // 30-40 total
  const share = 0.28 + ((h >>> 5) % 45) / 100; // 28%-72% for option A
  const a = Math.round(total * share);
  return { a, b: total - a };
}
