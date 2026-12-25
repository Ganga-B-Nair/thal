// Builds public/ferry.pdf, the short original story that ships with Thal. Run: node scripts/make-story.mjs
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { writeFileSync } from 'node:fs'

const PAGES = [
  `The last ferry at Kadavu left at ten past nine, whether or not there was anyone to carry. Vasu had kept that hour for thirty-one years. He was a taciturn man, and people who crossed with him learned to be content with the sound of the pole and the water.`,
  `On the night the bridge was finished, he found a girl asleep on the bench with a cloth bag for a pillow. She had a school ledger under one arm. When he coughed she woke at once, without embarrassment, and asked him what the river was called on the other side.`,
  `“The same,” said Vasu. “It has the same name on both sides.”\n\n“That seems wasteful,” said the girl. She wrote it down anyway.`,
  `He had meant to say that the service was over. The bridge had been opened that afternoon by a minister with a garrulous assistant, and there had been bananas and a brass band. From tomorrow, buses. But the clock said nine, and habit is an obstinate animal.`,
  `He untied the rope. The river was brackish at that season, pushed up from the sea, and it smelled of iron and wet leaves. The girl sat in the middle, as one should, and did not trail her fingers. Vasu noticed this and approved of it silently.`,
  `“Are you sad about the bridge?” she asked.\n\nHe considered the question for several strokes. “The bridge is a good bridge,” he said. It was the longest review he had given anything.`,
  `Halfway over, the new lamps came on all at once, a long austere row of them, white and evenly spaced. The water, which had been black, was suddenly full of broken light. The girl stood up, remembered herself, and sat down again.`,
  `“I am making a record,” she explained, opening the ledger on her knees. “Of things that are about to stop. The cinema. The man who sharpens knives. My grandmother says it is morbid, but she keeps giving me names.”`,
  `Vasu said nothing. It was not a refusal. There was a tacit rule on his boat that a question could be left on the bench beside you for as long as you needed, and nobody would sit on it.`,
  `“Thirty-one years,” he said at last. “Four breakdowns. One birth. A calf, twice. A man who proposed, and was refused, and had to be rowed all the way back with her sitting there.” The girl’s pencil hurried after him.`,
  `He found that he could not stop. Out came the flood year, the election year, the priest who was afraid of water, the lull after the big rains when the whole river lay flat as a plate and he had crossed standing up, for no reason, singing.`,
  `They reached the far bank and neither of them moved. A bus went over the bridge, lit from inside and quite empty. It took eleven seconds. Vasu counted. “Write that too,” he said.`,
  `“How shall I end it?” asked the girl. She had filled nine pages and her hand was cramped.\n\nHe looked at the rope, worn to the ineffable softness of old rope, and at the post it had been tied to eleven thousand times.`,
  `“Don’t,” said Vasu. “Put that the ferry leaves at ten past nine.”\n\nAnd he turned the boat around, because she still had to be taken home.`,
]
const doc = await PDFDocument.create()
doc.setTitle('The Last Ferry at Kadavu')
doc.setAuthor('A story made for Thal')
const body = await doc.embedFont(StandardFonts.TimesRoman)
const bold = await doc.embedFont(StandardFonts.TimesRomanBold)
const ink = rgb(0.08, 0.14, 0.11)
PAGES.forEach((text, i) => {
  const page = doc.addPage([298, 420])
  let y = i === 0 ? 270 : 350
  if (i === 0) {
    page.drawText('The Last Ferry', { x: 38, y: 350, size: 25, font: bold, color: ink })
    page.drawText('at Kadavu', { x: 38, y: 323, size: 25, font: bold, color: ink })
  }
  for (const para of text.split('\n\n')) {
    let line = ''
    const flush = () => { page.drawText(line, { x: 38, y, size: 13, font: body, color: ink }); y -= 19.5; line = '' }
    for (const w of para.split(' ')) {
      if (body.widthOfTextAtSize(`${line} ${w}`, 13) > 222) flush()
      line = line ? `${line} ${w}` : w
    }
    flush()
    y -= 19
  }
  page.drawText(String(i + 1), { x: 146, y: 34, size: 10, font: body, color: ink })
})
writeFileSync('public/ferry.pdf', await doc.save())
console.log(`${PAGES.length} pages`)
