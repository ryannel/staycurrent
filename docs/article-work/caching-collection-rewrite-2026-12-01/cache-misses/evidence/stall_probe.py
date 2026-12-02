"""Probe: does asyncio.timeout bound an async psycopg read from a stopped PostgreSQL?
Starts its own disposable PostgreSQL on port 55421 and stops only that server's processes."""
import asyncio, os, signal, subprocess, time
import psycopg

d = "/var/tmp/fill-trio-lab/pgtest"
B = "/usr/lib/postgresql/16/bin"
subprocess.run(["rm", "-rf", d]); os.makedirs(d)
subprocess.run([f"{B}/initdb", "-D", f"{d}/pg", "-U", "lab", "--auth=trust", "--no-sync", "-E", "UTF8"],
               check=True, stdout=subprocess.DEVNULL)
subprocess.run([f"{B}/pg_ctl", "-D", f"{d}/pg", "-o", f"-p 55421 -k {d} -c listen_addresses=''", "-w",
                "-l", f"{d}/log", "start"], check=True, stdout=subprocess.DEVNULL)
dsn = f"host={d} port=55421 user=lab dbname=postgres"


async def main():
    conn = await psycopg.AsyncConnection.connect(dsn, autocommit=True)
    pm = int(open(f"{d}/pg/postmaster.pid").readline())
    pids = [pm] + [int(x) for x in subprocess.run(["pgrep", "-P", str(pm)], capture_output=True,
                                                  text=True).stdout.split()]
    for p in pids:
        os.kill(p, signal.SIGSTOP)
    started = time.monotonic()
    try:
        async with asyncio.timeout(0.05):
            await conn.execute("select 1")
    except BaseException as e:
        print(type(e).__name__, str(e)[:80])
    print("took ms", round((time.monotonic() - started) * 1000, 1))
    for p in pids:
        os.kill(p, signal.SIGCONT)
    try:
        await conn.close()
    except Exception as e:
        print("close", e)

try:
    asyncio.run(main())
finally:
    subprocess.run([f"{B}/pg_ctl", "-D", f"{d}/pg", "-m", "immediate", "stop"], stdout=subprocess.DEVNULL)
    subprocess.run(["rm", "-rf", d])
