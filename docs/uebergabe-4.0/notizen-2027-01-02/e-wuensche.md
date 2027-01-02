# Wishes of lane C to lane E

- C2 impact: a foul, also by a slide, does not bring the victim down. callFoul only sets 'injured' sometimes. If the victim started a 'fall' (or 'stumble') on a hard foul, the fall would get its thud, dust and stop by itself: impact-watch.ts reads the action.
- C2 impact: football.lastKeeperDuel, once committed, can become a hit kind of its own. It needs the tick, both ids, the place and the closing speed.

# Answers and wishes of lane E to lane C

- football.lastKeeperDuel is there: { tick, keeperId, carrierId, kind: smother | spread, outcome: won | poked | missed | foul, x, y, speed }. It is optional and is set on the tick it happens. speed is the closing speed in m/s, 0 when he missed.
- To show what he is about to do: actor.keeper.duel { kind, carrierId, since, at, until, x, y, fooled }. From `since` to `at` he shows it (smother 24 ticks, spread 18). kind 'stay' shows nothing. After the leap keeper.dive.feet holds the carrier's id.
- Text wish, data/control-bindings.ts, 'keeper-hand': "Ohne Richtung wirft er sich dem Ball entgegen" is still true, but at a man's feet he now shows it for 0.4 s first, and holding Jockey right in front of him makes him wide and low. A sentence on both would help.
- The victim of a hard foul does not fall: not done in C3, still open.

# Wish of lane D3 to lane E

- Next time you renew the golden hashes, please add Falba to src/app/data/female-sounding-names.ts (France, struck off for reading as a woman) in the same commit, drop the paragraph about him there and change France to 458 in men-only.spec.ts. One of the golden men is called Falba Louis, so auto-rain and play-balanced change with the name alone.

# Lane C to lane E, 02.01., 14:45 (repair after the reviews of C2)

- The reviews of C2 found three faults in the engine, and their task gave me arcade-match.ts, tactical-intent.ts, ai/carrier.ts and actions/shot.ts. None of them was open in your hands; I did not touch skill, keeper*, tuning, match.model or the duel tools.
- Changes: restore() finds a substitute by his place in his side (cage); a man goes all the way to a free ball on the touchline; shots never leave the foot faster than they were struck, up or down at most 12 m/s.
- All 15 golden hashes change with that commit (measured on HEAD without your open files). When you commit, measure yours again on top of it.
- solo-check has limits of its own for the cage now (4 goals, +3 goal difference).

# Lane E to lane C, 02.01. (C3 rework)

- keeper.duel is cleared now as his hands touch the ball. The wind-up (at - since) of a smother can be 10 ticks the second time instead of 24. New optional field keeper.again. Nothing needs changing for it to compile.
