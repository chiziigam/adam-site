# Brief for Devin: Cue site, screen 4 (and what comes after)

Repo: https://github.com/commonsfounder/adam-site (PUBLIC). Branch: `cue-site`. Local worktree on the Mac: `~/Documents/adam-site-cue`.
Site: static HTML/CSS/JS, no build step. Preview: `cd ~/Documents/adam-site-cue && python3 -m http.server 8431`, open `http://localhost:8431/cue.html`.
Files that matter: `cue.html` (markup + inline scripts), `cue.css`, `cue/` (speaker + exploded art), `works/` (30 real logos, 96px webp), `assets/fonts/`.

## Read this first: how the owner works
- The owner is frustrated by guesses. Think about what the screen is trying to say before you draw anything. Do not ask many questions; make a decision, explain it in one line.
- Work SCREEN BY SCREEN. Never build the next screen unprompted.
- Hold yourself to a great-designer standard. Look at real renders at desktop (1440x900), a narrow pane (~560 wide) and phone (375x812). Judge from full-size screenshots, not thumbnails. Say what you did NOT check.
- No orange, rose or gold on words or UI. The page is neutral ink on warm grey (`--bg:#e6dfda`, `--ink:#1d1c1a`). Key words in headlines stay plain ink.
- Copy: the owner's wordplay ("right on cue"), no internal or spitball wording, no unsupported product claims (see `PLAN.md`, `PRODUCT.md`).

## The product
Cue, by Intuitive Devices: personal, proactive partners ("Cues"). Runs on smart devices (a speaker, and a plug that acts as ears in other rooms). Page order, one screen at a time:
1. Hero: Cues (placeholder characters), scroll-filled headline. DONE.
2. Cue runs on smart devices, drag-to-rotate speaker (placeholder 3D). DONE, but the speaker should become a REAL-photo spin (a separate Aside/Weave task, see `design/spin/BRIEF.md`).
3. Exploded view, one part at a time. Built, not approved (layout, progress, ending, art all open).
4. THIS TASK: Cue works with your apps, assistants and smart devices.
5. Later: presence sensor and safety (radar not camera, mute button; no medical or fall-detection claims). Do not start.

## Screen 4: the sentence
"Cue plays well with your apps, assistants and the smart devices you like." (scroll-filled like screens 1 and 2; keep that mechanic: `[data-scroll]` words with `.w` and `.show`.)

## What the owner has rejected (do not bring these back)
- Naming or tooltips on logos ("if the icons mean anything to them they already know").
- Coloured words or coloured rings.
- Dotted orbit lines, and expanding grey circles/ripples/bursts.
- Comet-style light lines from the hub to logos ("ugly").
- A dense oval of equal-sized logo tiles ("a block of logos on a screen").
- Dropping the Cue logo mark in the middle: use IMAGERY, the real speaker photo cut-out (`cue/speaker-cutout.png`) or a Cue character.
- Putting the hero image dead-centre with the content punched out around it, or overlapping it so slivers of logos poke out.
- No pool balls, no waitlist button, no pricing.

## Direction the owner currently likes
Layout A ("Lanes"), with the speaker. See `design/devin/screen4-options-mockup.html` (open via a local server from repo root so `works/` and `cue/` resolve; it is also published at https://claude.ai/artifact/2pkEtMiT4zMFPBMnmzJv8F, version 4):
- The speaker stands alone on the left as the hero, with empty space around it.
- Three lanes of real logos, one for apps, one for assistants, one for devices, fade in beside it and stream away to the right, each lane at its own speed, fading out at the far edge. Middle lane lines up with the middle of the speaker.
- Logos: apps = gmail, gcal, spotify, whatsapp, health, whoop. Assistants = chatgpt, gemini, duet, grokbot, muse, poke. Devices = hue, sonos, ring, googlehome, alexa, applehome, dyson. (files `works/<id>.webp`)
- The owner also likes layout E ("Constellation", logos spread wide at varied sizes and focus, sentence in the middle) as an alternative. Treat the mockup as a rough sketch of intent, not final design. Improve it.
- Characters: the Area Tech placeholder art in `assets/placeholder-area/` (Sunny, Open, Warp, Chapter, Circle_Characters) is a FILL-IN ONLY and is git-excluded. Never commit it or ship it to Cloudflare or the live site. The speaker is the stronger image here; Sunny looks small and flat next to it.

## The job
1. Replace the current screen 4 in `cue.html` (`.s4-track` section, orbit script and CSS `/* screen 4 */` in `cue.css`) with the lanes design: sticky scroll track like screens 1 and 2, sentence filling in on scroll, lanes appearing as their words fill (apps, assistants, devices).
2. Responsive: on phone the sentence sits above, speaker smaller, lanes below it. No horizontal overflow at 375.
3. Reduced motion: static lanes, no animation.
4. Keep it light: no heavy libraries, paused when off-screen (IntersectionObserver).
5. Remove dead code from the old orbit version when it is replaced.
6. Verify with real renders at 1440, ~560 and 375, report what you did not check. Share the result as a private preview, not by pushing to production.

## Git
Branch `cue-site` only. Do not push to main, do not deploy, do not commit `assets/placeholder-area/` or `design/` scratch. Screens 3 and 4 and `works/` are currently UNCOMMITTED in the local worktree, so work from the local folder (or have the owner commit first).
