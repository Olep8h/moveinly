# Voice-over: `A1-vo-cs` and `A3-vo-cs`

The films A1 and A3 with a Czech voice and subtitles word by word. They play the same scenes as `A1-cs`
and `A3-cs`, which do not change; a scene is as long as its line needs.

**Blocked: there is no voice yet.** The owner chose Chatterbox Multilingual, but it does not speak Czech
(checked 2026-12-13 in its `src/chatterbox/mtl_tts.py`: 23 languages, Polish and Russian among them, no
`cs`, the third version included). The owner picks another one. Everything around the voice works and was
tried with a stand-in, macOS's own Czech voice: those files say `SCRATCH` and are never published.

## When there is a voice

1. One WAV per line of the script (any sample rate, mono or stereo) into the film's folder, named by the
   line: `vo/out/a1/raw/01-a1-hook.wav`, `vo/out/a1/raw/02-plan-draw.wav`... `pnpm vo:prepare` lists the
   names it misses. A line in `vo/out/a1/raw/voice.txt` says whose voice it is (optional).
2. In `video/`: `pnpm vo:prepare`, then `pnpm vo:render`. The films are `out/A1-vo-cs.mp4` and
   `out/A3-vo-cs.mp4`, a still of every page of subtitles is in `out/stills/`.

An engine with a program gets a script like `scripts/vo/scratch.ts`: it reads the lines (`scriptOf`),
gives the engine `spokenText(line)` and leaves the WAV at `soundPaths(film, 'final').raw(line.id)`. That is
all it has to know. Its own environment stays outside the repository.

## The text

`a1.cs.md` and `a3.cs.md`. Under each scene's heading (`## plan-draw`, the scene's id in
`src/script/scenes.ts`) every bullet is one recording; the rest is notes. Where the spoken form is not the
written one, `{tři dé|3D}` gives both: the first is said, the second stands in the subtitles. After a change
make the WAVs of the changed lines again and run `pnpm vo:prepare`.

## Commands (in `video/`)

- `pnpm vo:scratch` makes the stand-in recordings (`say`, only on a Mac with the Czech voice Zuzana;
  `--rate=185` words a minute).
- `pnpm vo:prepare` cuts the silence at the ends of each recording, brings the film to -16 LUFS with a true
  peak under -1 dB (one measurement for all its lines), finds every word's time and writes
  `vo/out/<film>/ready/` and `vo/out/<film>/voice.json`. It prints how many of the script's words were
  recognised and which were not: with a real voice, those are the lines to listen to. About a minute and a
  half a film.
- `pnpm vo:render` renders the films and measures their loudness; `--stills-only`, `--no-stills`.
- `pnpm determinism A1-vo-cs --scratch` renders every frame twice and compares.

`--scratch` makes `vo:prepare` and `vo:render` use the stand-in (`vo/out/a1-SCRATCH/`,
`out/A1-vo-cs-SCRATCH.mp4`); `--only=A1-vo` takes one film. In the Studio (`pnpm studio`) the composition's
`voice` prop is `final` or `SCRATCH`. Without sound the two compositions say what is missing; every other
composition, the tests and the checks do not need it.

## Set up once: speech recognition

Python 3.12 in an environment outside the repository (macOS, `uv` from Homebrew):

```sh
uv venv --python 3.12 ~/.moveinly-vo/venv
VIRTUAL_ENV=~/.moveinly-vo/venv uv pip install -r vo/requirements.txt
```

The first `pnpm vo:prepare` downloads the model (2.9 GB) into `~/.moveinly-vo/models`; after that nothing
leaves the computer. `MOVEINLY_VO_PYTHON` and `MOVEINLY_VO_MODELS` name other places.

## How it works

- `src/voice/script.ts` reads the text; `align.ts` gives its words the times of the recognised ones (a word
  that was not recognised gets a time between its neighbours, so the subtitles always show the script's
  spelling); `levels.ts` reads ffmpeg's measurements; `schedule.ts` sets the scenes' lengths;
  `subtitles.ts` cuts the lines into pages. All pure, with tests.
- `src/voice/metadata.ts` reads `voice.json` when the composition is asked for, and its length comes from
  there. `src/VoVideo.tsx` plays the scenes with a sound per line and the subtitles.
- `vo/out/` is the bundler's public folder and is git-ignored, the recordings included.

## Licences

| What                                         | Licence                                                                                                                                | In a published video |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| faster-whisper, Whisper large-v3 (the model) | MIT (the model's page on Hugging Face says so)                                                                                         | only gives times     |
| macOS system voices (`say`)                  | macOS's licence allows content for personal, non-commercial use                                                                        | no                   |
| The final voice                              | open: check the engine's licence **and** the licence of the voice's weights and training data; many Czech voices forbid commercial use | before it is chosen  |

## Decisions

- 2026-12-13, the voice is blocked: Chatterbox has no Czech. Saying Czech through its Polish or Russian was
  not tried (it would be a foreign accent), no other engine was installed and no service connected: the
  owner decides.
- 2026-12-13, the stand-in is macOS `say` because it is there already and speaks Czech; only to judge
  rhythm and subtitles.
- 2026-12-13, dependency: faster-whisper 1.2.1 with the model large-v3 (Python, outside the repository). It
  gives word times offline, on the processor, and is what the owner asked for. `av` is pinned under 17:
  faster-whisper cannot open a file with a newer one. No package was added to `package.json`; ffmpeg is the
  one Remotion brings.
- 2026-12-13, whisper is not told the script, so the share of recognised words also checks the voice. It
  lets a word begin with the pause before it; the pause is cut off by ffmpeg's `silencedetect`.
- 2026-12-13, the scenes stretch to the voice, never the voice to the scenes: a scene lasts as long as in
  the film without a voice, or its lines with 5 frames before, 6 between and 9 after them (24 on the end
  card). The animation keeps its speed and the scene holds what it shows; only in the "does it fit" scene
  the steps move apart, and the 3D camera turns more slowly.
- 2026-12-13, the subtitles take the place of the scenes' captions, and of the claim on the end card: they
  say the same, and two texts at once compete. The hook's big lines stay (they stop the scroll
  with the sound off), as does the address; there the subtitles stand under them. The word being said is
  blue on light blue, what is still to come is grey.
- 2026-12-13, loudness: -16 LUFS for the film as a whole, the true peak aimed at -2 dB because AAC adds a
  little; the finished MP4 is measured again and must stay under -1 dB.
- 2026-12-13, voices to choose from (read on their own pages that day, none tried): ElevenLabs (Czech in
  Multilingual v2 and v4; a commercial licence from the Starter plan, 6 USD a month; needs the owner's
  account); MOSS-TTS (Apache 2.0, Czech among its 20 languages, speaks without a reference voice; 1.7B or 8B,
  nothing said about Macs); Piper's `cs_CZ-jirka` (the voice's card says CC0; a small
  model); `pocket-tts-czech` (CC BY 4.0; needs a recording of a voice, trained on speeches in parliament).
