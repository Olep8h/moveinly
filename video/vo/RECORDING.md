# Recording the voice on a phone

One recording of the whole script becomes a film with subtitles by one command. The text is `a1.cs.md` (A1)
or `a3.cs.md` (A3): only the lines with a bullet are read, and of `{tři dé|3D}` the first form is said.

## The room

- A quiet room: windows closed, fridge, fan and computer off or far away, phone in flight mode.
- No echo. A bedroom with a bed, a carpet and curtains is good, an empty room, a kitchen or a bathroom is
  not. An open wardrobe full of clothes behind the phone helps. Noise can be taken away afterwards, echo
  cannot.

## The phone

- 20-30 cm from the mouth, a little to the side of it, so "p" and "b" do not blow into the microphone. On a
  stand or a pile of books, not in the hand.
- iPhone, Voice Memos: Settings > Apps > Voice Memos > Audio Quality > Lossless. Leave "Enhance Recording"
  and "Skip Silence" off.
- Android: the recorder's highest quality (WAV, or M4A at the highest rate), noise reduction and effects off.
- No Bluetooth headset: it records like a phone call.
- Say the loudest phrase once as a test. The level should move well but never touch the top.

## Reading

1. Start, stay silent for **1 second**.
2. Read the lines in the script's order, **one line as one phrase**, and stay silent for about a second after
   each. A line of two sentences is still one phrase: only a short breath between them.
3. A mistake, a cough, a car outside: stay silent for a second and say **the whole line again**, from its
   first word. Do not repeat only the wrong part. The last whole take of every line counts.
4. A line can also be said again at the very end, after all the others: its place does not matter.
5. After the last word stay silent for **1 second**, stop.

Speak to one person, not to a hall, a little slower than usual, and smile on the last line. The scenes wait for
the voice, so there is no hurry. Two or three whole readings as separate recordings are better than one:
choose the best.

## To the computer

AirDrop to the Mac, or the recording's file through iCloud Drive or a cable. Not as a voice message and not
through a messenger: they squeeze the sound.

## The film

In the repository's root (the first time: `video/vo/README.md`, "Set up once"):

```sh
pnpm video:vo ~/Downloads/"moje nahrávka.m4a" a1
```

`a3` for the other film. It takes three to four minutes and leaves `video/out/A1-vo-cs.mp4`.

- It prints where it found each line and what it heard. Lines with `!` are worth a listen: a word heard
  otherwise, a cut where there was no pause.
- When a line is missing or wrong, it says which, shows everything that was heard and makes no film. In
  Voice Memos the recording can be continued (Resume): say the line again, whole, and run the command again.
- When the line is right to your ear and only the computer misheard it, add its name:
  `--accept=04-fit-check`.

Then watch the film to the end, with headphones.
