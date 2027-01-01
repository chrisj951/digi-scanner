# Digi Scanner

An app that scans physical Digimon cards while they are stacked, and remembers where each card lies in the stack. Android is the target. iOS should keep building, but nobody can test it. `README.md` covers setup and architecture; read it first.

## Rules that are easy to break

- **Order is the product.** A collection's `scans` mirror the physical stack: position 1 was scanned first and lies at the bottom. Cards are only ever added on top. Lists may remove a scan, but never add, sort or group. On the camera screen, + and − only affect the run of identical cards on top.
- **Decks are a view of a stack.** A deck is a collection with `isDeck`, on a tab of its own. Its list is grouped and sorted, but `scans` keep their order underneath. `restrictions.json` has the official bans (the README says how to update it; never fill it from memory), and `deck.ts` has the rules: every way to add a card to a deck must go through them, and decks that already break them must still open. Only making a deck from a whole collection or list skips them, and shows what breaks them in red.
- **Collections are what the user owns.** So are cards that were scanned into a deck, including all from before decks could plan with cards. Cards that get into a deck any other way need `plannedAt`, or they count as additional owned cards, and `takenFromId` if they are taken from a collection. `ownership.ts` finds the owned card for each copy in a deck. Such a card has left its collection, and is shown in a collection called Decks instead. Screens show `arrangement` from `useCollections`, while the saved `scans` keep every card in its place.
- **The app follows where each card physically lies.** Only the card that the user moves may move: one that is put in a collection stays there, even if a deck misses it, and no change may give another deck a different card. `recordHeld` writes down which copies have a card before every change. `docs/moving-cards.md` has the scenarios, each with a test in `movingCards.test.tsx`; change both together. After such a change, also play new stories with `simulation.test.tsx` (see the README).
- **Leave `src/scanner` alone** unless the task is about card detection. Its thresholds were tuned on recordings of real stacks. If you do change it, `npm run test:recordings` must still pass.
- **No emulator or video runs to test detection.** They are slow; the unit tests and recordings cover it.
- **Run the emulator without a window.** When you start it yourself, pass `-no-window` so it does not take over the user's screen, and check the UI with `adb` screenshots. Show a window only if the user asks to watch. Never restart or wipe an emulator another thread is using.
- **Never lose collections.** They exist only on the user's phone. Keep the write-then-replace saving in `collectionStore.ts`, never overwrite data that could not be read, keep reading the existing format, and ask before replacing or deleting.
- **Google Drive uses the `drive.file` scope only.** Don't request a broader one. Saving automatically must never replace a file on Drive that something else changed.
- **Don't download images from TCGplayer on this computer.** Only the GitHub Action does that (`docs/tcgplayer-arts.md`).
- **Never commit secrets.** That includes client secrets, API keys, tokens, passwords, release keystores and `.env` files other than `.env.example`. Before every commit, check the staged files and read `git diff --cached` for them. If you find one, stop and tell the user.
- **Don't commit `recordings/card-list.json` or `.env.local`.** Republishing the card list is not cleared with its source. Check new recordings for text other than card numbers.
- **The Windows app is the web version in Electron** (see the README). Anything that needs a native library must have a `.web.ts` file or be left out with `isWindowsApp`, or the Windows app stops building or crashes. `Alert` does nothing there: use `showAlert`. Store files with `documentFile`, not `expo-file-system` directly.

## Where code goes

- `src/app` holds routes only: one-line files that export a screen from `src/screens`.
- Keep logic in plain TypeScript modules without React (`collection.ts`, `CardTracker.ts`), with hooks and screens as thin layers on top.
- `src/cards`, `src/scanner`, `src/collections`, `src/drive` and `src/prices` each hide their storage, network or native library. Screens don't call those directly.
- Imports of `.ts` files include the extension, so Node can run them without a build (`scripts/replay-recordings.mjs`). Imports of `.tsx` files don't.
- `react-native.config.js` leaves the Google library out of iOS, so load it on demand as `googleAccount.ts` does. Don't add its config plugin to `app.json`: it fails without iOS credentials.
- `src/platform` has what differs between phones and Windows, and `desktop` the Electron part. It has a `package.json` of its own, so that phone packages stay out of the installer.
- Start simple. Add an abstraction when a second use needs it.

## Building the release app

Only when the user says "release"; otherwise use the dev build. On this Windows computer, don't run `npm run android:release` or a release Gradle build in this folder: its paths exceed Windows' limit of 260 characters, and it fails after minutes with `Filename longer than 260 characters`. Build in the Git worktree `C:\ds` instead, which keeps its native build cache:

1. Commit first, as the worktree only gets committed code. Check that `git status` in `C:\ds` is clean, then run `git checkout --detach main` there. If the worktree is missing, create it with `git worktree add --detach C:\ds main`, and copy `.env.local` into it.
2. Run `npm ci` there if `package-lock.json` changed or `node_modules` is missing.
3. Run `npx expo prebuild --platform android --no-install` there, so that changes to `app.json` and `plugins/` are included.
4. Set `JAVA_HOME` to JDK 17 (the default here is a newer one) and `ANDROID_HOME` to the Android SDK. In `C:\ds\android`, run `./gradlew.bat app:assembleRelease -PreactNativeArchitectures=arm64-v8a --parallel --build-cache`. It takes about five minutes, so run it in the background.
5. Install it with `adb -s <phone> install -r C:/ds/android/app/build/outputs/apk/release/app-release.apk`. `-r` keeps the collections. If it reports a different signature, stop and ask: **never uninstall the app, as that deletes them**.

## Before you are done

Run `npm run typecheck`, `npm run lint` and `npm run test:coverage`. Coverage must stay at 100%. Screen tests render real routes with `expo-router/testing-library` and find elements by role and label. Tests run as iOS by default.

If the change could affect Windows, also run `npm run windows:web`, which fails if something has no web version.

`todo.txt` lists only open work. When you finish an item, remove it in the same commit.

New native dependencies, `app.json` and plugin changes need a rebuilt app. Say so, because reloading is not enough.

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

Before using or modifying a package listed below, read its relevant skill for package-specific guidance.

| Package | Skill | Read |
| --- | --- | --- |
| react-native-nitro-google-signin | react-native-nitro-google-signin | [node_modules/react-native-nitro-google-signin/skills/react-native-nitro-google-signin/SKILL.md](node_modules/react-native-nitro-google-signin/skills/react-native-nitro-google-signin/SKILL.md) |

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
