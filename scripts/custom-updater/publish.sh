#!/usr/bin/env bash
set -euo pipefail
tag="v$VERSION"
test "$(git ls-remote origin refs/heads/main | cut -f1)" = "$GITHUB_SHA" || {
  echo '::error::编译期间 main 有新提交。已暂停发布，请重新运行。'
  exit 1
}
test -z "$(git ls-remote origin "refs/tags/$tag")"
if [[ $CANDIDATE != "$GITHUB_SHA" ]]; then
  git push origin "$CANDIDATE:refs/heads/main"
fi
test "$(git ls-remote origin refs/heads/main | cut -f1)" = "$CANDIDATE"

# Keep the old latest release available until GitHub has all the expected bytes.
cd "$RUNNER_TEMP/packages"
export GH_REPO="$GITHUB_REPOSITORY"
gh release create "$tag" ./* --draft --target "$CANDIDATE" \
  --title "Cockpit Tools 定制版 $tag · Windows x64" --notes-file "$RUNNER_TEMP/notes.md"
id=$(gh release view "$tag" --json databaseId --jq .databaseId)
gh api "repos/$GH_REPO/releases/$id" > "$RUNNER_TEMP/draft.json"
jq -e --arg sha "$CANDIDATE" --arg tag "$tag" \
  '.draft and .tag_name == $tag and .target_commitish == $sha' "$RUNNER_TEMP/draft.json" >/dev/null
for file in *; do
  digest=$(jq -r --arg file "$file" '.assets[] | select(.name == $file and .state == "uploaded") | .digest' "$RUNNER_TEMP/draft.json")
  test "$digest" = "sha256:$(sha256sum "$file" | cut -d' ' -f1)"
done
gh api --method PATCH "repos/$GH_REPO/releases/$id" -F draft=false -f make_latest=true --jq .html_url
test "$(gh api "repos/$GH_REPO/releases/latest" --jq .tag_name)" = "$tag"
