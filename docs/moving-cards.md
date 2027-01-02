# Moving cards between boxes and decks

What people do with their cards, and what the app should say afterwards. A box is a collection in the app. Each scenario has a test with the same code in `src/screens/movingCards.test.tsx`, which does it on the real screens. Change both together.

`src/screens/simulation.test.tsx` plays random stories with all of these steps, and compares the app with a model of where each card lies. If you change how cards move, let it search for new problems with other seeds, such as `SEEDS=100-120 npx jest simulation`.

## Rules

1. **A card is in one place.** That is a box or a deck. Decks can list a card that is not in them, and then say where it is.
2. **Only the card that you move moves.** Nothing else changes, such as the cards or arts in other decks.
3. **A card that comes to a box stays there.** That a deck misses it does not put it in the deck. Somebody has to take it out of the box.
4. **Cards are put on top of a box.** If one is taken out, those above it move down a place.
5. **A deck keeps its list.** If its card is moved to another deck, it still lists that copy, without a card.

A copy that a deck lists without a card is one of these:

| The deck says           | Where the card is                      |
| ----------------------- | -------------------------------------- |
| 1 to take from Box 1    | It is in that box                      |
| 1 in another deck (Red) | All copies are in use, and Red has one |
| 1 unowned               | There is no other copy                 |

Long press the card in the deck, or open it from there, to put a card in for such a copy: **Take from** a box, **Move from** a deck, or **Add a card I bought**. **Get missing cards**, at the top of the deck, does this for all cards that one box or deck has.

## From boxes to a new deck

|     | In real life                                        | In the app                                            | Afterwards                                                       |
| --- | --------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------- |
| A1  | Take a card out of a box for a new deck             | New deck, add it by name                              | It is in the deck. The cards above it in the box move down       |
| A2  | Several boxes have the card, take it from one       | Pick the box when asked                               | Only that box has one less                                       |
| A3  | Need more copies than one box has                   | Add copies with +, pick a box while there is a choice | Both boxes are empty, and the copy that nobody has is unowned    |
| A4  | Build a deck from a list found online               | Import it as a deck                                   | Cards come from the boxes. Others are in another deck or unowned |
| A5  | Turn a whole box into a deck                        | Make a deck from this                                 | The box is empty, and the deck has all cards                     |
| A6  | Only have the card in another art                   | Add it by name                                        | The deck has it, owned in another art                            |
| A7  | Look for a card, but leave it in the box            | Cancel when asked for the box                         | Nothing changed                                                  |
| A8  | Change your mind, and put the card in another box   | Remove it from the deck, pick the box                 | It is on top of that box, also if another deck misses it         |
| A9  | Take the other art for a second deck                | Add it to that deck                                   | The first deck still has its own art                             |
| A10 | Take several copies at once                         | Set how many, pick a box, then another for the rest   | Each picked box gives as many as it has                          |
| A11 | Look for several copies, but leave them             | Cancel when asked again                               | Nothing changed                                                  |
| A12 | Build an imported deck, and go on with other things | Import it as a deck                                   | The cards stay out of the boxes that it took them from first     |

## From one deck to another

|     | In real life                                              | In the app                                               | Afterwards                                                                          |
| --- | --------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| D1  | Complete a deck with a card from another                  | Long press it, **Move from** that deck                   | The deck has it. The other one lists it as being in another deck                    |
| D2  | The same while looking at the card                        | Open it from the deck, **Move from**                     | The same                                                                            |
| D3  | Make a new deck with cards from another                   | Add by name, **Move from** that deck                     | The same                                                                            |
| D4  | One copy is in a box, and one in a deck                   | Add two copies                                           | The one in the box goes first, without asking about the deck                        |
| D5  | Collect copies from two decks                             | **Move from** each                                       | Both decks miss one                                                                 |
| D6  | Put the card back after playing                           | **Move from**, in the first deck                         | As before                                                                           |
| D7  | Share a card between decks, but leave it for now          | **Add without moving**                                   | It stays in the first deck                                                          |
| D8  | Take a card that was scanned into a deck                  | **Move from** that deck                                  | The card itself moves, in the art that it has                                       |
| D9  | A third deck has the card in the art you want             | **Move from** another one                                | The third deck keeps its card                                                       |
| D10 | Build an imported list from another deck                  | **Move from** for each copy                              | The deck fills up copy by copy                                                      |
| D11 | Take a deck apart, then build another with the cards      | Delete the deck, pick a box. Then **Take from** that box | The cards lie on top of the box until you take them                                 |
| D12 | Take apart a deck whose card was moved before             | Delete it                                                | The moved card stays where it is                                                    |
| D13 | The deck has as many copies as allowed                    | Add another, **Move from** that deck                     | The card moves, and the deck is marked as not valid                                 |
| D14 | Get rid of a box                                          | Delete it                                                | Cards from it that are in decks stay there, and you still own them                  |
| D15 | Build a deck from all the cards of another that it needs  | **Get missing cards**, pick that deck                    | It has all of them at once, in the same art where possible. Other decks keep theirs |
| D16 | Take all cards that a deck needs out of a box             | **Get missing cards**, pick the box                      | They are in the deck, and the others stay in the box                                |
| D17 | Look where the missing cards are, but leave them          | **Get missing cards**, then cancel                       | Nothing changed                                                                     |
| D18 | Take several copies from a box and decks                  | Set how many, **Move from** each deck                    | The box goes first. Each deck gives as many as it has                               |
| D19 | The same, but leave the cards in the deck                 | **Add without moving**                                   | They stay there, and the new deck lists the copies                                  |
| D20 | Move a card in another art, while a box has the right one | Long press it, **Move from** that deck                   | That card moves, and the one in the box stays there                                 |
| D21 | Take one more copy, while the deck misses another         | Add it with +, **Move from** a deck it was scanned into  | The deck lists both, and still misses one                                           |

