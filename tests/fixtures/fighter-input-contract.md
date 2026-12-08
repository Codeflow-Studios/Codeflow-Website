# Stage Fighters input contract fixture

This fixture executes the movement and action selection code from the deployed
Unity game, so the touch-controller regression checks the game's real input
contract rather than a second handwritten copy of the expected movement keys.

## Provenance

- Game: Skumic Stage Fighters 0.9.0, build `d8535bc53af7cbf4`.
- Build manifest: `https://skumic-meppn-production.up.railway.app/build.json`.
- Wasm: `Build/acdb7967cfe3e03659506a8858b906c4.wasm.gz`.
- Data: `Build/f06894a26a84fc623c5026f409b1619e.data.gz`.
- Decompressed Wasm SHA-256: `7f0e8a00477a645bd1d09833b8bd49e2e847dc9cd84201a0e551f3a3cb07654c`.
- Extracted `global-metadata.dat` SHA-256: `d685cbc7dd2aa1f1d73a3b4a1ce9a9857ba8134e18e6b98b928e4a2fa69e11f4`.

`fighter-read-input-contract.wat` retains the instructions, parameters and results
of original functions 19875 (`Skumic.Game.ReadInput`, method token `0x0600003f`),
19311 (`InputFrame` constructor) and 15273 (`Math.Sign(int)`). Original type-index
annotations were removed when placing these functions in this small standalone
module. Function references keep their original names for traceability.

Only external keyboard polling functions 19435 (`UnityEngine.Input.GetKey`) and
19436 (`GetKeyDown`) become test imports. Metadata/type initialization imports
2502 and 22105 throw if reached; the test supplies the minimal initialized class
objects and static arrays. `fighter-action-keys.json` contains the exact 13-entry
P1 and P2 action arrays from metadata default-data offsets 53816 and 53928.

The native keyboard map in original function 40509 maps `KeyA` / DOM keyCode 65
to Unity key 97, and `KeyW` / 87 to 119. `KeyQ` / 81 maps to 113 and `KeyZ` / 90
to 122; neither is a P1 movement key in `ReadInput`. The contract test models this
verified native mapping at the keyboard boundary. It does not claim to run a
browser, render a battle or validate physical iPhone output.

## Running and rebuilding

No download or additional package is needed to run the committed tests:

```sh
node --test tests/fighter-touch.test.mjs tests/fighter-input-contract.test.mjs
```

The 791-byte Wasm fixture was assembled using WABT 1.0.42 with default features:

```sh
wat2wasm tests/fixtures/fighter-read-input-contract.wat \
  -o tests/fixtures/fighter-read-input-contract.wasm
```

When upgrading the upstream game, re-extract these functions and initializer
arrays from the new build and recheck the native DOM-to-Unity key map.
