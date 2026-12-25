# Thal (താൾ)

*Thal* is Malayalam for "page". It is a reading companion that shows how thick your reading is, in millimetres, for PDFs and paper books. It never rewrites or simplifies a book. It makes the original easier to stay with.

Being built for the Sarvam Year-End Hackathon, in the Read More Books track. Web app and Android app, from one codebase.

## What it does

- **The stack.** A 3D book whose read half grows as you turn pages, with a marker at each quarter.
- **Guess first.** Tap a word, say what you think it means from the sentence, then see how close you were. Kept words come back as the word of the day, to be used at work, with a friend and in a story.
- **Paper books too.** Photograph the page you stopped on. Thal reads the page number and the words.
- **Listening, questions and recaps** in 11 languages, from the pages you have already reached.
- **Your year as a story.** Twelve places on a map, a character you design, and chapters written with the words you kept.
- **Work and fun on one stack,** in two colours, with the balance you asked for.
- **Scroll nudge (Android).** Open Instagram and your book slides over it: two pages instead?

## Where Sarvam is used

Every call is in [`server/sarvam.ts`](server/sarvam.ts). The routes are in [`server/app.ts`](server/app.ts).

| Product | Used for |
| --- | --- |
| Sarvam 105B | Meanings in context, answers, recaps, quarter questions, story chapters |
| Sarvam Prism | How close a guess is, whether a word was used correctly, how well a question was answered |
| Bulbul v4 | Reading pages aloud and telling the story chapters |
| Saaras v4 | Spoken guesses, answers and questions |
| Mayura | Word meanings in the reader's own language |
| Document AI | Photographed pages of paper books and scanned PDFs |

Books marked Private never go to Sarvam. They use a small model (Gemma 3 1B through WebLLM) that runs inside the browser: [`src/lib/device.ts`](src/lib/device.ts).

## Run it

1. Install Node 22 or newer, then run `npm install`.
2. Copy `.env.example` to `.env.local` and paste your [Sarvam API key](https://indus.sarvam.ai/key-management) into it.
3. Run `npm run dev` and open http://localhost:5173.

Run the tests with `npm test`.

### Credits

Answers are saved in `.data`, so the same question is never paid for twice. The server stops at ₹60 a day and ₹900 in total. Change both in `.env.local`. See what has been spent at http://localhost:5173/api/spending.

### Android

You need Android Studio with SDK 36. With `npm run dev` running and a phone connected with USB debugging on:

1. Run `adb reverse tcp:5173 tcp:5173`, so the phone can reach the server on your computer.
2. Set `VITE_API_BASE=http://localhost:5173` and run `npm run android:sync`.
3. Open the `android` folder in Android Studio and press Run.

For an app that works away from your computer, set `VITE_API_BASE` to your deployed address instead.

### Deploy

`vercel.json` is ready for Vercel. Set `SARVAM_API_KEY` there. On Vercel the saved answers and the spending total last only as long as each server instance, so they are not a firm limit there.

## Where things are kept

Books, words and the story stay on the device. For books that are not private, a passage, photo or voice clip goes to Sarvam when you ask for help with it. Sarvam's Document AI keeps uploaded pages for 8 days.

To change the questions Thal asks at the start, edit [`src/quiz.ts`](src/quiz.ts).
