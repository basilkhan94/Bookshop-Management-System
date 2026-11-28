/*
 * app.js - browser port of src/bookshop.c
 *
 * The C program is a sequence of prompts read from standard input.  Here that
 * same sequence is written once as a generator: every time the C code would
 * call scanf()/getchar(), the generator yields a request describing the value
 * it needs.  The driver prints the prompt, waits for the user to type a line,
 * and resumes the generator with the parsed value.  The result is the same
 * menu-driven behaviour as the console program, running in the page.
 *
 * "books.dat" and "saves.dat" are replaced by localStorage, so the inventory
 * survives a reload the same way the binary files survive a restart.
 */
(function () {
  "use strict";

  var MAX_BOOKS = 50;
  var STORE_KEY = "bookshop.v1";

  var state = { books: [], bookcounter: 0, totalSales: 0 };

  /* ------------------------------------------------------------- DOM */

  var screenEl = document.getElementById("screen");
  var form = document.getElementById("inputline");
  var input = document.getElementById("cmd");
  var sendBtn = form.querySelector("button");
  var quickEl = document.getElementById("quick");
  var statBooks = document.getElementById("stat-books");
  var statSales = document.getElementById("stat-sales");
  var resetBtn = document.getElementById("reset-data");

  function write(text) {
    screenEl.appendChild(document.createTextNode(text));
    screenEl.scrollTop = screenEl.scrollHeight;
  }

  /* ---------------------------------------------------- persistence */

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Object.prototype.toString.call(s.books) === "[object Array]") {
          state.books = s.books.map(function (b) {
            return {
              Book_id: b.Book_id | 0,
              Title: String(b.Title || ""),
              Author: String(b.Author || ""),
              genre: String(b.genre || ""),
              Price: Number(b.Price) || 0,
              Quantity: b.Quantity | 0
            };
          });
          state.bookcounter = state.books.length;
          state.totalSales = Number(s.totalSales) || 0;
        }
      }
    } catch (e) {
      /* corrupted or unavailable storage: start empty */
    }
    updateStats();
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({ books: state.books, totalSales: state.totalSales })
      );
    } catch (e) {
      /* storage full or unavailable: keep running in memory */
    }
    updateStats();
  }

  function updateStats() {
    statBooks.textContent = String(state.books.length);
    statSales.textContent = "Rs. " + state.totalSales.toFixed(2);
  }

  /* ------------------------------------------------ record helpers */

  function findBook(id) {
    for (var i = 0; i < state.bookcounter; i++) {
      if (state.books[i].Book_id === id) return i;
    }
    return -1;
  }

  function padEnd(s, n) {
    s = String(s);
    while (s.length < n) s += " ";
    return s;
  }

  function printBook(b) {
    write(
      "  ID: " + padEnd(b.Book_id, 5) +
      "  " + padEnd(b.Title, 28) +
      "  by " + padEnd(b.Author, 22) +
      "  [" + b.genre + "]\n"
    );
    write(
      "            Price: Rs. " + padEnd(b.Price.toFixed(2), 9) +
      "  Quantity: " + b.Quantity + "\n"
    );
  }

  /* --------------------------------------------------- input parsing */

  function parseIntLike(s) {
    var m = /^\s*([+-]?\d+)/.exec(s);
    return m ? parseInt(m[1], 10) : NaN;
  }

  function parseFloatLike(s) {
    var m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/.exec(s);
    return m ? parseFloat(m[1]) : NaN;
  }

  function parseChar(s) {
    var t = s.replace(/^\s+/, "");
    return t.length ? t.charAt(0) : "";
  }

  /* --------------------------------------------- the program itself */

  function menuText() {
    return (
      "\n===== BOOKSHOP MANAGEMENT SYSTEM =====\n" +
      "  1. Add Book\n" +
      "  2. Delete Book\n" +
      "  3. Display Catalogue\n" +
      "  4. Search Book\n" +
      "  5. Update Book\n" +
      "  6. Sell Book\n" +
      "  7. Cumulative Sales\n" +
      "  8. Reset Sales\n" +
      "  9. Exit\n" +
      "======================================\n"
    );
  }

  function askPositiveFloat(prompt) {
    return (function* () {
      for (;;) {
        var v = yield { type: "float", prompt: prompt };
        if (!isNaN(v) && v > 0) return v;
        prompt = "Invalid value. Enter a positive number.\n" + prompt;
      }
    })();
  }

  function askPositiveInt(prompt) {
    return (function* () {
      for (;;) {
        var v = yield { type: "int", prompt: prompt };
        if (!isNaN(v) && v > 0) return v;
        prompt = "Invalid value. Enter a positive whole number.\n" + prompt;
      }
    })();
  }

  function* addBook() {
    var again = "n";
    do {
      if (state.bookcounter >= MAX_BOOKS) {
        write("Inventory is full. Cannot add more books.\n");
        return;
      }
      var id = yield { type: "int", prompt: "Enter Book ID: " };
      while (isNaN(id)) {
        id = yield { type: "int", prompt: "Invalid input. Please enter a numeric ID: " };
      }
      if (findBook(id) !== -1) {
        write("A book with ID " + id + " already exists.\n");
      } else {
        var title = (yield { type: "line", prompt: "Enter Title: " }) || "";
        var author = (yield { type: "line", prompt: "Enter Author: " }) || "";
        var genre = (yield { type: "line", prompt: "Enter Genre: " }) || "";
        var price = yield* askPositiveFloat("Enter Price: ");
        var qty = yield* askPositiveInt("Enter Quantity: ");

        state.books[state.bookcounter] = {
          Book_id: id,
          Title: title,
          Author: author,
          genre: genre,
          Price: price,
          Quantity: qty
        };
        state.bookcounter = state.books.length;
        saveState();
        write("New entry made successfully.\n");
      }
      again = yield {
        type: "char",
        prompt: "Do you want to add another book? (y/n): ",
        actions: "yn"
      };
      if (again === "") again = "n";
    } while (again === "y" || again === "Y");
  }

  function* deleteBook() {
    var again = "n";
    do {
      var id = yield { type: "int", prompt: "Enter the Book ID to delete: " };
      while (isNaN(id)) {
        id = yield { type: "int", prompt: "Invalid input. Please enter a numeric ID: " };
      }
      var i = findBook(id);
      if (i === -1) {
        write("Book does not exist.\n");
      } else {
        var j;
        for (j = i; j < state.bookcounter - 1; j++) {
          state.books[j] = state.books[j + 1];
        }
        state.books.pop();
        state.bookcounter = state.books.length;
        saveState();
        write("Book deleted successfully.\n");
      }
      again = yield {
        type: "char",
        prompt: "Do you want to delete another book? (y/n): ",
        actions: "yn"
      };
      if (again === "") again = "n";
    } while (again === "y" || again === "Y");
  }

  function catalog() {
    if (state.bookcounter === 0) {
      write("The catalogue is empty.\n");
      return;
    }
    write("\n--- Catalogue (" + state.bookcounter + " book(s)) ---\n");
    for (var i = 0; i < state.bookcounter; i++) {
      printBook(state.books[i]);
    }
    write("-------------------------------\n");
  }

  function* search() {
    var id = yield { type: "int", prompt: "Enter the Book ID to search: " };
    while (isNaN(id)) {
      id = yield { type: "int", prompt: "Invalid input. Please enter a numeric ID: " };
    }
    var i = findBook(id);
    if (i === -1) {
      write("Book does not exist.\n");
      return;
    }
    write("Book found:\n");
    printBook(state.books[i]);
  }

  function* updateBook() {
    var id = yield { type: "int", prompt: "Enter the Book ID to update: " };
    while (isNaN(id)) {
      id = yield { type: "int", prompt: "Invalid input. Please enter a numeric ID: " };
    }
    var i = findBook(id);
    if (i === -1) {
      write("Book does not exist.\n");
      return;
    }
    write("What do you want to update?\n  1. Price\n  2. Quantity\n");
    var choice = yield { type: "int", prompt: "Enter choice: ", actions: "update" };
    while (isNaN(choice)) {
      choice = yield { type: "int", prompt: "Invalid input. Please enter 1 or 2: ", actions: "update" };
    }
    if (choice === 1) {
      state.books[i].Price = yield* askPositiveFloat("Enter new Price: ");
    } else if (choice === 2) {
      state.books[i].Quantity = yield* askPositiveInt("Enter new Quantity: ");
    } else {
      write("Invalid choice.\n");
      return;
    }
    saveState();
    write("Book updated successfully.\n");
  }

  function* sell() {
    var id = yield { type: "int", prompt: "Enter the Book ID to sell: " };
    while (isNaN(id)) {
      id = yield { type: "int", prompt: "Invalid input. Please enter a numeric ID: " };
    }
    var i = findBook(id);
    if (i === -1) {
      write("Book does not exist.\n");
      return;
    }
    var qty = yield { type: "int", prompt: "Enter quantity to sell: " };
    while (isNaN(qty)) {
      qty = yield { type: "int", prompt: "Invalid input. Please enter a numeric quantity: " };
    }
    if (qty <= 0) {
      write("Invalid quantity.\n");
      return;
    }
    if (qty > state.books[i].Quantity) {
      write("Not enough stock. Available: " + state.books[i].Quantity + "\n");
      return;
    }
    state.books[i].Quantity -= qty;
    saveState();

    var total = state.books[i].Price * qty;
    write("Total price of this purchase: Rs. " + total.toFixed(2) + "\n");
    state.totalSales += total;
    saveState();
  }

  function cumulativeSales() {
    write("Cumulative sales so far: Rs. " + state.totalSales.toFixed(2) + "\n");
  }

  function* resetSales() {
    var confirm = yield {
      type: "char",
      prompt: "Reset the cumulative sales total? (y/n): ",
      actions: "yn"
    };
    if (confirm === "y" || confirm === "Y") {
      state.totalSales = 0;
      saveState();
      write("Cumulative sales reset to 0.00.\n");
    } else {
      write("Reset cancelled.\n");
    }
  }

  function* program() {
    loadState();
    write("Bookshop Management System - running in your browser.\n");
    write("The inventory and sales total are kept in this browser only.\n\n");

    var option = 0;
    do {
      write(menuText());
      option = yield { type: "int", prompt: "Enter your choice: ", actions: "menu" };
      if (isNaN(option)) {
        write("Invalid input. Please enter a number.\n");
        option = 0;
        continue;
      }
      switch (option) {
        case 1: yield* addBook(); break;
        case 2: yield* deleteBook(); break;
        case 3: catalog(); break;
        case 4: yield* search(); break;
        case 5: yield* updateBook(); break;
        case 6: yield* sell(); break;
        case 7: cumulativeSales(); break;
        case 8: yield* resetSales(); break;
        case 9: write("Exiting. Goodbye!\n"); break;
        default: write("Invalid option. Please choose 1-9.\n");
      }
    } while (option !== 9);
  }

  /* ------------------------------------------------------- the driver */

  var gen = null;
  var pending = null;
  var finished = false;

  function renderQuick(req) {
    quickEl.textContent = "";
    var a = req.actions;
    if (!a) return;

    var items = [];
    var label = "";
    if (a === "menu") {
      label = "Menu:";
      for (var i = 1; i <= 9; i++) items.push(String(i));
    } else if (a === "yn") {
      label = "Answer:";
      items = ["y", "n"];
    } else if (a === "update") {
      label = "Choose:";
      items = ["1", "2"];
    }
    if (!items.length) return;

    var lbl = document.createElement("span");
    lbl.className = "label";
    lbl.textContent = label;
    quickEl.appendChild(lbl);

    items.forEach(function (v) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = v;
      b.addEventListener("click", function () {
        if (!pending) return;
        input.value = v;
        submit();
      });
      quickEl.appendChild(b);
    });
  }

  function ask(req) {
    return new Promise(function (resolve) {
      renderQuick(req);
      write(req.prompt);
      input.value = "";
      input.disabled = false;
      sendBtn.disabled = false;
      pending = { req: req, resolve: resolve };
      input.focus();
    });
  }

  function submit() {
    if (!pending || finished) return;
    var raw = input.value;
    var req = pending.req;
    var value;

    if (req.type === "int") value = parseIntLike(raw);
    else if (req.type === "float") value = parseFloatLike(raw);
    else if (req.type === "char") value = parseChar(raw);
    else value = raw;

    write(raw + "\n");

    var p = pending;
    pending = null;
    input.value = "";
    input.disabled = true;
    sendBtn.disabled = true;
    quickEl.textContent = "";
    p.resolve(value);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    submit();
  });

  function resume(value) {
    var r = gen.next(value);
    if (r.done) {
      onFinished();
      return;
    }
    ask(r.value).then(resume);
  }

  function onFinished() {
    finished = true;
    input.disabled = true;
    sendBtn.disabled = true;
    quickEl.textContent = "";
    write("\n- program ended. Data is stored in this browser. -\n");

    var b = document.createElement("button");
    b.type = "button";
    b.textContent = "Run again";
    b.addEventListener("click", start);
    quickEl.appendChild(b);
  }

  function start() {
    screenEl.textContent = "";
    finished = false;
    pending = null;
    gen = program();
    resume(undefined);
  }

  /* ------------------------------------------------------- side panel */

  var resetArmed = false;
  resetBtn.addEventListener("click", function () {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = "Click again to confirm";
      setTimeout(function () {
        resetArmed = false;
        resetBtn.textContent = "Clear saved data";
      }, 4000);
      return;
    }
    resetArmed = false;
    resetBtn.textContent = "Clear saved data";
    try {
      localStorage.removeItem(STORE_KEY);
    } catch (e) {
      /* ignore */
    }
    state.books = [];
    state.bookcounter = 0;
    state.totalSales = 0;
    updateStats();
    write("[saved data cleared - starting fresh]\n");
  });

  /* ----------------------------------------------------------- tabs */

  var tabButtons = Array.prototype.slice.call(document.querySelectorAll(".tabs button"));
  var views = {
    run: document.getElementById("view-run"),
    source: document.getElementById("view-source")
  };

  tabButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var view = btn.getAttribute("data-view");
      tabButtons.forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      Object.keys(views).forEach(function (k) {
        views[k].hidden = k !== view;
      });
    });
  });

  /* ----------------------------------------------------------- go */

  updateStats();
  start();
})();
