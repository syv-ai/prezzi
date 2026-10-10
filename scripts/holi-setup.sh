#!/bin/sh
# Holi runs this once after installing or updating the plugin (holi-plugin.json):
# the workspace's dependencies, then the vendored engine, which serves from dist/.
set -e
pnpm install --frozen-lockfile
pnpm engine:build
