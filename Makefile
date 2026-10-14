# First-time setup of a checkout: dependencies, then the vendored engine (which
# needs them), then `prezzi` on PATH via ~/.local/bin.
.PHONY: install
install:
	pnpm install
	pnpm engine:build
	pnpm prezzi:link
