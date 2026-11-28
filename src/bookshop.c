/*
 * bookshop.c
 * ---------------------------------------------------------------------------
 * Bookshop Management System
 *
 * A menu-driven console application that keeps a bookshop inventory, makes
 * sales with stock validation and billing, and reports the cumulative value
 * of all sales.  Records are stored in a binary file so the data survives
 * between runs.
 *
 * CS-115 Computer Programming - Complex Engineering Problem (CEP)
 * Department of Computer & Information Systems Engineering
 *
 * Build:   gcc -std=c99 -Wall -Wextra -O2 bookshop.c -o bookshop
 * Run:     ./bookshop
 *
 * Data files created in the working directory:
 *   books.dat   the inventory (array of struct Book, binary)
 *   saves.dat   the accumulated sales total (one float, binary)
 * ---------------------------------------------------------------------------
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_BOOKS 50   /* maximum number of records in the inventory      */
#define MAX_STR   100  /* size of the Title / Author / genre text fields  */

#define BOOKS_FILE "books.dat"
#define SALES_FILE "saves.dat"

/* ------------------------------------------------------------------------- */
/* Data model                                                                */
/* ------------------------------------------------------------------------- */

struct Book {
    int   Book_id;          /* unique book identification number          */
    char  Title[MAX_STR];   /* title of the book                          */
    char  Author[MAX_STR];  /* name of the author                         */
    char  genre[MAX_STR];   /* genre or category of the book              */
    float Price;            /* price of one copy in rupees                */
    int   Quantity;         /* number of copies currently in stock        */
};

/* The inventory and the running sales total are global because they are
 * shared by several functions and must survive between menu selections. */
static struct Book books[MAX_BOOKS];
static int         bookcounter = 0;
static float       totalSales  = 0.0f;

/* ------------------------------------------------------------------------- */
/* Input helpers                                                             */
/* ------------------------------------------------------------------------- */

/* Discard everything left on the current input line, up to the newline. */
static void clear_input(void) {
    int c;
    while ((c = getchar()) != '\n' && c != EOF) {
        /* discard */
    }
}

/* Read a whole line of text (spaces allowed), at most 99 characters. */
static void read_line(char *buf) {
    if (scanf(" %99[^\n]", buf) != 1) {
        buf[0] = '\0';
        clear_input();
    }
}

/* Ask again until a strictly positive float is entered. */
static float read_positive_float(const char *prompt) {
    float value;
    for (;;) {
        printf("%s", prompt);
        if (scanf("%f", &value) == 1 && value > 0.0f) {
            return value;
        }
        clear_input();
        printf("Invalid value. Enter a positive number.\n");
    }
}

/* Ask again until a strictly positive integer is entered. */
static int read_positive_int(const char *prompt) {
    int value;
    for (;;) {
        printf("%s", prompt);
        if (scanf("%d", &value) == 1 && value > 0) {
            return value;
        }
        clear_input();
        printf("Invalid value. Enter a positive whole number.\n");
    }
}

/* ------------------------------------------------------------------------- */
/* Persistent storage                                                        */
/* ------------------------------------------------------------------------- */

/* Create the data files if they do not exist, without disturbing content. */
static void Initializefile(void) {
    FILE *fp;
    long  size;

    fp = fopen(BOOKS_FILE, "ab");   /* inventory: create empty if missing */
    if (fp != NULL) {
        fclose(fp);
    }

    fp = fopen(SALES_FILE, "ab");   /* sales total: create if missing      */
    if (fp == NULL) {
        return;
    }
    fseek(fp, 0, SEEK_END);
    size = ftell(fp);
    fclose(fp);

    if (size < (long)sizeof(float)) {   /* give it one float = 0.00 */
        float zero = 0.0f;
        fp = fopen(SALES_FILE, "wb");
        if (fp != NULL) {
            fwrite(&zero, sizeof zero, 1, fp);
            fclose(fp);
        }
    }
}

/* Load every saved book record from books.dat into the array. */
static void Loadfile(void) {
    FILE *fp;
    struct Book temp;

    bookcounter = 0;
    fp = fopen(BOOKS_FILE, "rb");
    if (fp == NULL) {
        return;
    }
    while (bookcounter < MAX_BOOKS && fread(&temp, sizeof temp, 1, fp) == 1) {
        books[bookcounter] = temp;
        bookcounter++;
    }
    fclose(fp);
}