## From one box to another

The box only lists the cards that lie in it, so those that are in decks can't be picked.

|     | In real life                                            | In the app                                                         | Afterwards                                                                         |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| M1  | Put one card in another box                             | Long press it, **Move card**, pick the box                         | It is on top of that box. The cards above it in the first box move down            |
| M2  | Put several cards in another box                        | **Move cards** in the menu, tap them, pick the box                 | They are on top of that box in the order that they had, however they were tapped   |
| M3  | Move all cards of a box, while a deck has some of them  | The same                                                           | The cards in the deck stay there, and the box is empty                             |
| M4  | Move a card, while a deck has the same one from the box | The same                                                           | Only the card in the box moves. The deck keeps its own                             |
| M5  | Move a card that a deck misses                          | The same                                                           | It is in the other box, and the deck says to take it from there                    |
| M6  | Move a card to a box that a deck has the same card from | The same                                                           | The deck keeps its own card, also if the moved one has the art that the deck wants |
| M7  | Select cards, but leave them                            | Cancel, when selecting them or when asked for the box              | Nothing changed                                                                    |
| M8  | Move a card, then take it for a deck                    | Long press it in the deck, **Take from** the box that it is in now | The deck has it, and both boxes don't                                              |
| M9  | Put a card from a deck in a box, then in another        | Remove it from the deck, pick the box. Then move it like any other | It is on top of the last box, and the deck doesn't list it                         |
| M10 | Put all cards of a box in another, and get rid of it    | **Move cards**, then delete the empty box                          | Decks keep the cards that came from it                                             |

## Picking another art for a card in a deck

If a card lies in the deck for the copy, the app asks what happened to it. If it left the deck, the app also asks where the new one is from.

|     | In real life                                   | In the app                                                          | Afterwards                                                           |
| --- | ---------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| P1  | Exchange it for one in a box                   | **Use this art**, pick the box for the original, then **Take from** | The original is on top of the picked box, and the deck has the other |
| P2  | Exchange it for one in another deck            | The same, then **Move from** that deck                              | The other deck misses it                                             |
| P3  | Want another art, but don't have it yet        | **Still in the deck**                                               | No card moves. The deck has it in another art                        |
| P4  | The app had the wrong art                      | **It was this art all along**                                       | No card moves, and the card has the right art everywhere             |
| P5  | Exchange it for one you bought                 | Pick the box for the original, **Add a card I bought**              | You have one card more                                               |
| P6  | Give it away before you have the other         | **None**, then **I don't have it yet**                              | The deck misses a card, and you have one less                        |
| P7  | Exchange several copies                        | The same. It asks again for those without a source                  | Each box or deck gives as many as it has                             |
| P8  | Change your mind                               | Cancel either question                                              | Nothing changed                                                      |
| P9  | Pick an art for a copy without a card          | **Use this art**                                                    | Nothing is asked, and only the list of the deck changes              |
| P10 | Correct the art of a card that came from a box | **It was this art all along**                                       | The other cards in the box stay where they are                       |
| P11 | Correct the art of a card in a box             | Open it from the box, **Use this art**                              | It stays where it is, also if a deck has the same card               |

## On the camera screen

|     | In real life                                    | In the app                      | Afterwards                                                                       |
| --- | ----------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| C1  | Take out a card that came from a box            | **−** in the deck, pick the box | It is on top of that box                                                         |
| C2  | Remove a misread card while the camera reads on | **−** in the box                | The same card in a deck does not change                                          |
| C3  | The same, with another copy below it            | The same                        | That copy does not change                                                        |
| C4  | Undo scanning a card that the deck missed       | **−** in the deck               | The copy is missing again. Once no copy has a card, **−** takes one off the list |

## Buying a card that a deck misses

|     | In real life                                       | In the app                                                       | Afterwards                                                                                   |
| --- | -------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| N1  | Put the new card in the deck                       | Long press it, or open it from the deck, **Add a card I bought** | The deck has it. No box changed                                                              |
| N2  | The same, with the camera                          | Scan it in the deck                                              | It takes the place of the missing copy, also if the deck is full                             |
| N3  | Put the new card in a box first                    | Scan it, or add it by name, in the box                           | It is on top of the box, and the deck says so                                                |
| N4  | Then take it from the box for the deck             | **Take from** the box                                            | The deck has it, and the box doesn't                                                         |
| N5  | Two decks miss it                                  | The same                                                         | Neither gets it until you choose. The other then says which deck has it                      |
| N6  | Buy a second copy to stop sharing one              | **Add a card I bought**, in the deck that misses it              | Both decks have one                                                                          |
| N7  | Buy the art you wanted, while the deck has another | Put it in the box                                                | The deck keeps the old one. To exchange them, remove that from the deck, and add the new one |
| N8  | The camera first reads the wrong card              | It corrects itself                                               | The copy for the wrong card is missing again                                                 |
| N9  | Buy a card that no deck lists yet                  | Scan it in the deck                                              | The deck has one more copy                                                                   |

## What the app can't know

- Scanning a card into a deck means that it was not in a box before. If it was, take it with **Take from** or **Add by name** instead, or it counts twice.
- If a box has several copies with the same art, the app takes the lowest one.
