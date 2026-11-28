# Bookshop Management System

A menu-driven **C** application that keeps a bookshop inventory, makes sales
with stock validation and billing, and reports the cumulative value of all
sales. Records are stored in binary files, so the data survives between runs.

This repository contains **two ways to use the same program**:

- **`src/bookshop.c`** — the console application, compiled with any C compiler.
- **`index.html`** — an interactive web page that runs the same menu logic in
  the browser, with no installation. **[Live site »](https://basilkhan94.github.io/Bookshop-Management-System/)**

> **Note on the source.** Only the project **report** was available when this
> repository was created — the original `bookshop.c` file was not on the
> machine. The C source here was rebuilt from the report, which specifies the
> structure, every function, the algorithms and the test cases. Behaviour
> matches the documented design. If the original file turns up, it can replace
> `src/bookshop.c` without any other change.

---

## Contents

```
src/bookshop.c           the C99 program (single file)
web/app.js               browser port used by the site
web/styles.css           site styling
scripts/build.mjs        regenerates index.html from src/ + web/
index.html               generated, self-contained site
tests/run_tests.ps1      14 functional cases (report TC-01..TC-12 + 2 more)
build.ps1                compile the C program (Windows)
Makefile                 compile the C program (Unix)
LICENSE                  MIT
```

## The program

Menu options:

```
1. Add Book           6. Sell Book
2. Delete Book        7. Cumulative Sales
3. Display Catalogue  8. Reset Sales
4. Search Book        9. Exit
5. Update Book
```

Each book record holds an `int` ID, three text fields (title, author, genre),
a `float` price and an `int` quantity. The inventory is a fixed array of 50
records; a counter tracks how many are in use. Data is written to `books.dat`
after every change and the sales total to `saves.dat`.

### Design highlights

- **Modular** — `main()` only dispatches; thirteen functions each do one job.
- **Validated input** — every numeric read checks the `scanf` result and
  clears the input buffer on failure; prices and quantities must be positive.
- **Safe text input** — titles/authors/genres read with `%99[^\n]`, so a long
  line cannot overflow the field.
- **Business rules before writes** — a sale is refused if stock is short, and
  the stock/file/sales total are only updated once every check passes.
- **Confirmed destructive action** — resetting sales asks first.

## Build and run (console)

**Windows**

```powershell
.\build.ps1
.\bin\bookshop.exe
```

**Unix / macOS / MSYS**

```sh
make
./bin/bookshop
```

At startup the program creates `books.dat` and `saves.dat` in the working
directory. Delete them to start from an empty inventory.

## Test

```powershell
.\tests\run_tests.ps1
```

Runs 14 cases in isolated temporary directories, including the report's
TC-01 to TC-12 plus duplicate-ID rejection and a restart-persistence check.

```
14/14 passed, 0 failed
```

## The website

`index.html` is generated and self-contained. It provides:

- a **Run** tab: a console-styled terminal where the real menu loop plays out.
  Type a value or click the quick buttons (menu numbers, y/n). The inventory
  and sales total are kept in the browser's local storage, standing in for
  `books.dat` and `saves.dat`.
- a **Source** tab: the full C file, syntax-highlighted.
- a live panel showing the number of books in stock and the cumulative sales.

Regenerate the page after editing the C source or the web files:

```sh
node scripts/build.mjs
```

Open `index.html` directly, or view it at
<https://basilkhan94.github.io/Bookshop-Management-System/>.

## Files and modes

| File | Mode | Contents |
|------|------|----------|
| `books.dat` | `rb`, `wb`, `ab` | the array of `struct Book`, raw binary |
| `saves.dat` | `rb`, `wb` | one `float`, the accumulated sales total |

## Known limitations

Matches the report, which lists these as future work (two are already fixed
here):

- Duplicate book IDs are rejected (fixed — the report had them allowed).
- The quantity in `sell()` is checked for non-numeric input (fixed).
- The inventory is a fixed array of 50 books.
- Search is by ID only; a sale is one title at a time.
- There is no per-sale log, only the running total.

## License

MIT — see [LICENSE](LICENSE).
