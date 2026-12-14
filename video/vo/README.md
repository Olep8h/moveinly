# Voice-over: `A1-vo-cs` and `A3-vo-cs`

The films A1 and A3 with a Czech voice and subtitles word by word. They play the same scenes as `A1-cs`
and `A3-cs`, which do not change; a scene is as long as its line needs.

**No voice until there is a live recording** (owner, 2026-12-14, after listening to the Piper samples: they sound
synthetic too). The films are published silent. The owner's criterion (2026-12-14): the voice-over must sound like a professional
narrator, so that a synthesis is not noticeable; when that cannot be had for free, better no voice at all.
The way to a voice is a person's recording (below); the rest of this page is kept for it. What was made with macOS's own voice says
`SCRATCH` and is never published.

## From a phone recording

`RECORDING.md` says how to record. Then, in the repository's root (once before: `pnpm install` in `video/` and
"Set up once: speech recognition" below):

```sh
pnpm video:vo <recording> <a1|a3>      # video/out/A1-vo-cs.mp4
```

The recording is an m4a (Apple Lossless too) or a wav with the whole script, in any folder. The command takes the
noise away, finds the last whole take of every line (a mistake, a false start or a line said again later do
not matter), writes one WAV per line into `vo/out/<film>/raw/` (what was there is replaced) and runs
`vo:prepare` and `vo:render`. A line it cannot find whole stops it: the message names the line, shows what was
heard, and no film is made. `--accept=<line>[,<line>]` takes a line that was listened to although it was
heard otherwise; `--scratch` marks the film as not for publishing.

## From an engine, or from separate files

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

- `pnpm vo <recording> <a1|a3>` is `pnpm video:vo` from here.
- `pnpm vo:samples` makes the samples of synthetic voices: three lines of A1 by Piper, measured, with a
  `README.txt`, in `vo/out/samples/`.
- `pnpm vo:made-up` joins the stand-in recordings into a made-up phone recording with a room's noise, a line
  said wrongly and a false start (`vo/out/a1-recording-SCRATCH.m4a`), to try
  `pnpm vo vo/out/a1-recording-SCRATCH.m4a a1 --scratch`.
- `pnpm vo:scratch` makes the stand-in recordings (`say`, only on a Mac with the Czech voice Zuzana;
  `--rate=185` words a minute).
- `pnpm vo:prepare` cuts the silence at the ends of each recording, brings the film to -14 LUFS with a true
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

## Set up once: Piper, for the samples

Not needed for a recording. Its own environment, 280 MB with the voices:

```sh
uv venv --python 3.12 ~/.moveinly-vo/piper
VIRTUAL_ENV=~/.moveinly-vo/piper uv pip install piper-tts==1.9.1
mkdir -p ~/.moveinly-vo/piper-voices && cd ~/.moveinly-vo/piper-voices
from=https://huggingface.co/rhasspy/piper-voices/resolve/8906ee338f2b6ae9049217f711d93875525f4eb6/cs/cs_CZ
for voice in jirka kasandra; do for end in onnx onnx.json; do
  curl -fLO "$from/$voice/medium/cs_CZ-$voice-medium.$end"
done; done
```

`MOVEINLY_PIPER_PYTHON` and `MOVEINLY_PIPER_VOICES` name other places.

## How it works

- `scripts/vo/recording.ts` is the way of a phone recording. `clean.py` reads it and takes the noise away
  (`highpass`, `afftdn`); the recording is cut at its pauses and every piece is recognised on its own,
  because in one go Whisper skips repeated phrases. `src/voice/takes.ts` finds the takes: an alignment of each
  line with any stretch of the heard words (`pairing.ts`: misheard words, numbers in digits or in words through
  `numbers.ts`), where a word missing, another word or a word too many means "not whole". `cut.ts` says where to
  cut, shortens a pause inside a line to 0.5 s and drops a cough in it. Pure, with tests.

- `src/voice/script.ts` reads the text; `align.ts` gives its words the times of the recognised ones (a word
  that was not recognised gets a time between its neighbours, so the subtitles always show the script's
  spelling); `levels.ts` reads ffmpeg's measurements; `schedule.ts` sets the scenes' lengths;
  `subtitles.ts` cuts the lines into pages. All pure, with tests.
- `src/voice/metadata.ts` reads `voice.json` when the composition is asked for, and its length comes from
  there. `src/VoVideo.tsx` plays the scenes with a sound per line and the subtitles.
- `vo/out/` is the bundler's public folder and is git-ignored, the recordings included.

## Licences

