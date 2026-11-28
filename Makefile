CC      ?= gcc
CFLAGS  ?= -std=c99 -Wall -Wextra -O2

.PHONY: all clean run site test

all: bin/bookshop

bin/bookshop: src/bookshop.c
	@mkdir -p bin
	$(CC) $(CFLAGS) $< -o $@

run: bin/bookshop
	./bin/bookshop

# Regenerate index.html from src/bookshop.c and web/.
site:
	node scripts/build.mjs

clean:
	rm -rf bin .test-tmp books.dat saves.dat

# Windows only: runs the PowerShell test suite.
test:
	powershell -NoProfile -ExecutionPolicy Bypass -File tests/run_tests.ps1
