# Please Use Another Exit

A daily browser escape game set in the Orpheum Picture House after its last showing. Read the room, compare archived camera footage, and choose the right door on each of three floors. The daily puzzle changes at midnight UTC.

## Play locally

From the repository folder, run the following commands with Node.js 26 and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints and choose **Enter the theatre** to enable sound. Click or tap the doors, or use A, B, and C on a keyboard. Use the camera control in the projection room to switch between live and archived footage. Sound has a mute control, and the game has an HTML fallback when WebGL is unavailable.

Run `npm test` for the automated tests and `npm run build` to generate a production build in `dist/`. Run `npm run preview` to try that build locally.

## Kiroween development

The initial game was developed with Kiro. Its requirements, design, and implementation tasks are tracked in [.kiro/specs/please-use-another-exit](.kiro/specs/please-use-another-exit). Codex contributed the later theatre art, sound, and presentation pass. The Three.js geometry, textures, and Web Audio effects are generated from the source in this repository.

The project uses existing open-source libraries, including Three.js for rendering and Vite, TypeScript, and Vitest for development. Direct dependencies are listed in [package.json](package.json), with resolved versions in [package-lock.json](package-lock.json).

## License

Project code is available under the [ISC License](LICENSE). Dependencies have their own licenses.