/* Rewrite books.dat with the current contents of the array. */
static void Savefile(void) {
    FILE *fp = fopen(BOOKS_FILE, "wb");
    if (fp == NULL) {
        printf("Error: could not save the inventory.\n");
        return;
    }
    if (bookcounter > 0) {
        fwrite(books, sizeof(struct Book), (size_t)bookcounter, fp);
    }
    fclose(fp);
}

/* Read the accumulated sales total from saves.dat. */
static void loadSales(void) {
    FILE *fp = fopen(SALES_FILE, "rb");
    totalSales = 0.0f;
    if (fp == NULL) {
        return;
    }
    if (fread(&totalSales, sizeof totalSales, 1, fp) != 1) {
        totalSales = 0.0f;
    }
    fclose(fp);
}

/* Write the accumulated sales total to saves.dat. */
static void saveSales(void) {
    FILE *fp = fopen(SALES_FILE, "wb");
    if (fp == NULL) {
        printf("Error: could not save the sales total.\n");
        return;
    }
    fwrite(&totalSales, sizeof totalSales, 1, fp);
    fclose(fp);
}

/* ------------------------------------------------------------------------- */
/* Record helpers                                                           */
/* ------------------------------------------------------------------------- */

/* Return the index of the book with the given ID, or -1 if not present. */
static int find_book(int id) {
    int i;
    for (i = 0; i < bookcounter; i++) {
        if (books[i].Book_id == id) {
            return i;
        }
    }
    return -1;
}

/* Print one record in a compact single line. */
static void print_book(const struct Book *b) {
    printf("  ID: %-5d  %-28s  by %-22s  [%s]\n",
           b->Book_id, b->Title, b->Author, b->genre);
    printf("            Price: Rs. %-9.2f  Quantity: %d\n", b->Price, b->Quantity);
}

/* ------------------------------------------------------------------------- */
/* Menu operations                                                          */
/* ------------------------------------------------------------------------- */

/* 1. Read and validate a new book record and append it to the inventory. */
static void Add_book(void) {
    char again = 'n';

    do {
        int id;
        if (bookcounter >= MAX_BOOKS) {
            printf("Inventory is full. Cannot add more books.\n");
            return;
        }

        printf("Enter Book ID: ");
        while (scanf("%d", &id) != 1) {
            clear_input();
            printf("Invalid input. Please enter a numeric ID: ");
        }

        if (find_book(id) != -1) {
            printf("A book with ID %d already exists.\n", id);
        } else {
            struct Book b;
            b.Book_id = id;
            printf("Enter Title: ");
            read_line(b.Title);
            printf("Enter Author: ");
            read_line(b.Author);
            printf("Enter Genre: ");
            read_line(b.genre);
            b.Price    = read_positive_float("Enter Price: ");
            b.Quantity = read_positive_int("Enter Quantity: ");

            books[bookcounter] = b;
            bookcounter++;
            Savefile();
            printf("New entry made successfully.\n");
        }

        printf("Do you want to add another book? (y/n): ");
        if (scanf(" %c", &again) != 1) {
            again = 'n';
        }
        clear_input();
    } while (again == 'y' || again == 'Y');
}

/* 2. Find a book by ID, remove it and close the gap in the array. */
static void Delete_book(void) {
    char again = 'n';

    do {
        int id, i, j;
        printf("Enter the Book ID to delete: ");
        while (scanf("%d", &id) != 1) {
            clear_input();
            printf("Invalid input. Please enter a numeric ID: ");
        }

        i = find_book(id);
        if (i == -1) {
            printf("Book does not exist.\n");
        } else {
            for (j = i; j < bookcounter - 1; j++) {
                books[j] = books[j + 1];
            }
            bookcounter--;
            Savefile();
            printf("Book deleted successfully.\n");
        }

        printf("Do you want to delete another book? (y/n): ");
        if (scanf(" %c", &again) != 1) {
            again = 'n';
        }
        clear_input();
    } while (again == 'y' || again == 'Y');
}

/* 3. Display every book currently stored in the inventory. */
static void Catalog(void) {
    int i;
    if (bookcounter == 0) {
        printf("The catalogue is empty.\n");
        return;
    }
    printf("\n--- Catalogue (%d book(s)) ---\n", bookcounter);
    for (i = 0; i < bookcounter; i++) {
        print_book(&books[i]);
    }
    printf("-------------------------------\n");
}

