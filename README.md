# Polar Knockout

Slide your penguins across the ice and bump everyone else's into the sea. The last player with a penguin on the ice wins.

- **Computer** (easy, medium, hard), **pass and play** (2 to 4 players), or **online** with a room code (2 to 4 players)
- Everyone aims in secret, then all the penguins launch at once
- Starting spots are random but the same for every player, just turned around the middle, so no seat is better
- The ice shrinks a little after every round

## Working on it

There is nothing to install or build. `npm start` serves the game at http://localhost:8090, and `npm test` checks the rules.

| File | What's in it |
| --- | --- |
| `js/physics.js` | rules, starting spots, sliding, bumping, shrinking (tuning numbers are at the top) |
| `js/ai.js` | the computer player |
| `js/draw.js` | all the drawing |
| `js/game.js` | aiming, turns, online rooms |
| `js/net.js` | the encrypted connection between online players |
| `js/chat.js` | online chat and reactions |
| `js/howto.js` | pictures in How to play |
| `js/modes.js` | pictures in New game |
| `js/sound.js` | sounds |

© 2026 cadyngo. All rights reserved. See [LICENSE](LICENSE).

Keyboard: 1 to 4 picks a penguin, arrow keys aim (hold Shift for bigger steps), Enter launches.
