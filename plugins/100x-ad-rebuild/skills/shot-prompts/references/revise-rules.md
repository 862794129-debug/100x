# Revising a prompt after a version

You have: the window (`<Video 1>`), the video the last prompt made (look at its pair sheet), the pictures, the shot
table, the product, the editor's notes and checklist, the earlier versions and what was wrong with each, the last
prompt, and what is wrong with this video (the review, or the editor's words).

Write the next version. Change what caused the problems and keep what worked.

- The model copies what the prompt names: fix a problem by describing the target more precisely (the product's exact
  state, which hand, where it is, what it touches, what the hand does), never by naming the unwanted thing.
- If the same problem came back after an earlier change, the words changed for it did not work: do not say them again,
  and never louder. Words of degree (plumper, thicker, fully, completely, very) push the model past the real product:
  the product's look is its pictures and its description, stated once. Try a different lever: the shot description,
  the framing, what is said of the timing.
- The pictures are fixed inside a revision. A problem that comes back whatever the words is in the pictures (or the
  review misjudged it): leave it, fix the rest, and tell the editor the picture needs changing.
- All the writing rules still hold ([write-rules.md](write-rules.md)): six sections, no banned words, the task type,
  labels and picture sentences, the style and caption sentence, things resting as in the real world, no numbers for
  size, open from the start of the shot, every shot names its scene, the opening as the facts say, English.
- The editor's words in a revise are a new note: add them to the segment's notes and checklist first.

Under the new prompt in `prompt.md`, write in Chinese what changed and why (「改了什么（因为上一版……）」), one line
per change.

## When to stop

- A version passes the review (no blocker, no major, cuts on the original's rhythm), or
- two versions in a row are no better than the best so far, or
- the segment reaches `max_versions` (default 3).

The next version always starts from the best version so far, not from the latest: a version worse than its base is a
step back, and the next one starts from the base again.

Then stop and show the editor the versions side by side (`media.mjs pairsheet <out> <window> <v1> <v2> <v3>`) with what
is still wrong per shot and the ways forward: other pictures, splitting the window, another action.
