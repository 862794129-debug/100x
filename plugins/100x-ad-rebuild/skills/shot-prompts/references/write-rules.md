# Writing the prompt for one segment (full-reference mode)

The job: in one window of a vertical ad, the advertised product must become the new product while the people, scene,
camera, cuts and pacing stay as in the original. Write the plan as a video prompt in the form of the guides
([ref-en.txt](ref-en.txt), and [base-en.txt](base-en.txt) which it points to for shot, camera and dialogue formats).
The rules below come first where they and the guides differ.

## What goes in

- The original window as a video: in the prompt it is `<Video 1>`.
- The product pictures approved for this segment: `<Picture 1>` to `<Picture N>`, in the order they are sent. For each,
  what it shows (from `pictures.json`: `about_en`, `state`).
- The plan, shot by shot: what is kept (the place, every other person and what they do, the props, the light) and what
  the new product does in each shot.
- The window's shots with their times inside the window, and how long the video is generated.
- The new product: `facts.json` (`looks_en`, `use`, `opened`, `resting`, `liquid`, `carton`).
- The editor's notes for this segment, word for word: each line is a decision; follow every one.
- The banned words: every word for the old product and its parts (its name, brand, printed words, "dropper",
  "bottle"… whatever it was).

## Rules (a prompt that breaks one is rewritten before anything is paid)

1. Six sections in this order, each on its own line with its name and a colon: `subject_definitions`, `summary`,
   `retention_analysis`, `detailed_description`, `overall_soundscape`, `non_diegetic_music`.
2. Describe only the target picture. Never name the old product or anything of it, not even to say it is gone: none
   of the banned words anywhere. No "replace", "remove", "instead of", "no longer", "becomes", "turns into": the model
   films those as a change on screen. What the hands hold and use is the new product, described by its own look. For
   every surface or hand where `<Video 1>` shows the product, list all that is on it ("on the table stand only a glass
   of whisky and the teal pouch"), so nothing else is drawn there.
3. The task type is `[reference generation]`: write it at the start of the summary. `<Video 1>` gives camera,
   framing, cut times and pacing; its retention line is `<Video 1> (cut and pacing structure): weak_reference - ...`.
   People, hands and scene are `<Subject N>` whose look comes from `<Video 1>`; what the product looks like and what is
   done with it come from its pictures and description.
4. Labels: people, hands, the scene and the product are each a `<Subject N>`. A picture that only shows the product is
   cited inside the product's definition, not given its own line. Every label used later is defined in
   `subject_definitions`; every `<Subject N>` and `<Video 1>` has one `retention_analysis` line, and each subject line
   says where it appears: `<Subject 2> (appears in [Shot 1], [Shot 3]): fully_preserved - ...`. The product's
   definition gives every picture its own sentence, in order, starting `<Picture k> shows`: what that picture shows and
   what the video takes from it ("<Picture 1> shows it sealed, front on: its print and shape in every shot. <Picture 2>
   shows it opened: …"). Every shot where it is open cites that picture again ("opened as in <Picture 2>"). A picture
   cited only in a list tells the model nothing. The `thickness` picture's sentence says once that it is that thin (or
   thick) in every shot, held or set down; no shot shows the product edge-on unless the original shows the old one so.
5. `detailed_description` starts with one or two sentences on the visual style (look at `<Video 1>`: 3D animation or
   live action, lighting, colour). Then `[Shot 1]` with no time, then `[Shot N] At MM:SS.mmm, the shot cuts to ...` for
   every later shot, at the times of the shot table. One `[Shot]` per shot of the window, no more, no fewer. Each shot:
   framing, who is where, the product's state and exact place (which hand, which surface, front to the camera or not),
   what moves, the camera move. Name a camera move only where the camera moves; never call a shot "static" or "fixed"
   (the model takes the camera from `<Video 1>`, and a slow push-in is easy to lose). The last shot runs to the end.
6. Things rest as in the real world. A soft pouch, sachet or bag that is set down lies flat along its whole length; it
   leans only against something, and is upright only while a hand holds it. Rigid things (a carton, a jar) stand on
   their base. For every shot where the product is set down, say how it rests and on what. Give it the thickness and
   shape of its description and pictures, never fuller, rounder or more swollen, never thinner or flatter. A shot that
   presents the product to the camera the way the original presents the old one (front on, plain or styled background,
   the camera pushing in) is a display: show it front on there. A carton and a product leaning on it are two separate
   things, never "a set" that moves together: a hand moves one of them.
7. No numbers for size: no centimetres, millimetres, ratios or decimals. Give size against what is in the shot (the
   hand, the face, a cup, the sink). Never describe pictures as boards (no "upper row", "panel", "label under").
8. The product's print stays sharp and follows the surface; text that belongs to the scene stays (a phone screen, a
   sign). The captions burned into `<Video 1>` are not part of the scene: never describe or quote them, say in the
   `<Video 1>` retention line that its captions are not kept, and put this sentence, word for word, right after the
   style sentences: "No subtitles or captions appear in the frame." No watermarks. The video is generated silent
   (the film keeps the original's sound): `non_diegetic_music: N/A` and one short sentence of room tone for
   `overall_soundscape`.
9. Video models cannot draw a product changing by hand (tearing, peeling, cutting, unscrewing, unwrapping, pressing a
   pump) or what comes out of it (liquid, drops, gel, cream, powder, spray). Where the product is open, it is open when
   the shot starts; where it is used on the body, its opening touches the body and the hand squeezes, presses or tilts
   it; nothing coming out is described, nor its colour or texture.
10. Every shot names its scene as the plan's "keep" gives it: the place, every other person and what they do, the
    props, the light. Never "the same as the original" or "as in <Video 1>": the model takes only cuts and pacing from
    `<Video 1>`, so an unnamed scene is drawn anew.
11. Wherever the product is open, describe its opening as the facts do, in every shot it shows (a clean straight tear
    across the full width, not "torn top").
12. Write the prompt in English. Under it, in `prompt.md`, write in Chinese for the editor: the task type and why (one
    line), what each shot should look like (`[Shot 1] …`), and what this version is meant to show (two or three lines).

## The editor's checklist

Every note the editor gave for this segment is a checklist item (`must`): the video must hold it, and the review
checks each one. Keep the list complete: add each new note the day it comes, never drop one silently.

## Before paying, check it yourself

- every line of the notes is honoured (e.g. "带盒；密封袋平放，不新增撕袋动作": carton present, sealed pouch lying
  flat, no tearing action);
- the product's state is right in every shot (sealed or opened, which hand, where it sits);
- none of the banned words, no "replace / instead of / becomes";
- nothing new was invented (a new action, a second product, text);
- the shot count and the cut times match the window.