/* 4. Find a book by ID and display its complete record. */
static void Search(void) {
    int id, i;
    printf("Enter the Book ID to search: ");
    while (scanf("%d", &id) != 1) {
        clear_input();
        printf("Invalid input. Please enter a numeric ID: ");
    }

    i = find_book(id);
    if (i == -1) {
        printf("Book does not exist.\n");
        return;
    }
    printf("Book found:\n");
    print_book(&books[i]);
}

/* 5. Change the price or the quantity of an existing book. */
static void update(void) {
    int id, i, choice;
    printf("Enter the Book ID to update: ");
    while (scanf("%d", &id) != 1) {
        clear_input();
        printf("Invalid input. Please enter a numeric ID: ");
    }

    i = find_book(id);
    if (i == -1) {
        printf("Book does not exist.\n");
        return;
    }

    printf("What do you want to update?\n");
    printf("  1. Price\n");
    printf("  2. Quantity\n");
    printf("Enter choice: ");
    while (scanf("%d", &choice) != 1) {
        clear_input();
        printf("Invalid input. Please enter 1 or 2: ");
    }

    if (choice == 1) {
        books[i].Price = read_positive_float("Enter new Price: ");
    } else if (choice == 2) {
        books[i].Quantity = read_positive_int("Enter new Quantity: ");
    } else {
        printf("Invalid choice.\n");
        return;
    }
    Savefile();
    printf("Book updated successfully.\n");
}

/* 6. Validate a sale against stock, reduce stock and bill the customer. */
static void sell(void) {
    int id, qty, i;
    float total;

    printf("Enter the Book ID to sell: ");
    while (scanf("%d", &id) != 1) {
        clear_input();
        printf("Invalid input. Please enter a numeric ID: ");
    }

    i = find_book(id);
    if (i == -1) {
        printf("Book does not exist.\n");
        return;
    }

    printf("Enter quantity to sell: ");
    while (scanf("%d", &qty) != 1) {
        clear_input();
        printf("Invalid input. Please enter a numeric quantity: ");
    }

    if (qty <= 0) {
        printf("Invalid quantity.\n");
        return;
    }
    if (qty > books[i].Quantity) {
        printf("Not enough stock. Available: %d\n", books[i].Quantity);
        return;
    }

    books[i].Quantity -= qty;
    Savefile();

    total = books[i].Price * (float)qty;
    printf("Total price of this purchase: Rs. %.2f\n", total);
    totalSales += total;
    saveSales();
}

/* 7. Display the accumulated value of all sales. */
static void cumulativeSales(void) {
    printf("Cumulative sales so far: Rs. %.2f\n", totalSales);
}

/* 8. Reset the accumulated sales total to zero after confirmation. */
static void resetSales(void) {
    char confirm;
    printf("Reset the cumulative sales total? (y/n): ");
    if (scanf(" %c", &confirm) != 1) {
        confirm = 'n';
    }
    clear_input();
    if (confirm == 'y' || confirm == 'Y') {
        totalSales = 0.0f;
        saveSales();
        printf("Cumulative sales reset to 0.00.\n");
    } else {
        printf("Reset cancelled.\n");
    }
}

/* ------------------------------------------------------------------------- */
/* Main menu                                                                 */
/* ------------------------------------------------------------------------- */

static void show_menu(void) {
    printf("\n===== BOOKSHOP MANAGEMENT SYSTEM =====\n");
    printf("  1. Add Book\n");
    printf("  2. Delete Book\n");
    printf("  3. Display Catalogue\n");
    printf("  4. Search Book\n");
    printf("  5. Update Book\n");
    printf("  6. Sell Book\n");
    printf("  7. Cumulative Sales\n");
    printf("  8. Reset Sales\n");
    printf("  9. Exit\n");
    printf("======================================\n");
}

int main(void) {
    int option = 0;

    Initializefile();
    Loadfile();
    loadSales();

    do {
        show_menu();
        printf("Enter your choice: ");
        if (scanf("%d", &option) != 1) {
            printf("Invalid input. Please enter a number.\n");
            clear_input();
            option = 0;
            continue;
        }

        switch (option) {
            case 1: Add_book();          break;
            case 2: Delete_book();       break;
            case 3: Catalog();           break;
            case 4: Search();            break;
            case 5: update();            break;
            case 6: sell();              break;
            case 7: cumulativeSales();   break;
            case 8: resetSales();        break;
            case 9: printf("Exiting. Goodbye!\n"); break;
            default: printf("Invalid option. Please choose 1-9.\n");
        }
    } while (option != 9);

    return 0;
}
