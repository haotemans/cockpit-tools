#!/usr/bin/env bash
set -euo pipefail
[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $CANDIDATE =~ ^[0-9a-f]{40}$ ]]
if [[ $CANDIDATE != "$GITHUB_SHA" ]]; then
  git bundle unbundle "$RUNNER_TEMP/source/sync.bundle"
  test "$(git rev-parse "$CANDIDATE^1")" = "$GITHUB_SHA"
fi
git merge-base --is-ancestor "$GITHUB_SHA" "$CANDIDATE"
git diff --exit-code "$GITHUB_SHA" "$CANDIDATE" -- .github/workflows .github/actions scripts/custom-updater
node -e "const u=require('./src-tauri/tauri.conf.json').plugins.updater; require('./scripts/custom-updater/guard.cjs').verifyUpdater(u); process.stdout.write(Buffer.from(u.pubkey,'base64'))" > "$RUNNER_TEMP/updater.pub"
cd "$RUNNER_TEMP/packages"
test "$(find . -mindepth 1 | wc -l)" -eq 3
for package in "Cockpit.Tools_$VERSION"_x64{_en-US.msi,-setup.exe,-portable.zip}; do
  [[ -s $package && -f $package && ! -L $package ]]
done

# Keep signing independent of the candidate, its package-lock and its npm hooks.
mkdir -p "$RUNNER_TEMP/signer/node_modules/@tauri-apps/cli-linux-x64-gnu"
cd "$RUNNER_TEMP/signer"
fetch_cli() {
  local name="$1" dest="$2" expected="$3"
  curl --fail --silent --show-error --retry 3 "https://registry.npmjs.org/@tauri-apps/$name/-/$name-2.12.6.tgz" -o "$name.tgz"
  test "$(openssl dgst -sha512 -binary "$name.tgz" | openssl base64 -A)" = "$expected"
  tar -xzf "$name.tgz" -C "$dest" --strip-components=1
}
fetch_cli cli . '/cOeQgqq8PBDPODOjjT0YHs4qxKCHcQMWMiBm4rLM3JNr9mZE+PHNKOK4zAkhIUtYMNL/0fweW48VNvzD1AbqA=='
fetch_cli cli-linux-x64-gnu node_modules/@tauri-apps/cli-linux-x64-gnu 'ZAb4/CHRma3ErjL2RGfHjITTUBIs4zySf0hIli9BddOtEdSx0ze0hEgxl+HfBVc5OEW/QmbiZ2E2+CkkHc8Pcg=='
node tauri.js --version
if ! command -v minisign >/dev/null; then
  sudo apt-get update -qq
  sudo apt-get install -y minisign
fi