| What                                                          | Licence                                                                                                                                     | In a published video                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A person's recording                                          | the speaker's consent; their own voice for the owner                                                                                        | yes, with the speaker's written "yes" when it is not the owner |
| faster-whisper, Whisper large-v3 (the model)                  | MIT (the model's page on Hugging Face says so)                                                                                              | only gives times                                               |
| Piper, the engine (`piper-tts` 1.9.1, `OHF-Voice/piper1-gpl`) | GPL-3.0-or-later; it covers the program, which is not given to anybody here                                                                 | the licence asks nothing of the sound                          |
| Piper's voice `cs_CZ-jirka-medium`                            | its recordings are CC0, its base voice (`hifi_tts_92`) is CC BY 4.0; on Piper's own list of voices whose whole chain permits commercial use | yes, with a credit to the Hi-Fi TTS dataset (openslr.org/109)  |
| Piper's voice `cs_CZ-kasandra-medium`                         | its card says CC BY 4.0, but not what it was trained from; Piper leaves it off that list, and its author sells "license terms" for it       | not before asking the author                                   |
| Chatterbox                                                    | MIT, but no Czech (below)                                                                                                                   | -                                                              |
| macOS system voices (`say`)                                   | macOS's licence allows content for personal, non-commercial use                                                                             | no                                                             |

Piper's project says itself that it is no lawyer and grants nothing over the voices (`docs/LICENSING.md`,
`docs/COMMERCIAL_USE.md` there, read 2026-12-14).

## Decisions

- 2026-12-13, the voice is blocked: Chatterbox has no Czech. Checked again at the sources on 2026-12-14,
  version 3 included, and still so:
  - the code on the default branch (`github.com/resemble-ai/chatterbox`, `src/chatterbox/mtl_tts.py`, last
    commit 2026-11-04): 23 languages, no `cs`; another language is refused with "Unsupported language_id". The
    table is the same for version 3 (`t3_mtl23ls_v3.safetensors`);
  - its README: the same 23 languages (the table's "23+" names no other); single-language packs for Chinese,
    Hindi, two kinds of Spanish and two of Portuguese, none for Czech; and since 2026-11-04 "as of August
    2026, Chatterbox is retired research and is no longer maintained";
  - the model's page on Hugging Face (`ResembleAI/chatterbox`): "supporting 23 languages", no `cs` in its list;
    none of the company's 21 models is Czech. The only release on GitHub is v0.1.2 (2025), the last on PyPI
    0.1.7 (2026-03-26), before version 3;
  - the tokenizer does have a tag `[cs]` (and `[sk]`, `[hu]`, `[ro]`...), which the code does not let through: a
    place kept for a language, not a sign that the model learned it. It was not tried;
  - a Czech version by somebody else (`Thomcles/Chatterbox-TTS-Czech`) opens only after signing in and is not
    the company's.

  Saying Czech through its Polish or Russian was not tried (it would be a foreign accent).

- 2026-12-14, the criterion (owner, after listening to the films with macOS's voice): like a professional
  narrator, or no voice. The silent A1 and A3 stay the main films. "Múvinly" is right.
- 2026-12-14, samples for the owner's ear only from Piper (`cs_CZ-jirka`, and `cs_CZ-kasandra` to compare): no
  film is made with it before he chooses. Measured, not heard: Jirka's melody stays within about 5 semitones
  whatever the settings (Kasandra's within 10), and more variation (`noise_scale` 0.8 and over) makes
  recognition mishear more words.
- 2026-12-14, a live voice from one phone recording. Noise is taken away by `afftdn`, which needs no model file;
  `arnndn` needs one. The ffmpeg that comes with Remotion has neither, nor Apple Lossless, but PyAV, there
  already for faster-whisper, has them all: nothing new was installed.
- 2026-12-14, a line not found whole stops the film; so does a word misheard and then said again by itself.
  A wrong film that looks right is worse than another minute of recording.
- 2026-12-14, loudness: -14 LUFS for every film (it was -16), the true peak of the finished MP4 under -1 dB.
  One gain for the whole film when its peaks allow it; when they do not, `loudnorm` follows the voice, and is
  aimed a second time if it lands more than 0.2 LU off.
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
- 2026-12-13, the true peak is aimed at -2 dB because AAC adds a little; the finished MP4 is measured again and
  must stay under -1 dB.
- 2026-12-13, voices to choose from (read on their own pages that day, none tried): ElevenLabs (Czech in
  Multilingual v2 and v4; a commercial licence from the Starter plan, 6 USD a month; needs the owner's
  account); MOSS-TTS (Apache 2.0, Czech among its 20 languages, speaks without a reference voice; 1.7B or 8B,
  nothing said about Macs); Piper's `cs_CZ-jirka` (the voice's card says CC0; a small
  model); `pocket-tts-czech` (CC BY 4.0; needs a recording of a voice, trained on speeches in parliament).
