# BoardLens

Explore a circuit board: point at any part to see what it is, what it does and why it's there.

**[Open BoardLens](https://siddharthhq.github.io/boardlens/)** – nothing to install.

## Your own boards

Choose “Add your own board”, line up the corners, and either mark the parts by hand or let Google's Gemini find them. For that you need your own [free Gemini key](https://aistudio.google.com/apikey).

- The key goes from your browser straight to Google. It is forgotten when you close the tab, unless you tick “Remember it on this device”.
- Your boards are kept in your browser only. Clearing its data removes them.
- “Save board” downloads a board, with its photo, as one file. Anyone can open that file from “Add your own board”.
- On the free plan Google may keep the photos you send. Google's rules: you must be 18 or over, and in the EEA, UK or Switzerland the key needs billing turned on.

## Working on the code

    npm install
    npm test
    npm run build    # makes dist/index.html, the whole site in one file
    npm start        # optional local version: http://localhost:5273

Every push to `main` is tested and published by GitHub Actions.

The local version keeps boards in `data/` (deleted ones move to `data/removed/`) and reads its key from `.env.local`:

    GEMINI_API_KEY=your-key
    # GEMINI_MODEL=...   (optional: use only this model)

## Credits

The Arduino Uno is drawn from a [photo by MakeMagazinDE](https://commons.wikimedia.org/wiki/File:Arduino_uno_r3.jpg) and [Arduino's schematic](https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf), both CC BY-SA 4.0. The other boards are my own drawings, made from the documents and reference photos linked on each board's page.

## Adding a library board

Add a text file in `src/boards/` (settings on line 1, then one part per line, in millimetres), a picture, and a line in `src/library.js`.
