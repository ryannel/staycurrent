"""Which numbers follow PostgreSQL's commit order for one product row?

Runs one schedule on a disposable PostgreSQL (127.0.0.1:55404, database vf_lab, which it
creates and drops): transaction T2 starts first and writes the spoon, T1 then changes the
mug and commits, and T2 renames the mug after it. Records the mug's xmin (the id of the
transaction that wrote the row version) and a revision column bumped by each UPDATE.

    python pg_lab.py --json results/pg-lab.json
"""
import argparse
import json
import threading
import time

import psycopg

DSN = "host=127.0.0.1 port=55404 user=postgres"
LOG = []


def note(who, what, reply):
    LOG.append({"who": who, "step": what, "reply": reply})
    print(who, "|", what, "|", reply)
    return reply


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", required=True)
    a = ap.parse_args()
    with psycopg.connect(DSN + " dbname=postgres", autocommit=True) as admin:
        assert admin.info.port == 55404
        admin.execute("DROP DATABASE IF EXISTS vf_lab")
        admin.execute("CREATE DATABASE vf_lab")
        version = admin.execute("SHOW server_version").fetchone()[0]
    db = DSN + " dbname=vf_lab"
    with psycopg.connect(db, autocommit=True) as c:
        c.execute("""CREATE TABLE products (
            shop text, product text, name text, price numeric(8,2),
            revision bigint NOT NULL DEFAULT 1, PRIMARY KEY (shop, product))""")
        c.execute("""INSERT INTO products VALUES
            ('north', 'mug', 'Blue mug', 20.00, 1), ('north', 'spoon', 'Spoon', 4.00, 1)""")
        mug = lambda: c.execute("SELECT xmin::text, name, price::text, revision FROM products WHERE shop='north' AND product='mug'").fetchone()
        note("check", "mug: xmin, name, price, revision", mug())

        t2 = psycopg.connect(db)
        t1 = psycopg.connect(db)
        note("T2", "BEGIN; UPDATE spoon", t2.execute("UPDATE products SET price = 4.50 WHERE shop='north' AND product='spoon'").rowcount)
        x2 = note("T2", "pg_current_xact_id()", t2.execute("SELECT pg_current_xact_id()::text").fetchone()[0])
        note("T1", "BEGIN; UPDATE mug to 22, revision + 1 RETURNING revision",
             t1.execute("UPDATE products SET price = 22.00, revision = revision + 1 WHERE shop='north' AND product='mug' RETURNING revision").fetchone()[0])
        x1 = note("T1", "pg_current_xact_id()", t1.execute("SELECT pg_current_xact_id()::text").fetchone()[0])

        # T2 now changes the mug too; it must wait for T1's row lock.
        result = {}
        def t2_mug():
            start = time.monotonic()
            result["rev"] = t2.execute("UPDATE products SET name = 'Blue mug, 350 ml', revision = revision + 1 WHERE shop='north' AND product='mug' RETURNING revision").fetchone()[0]
            result["waited_s"] = round(time.monotonic() - start, 2)
        th = threading.Thread(target=t2_mug)
        th.start()
        time.sleep(0.5)
        note("T2", "UPDATE mug name (sent; still waiting?)", th.is_alive())
        t1.commit()
        note("T1", "COMMIT", "ok")
        note("check", "mug after T1 commits", mug())
        th.join(5)
        note("T2", "UPDATE mug returns revision; seconds waited", result)
        t2.commit()
        note("T2", "COMMIT", "ok")
        final = note("check", "mug after T2 commits", mug())
        t1.close(); t2.close()

        # The card's read returns its revision in the same statement as its data.
        row = c.execute("SELECT name, price::text, revision FROM products WHERE shop='north' AND product='mug'").fetchone()
        note("fill", "read the card and its revision together", row)

    with psycopg.connect(DSN + " dbname=postgres", autocommit=True) as admin:
        admin.execute("DROP DATABASE vf_lab")
    summary = {"T2 xid (began first)": x2, "T1 xid": x1,
               "mug xmin after T1 commit then T2 commit": [x1, final[0]],
               "revision after T1 commit then T2 commit": [2, final[3]]}
    print(summary)
    with open(a.json, "w") as fh:
        json.dump({"postgresql": version, "date": time.strftime("%Y-%m-%d"),
                   "summary": summary, "steps": LOG}, fh, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
