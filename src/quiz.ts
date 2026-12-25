// The opening quiz. Edit the words and choices here; the screens follow this file.
export const OFTEN = [
  { value: 'daily', label: 'Most days' },
  { value: 'weekly', label: 'A few times a week' },
  { value: 'monthly', label: 'Now and then' },
  { value: 'lapsed', label: 'I used to' },
]
export const MINUTES = [
  { value: 10, label: '10 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: 'An hour' },
]
export const DAYS = [
  { value: 3, label: '3 days' },
  { value: 5, label: '5 days' },
  { value: 7, label: 'Every day' },
]
export const STOPS = [
  { value: 'phone', label: 'My phone pulls me away' },
  { value: 'time', label: 'I can’t find the time' },
  { value: 'words', label: 'Hard words slow me down' },
  { value: 'thread', label: 'I lose the thread' },
]

/** Each genre names the twelve places on the year's map. */
export const GENRES = [
  { value: 'myth', label: 'Myth and forest', hint: 'Old gods, older trees',
    places: ['The Snake Grove', 'Lamp Hill', 'The Sleeping River', 'Banyan Court', 'Elephant Gate', 'The Drummers’ Pass', 'Salt Temple', 'The Whispering Ghat', 'Ember Village', 'Moon Tank', 'The Last Shrine', 'Dawn Peak'] },
  { value: 'sea', label: 'Sea voyage', hint: 'Spice ports and storms',
    places: ['Kochi Harbour', 'Pepper Island', 'The Calm', 'Lantern Reef', 'Monsoon Strait', 'The Pearl Banks', 'Wreckers’ Bay', 'The Green Flash', 'Port of Clocks', 'Whale Road', 'The Edge Buoy', 'Home Tide'] },
  { value: 'mystery', label: 'Mystery', hint: 'A town with one secret',
    places: ['The Night Train', 'Room Twelve', 'The Closed Library', 'Umbrella Street', 'The Clockmaker', 'A Second Key', 'The Empty Bungalow', 'Tea with a Liar', 'The Ink Stain', 'Platform Zero', 'The Missing Page', 'The Answer'] },
  { value: 'space', label: 'Far space', hint: 'Slow ships, strange suns',
    places: ['Launch Tower', 'The Quiet Orbit', 'Dust Market', 'Glass Moon', 'The Long Dark', 'Signal Nine', 'Garden Ship', 'Twin Suns', 'The Archive', 'Rust Belt', 'The Door', 'New Shore'] },
  { value: 'court', label: 'Palace intrigue', hint: 'Letters, poison, poetry',
    places: ['The Outer Gate', 'Hall of Petitions', 'The Mirror Room', 'Spymaster’s Garden', 'The Banquet', 'A Sealed Letter', 'The Old Stables', 'Queen’s Library', 'The Duel', 'Exile Road', 'The Return', 'The Empty Throne'] },
]
export const genreOf = (v: string) => GENRES.find((g) => g.value === v) ?? GENRES[0]!
