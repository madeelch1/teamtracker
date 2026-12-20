#!/bin/sh
# Vercel asks this before each build. Exit 0 skips the build, exit 1 builds.
# Any other exit code makes the deploy fail, so every doubt ends in a build.
last=$VERCEL_GIT_PREVIOUS_SHA

[ "$VERCEL_GIT_COMMIT_REF" = main ] || exit 0 # only main goes live
[ -n "$last" ] || exit 1 # nothing is live yet

# Vercel has only the 10 newest commits, and the one that is live may be older.
git cat-file -e "$last^{commit}" 2>/dev/null ||
  git fetch -q --depth=1 "https://github.com/$VERCEL_GIT_REPO_OWNER/$VERCEL_GIT_REPO_SLUG.git" "$last" || exit 1

git diff --quiet "$last" HEAD -- . || exit 1 # something in web/ changed
