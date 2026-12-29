# IndoPoly

IndoPoly is an Indonesian-language, offline-first rework of the supplied World-Estates game.

## Project status

- Original reference files are preserved on `main`.
- Active development branch: `rework/board-40`.
- The target board has 40 spaces, with four corner spaces at indices 0, 10, 20, and 30.
- The rework will retain and adapt the original game's core mechanics where feasible.
- Android packaging details will be confirmed from the original APK and extracted source before adding a build workflow.

## Planned work

1. Audit the source archive and compare it with the original APK.
2. Implement and validate the 40-space board across data, rules, rendering, and player movement.
3. Localize the interface and currency to Indonesian and Rupiah.
4. Add Indonesian event-card decks and province identities.
5. Validate offline behavior and determine the correct Android build wrapper.

## Source references

The repository root on `main` contains the original reference archives:

- `IndoPoly-Audit-Source.zip`
- `IndoPoly-Prototype-Board40.zip`
- `World-Estates.apk`

These are reference inputs. Keep them unchanged while developing the rework.

## Development principles

- Make coordinated changes across game data, rules, rendering, and interaction code.
- Avoid assuming the extracted web assets alone form a complete Android Gradle project.
- Add automated checks only after the source structure and runtime are verified.
- Merge changes into `main` through reviewed pull requests.
