# The nightly export (each of 50,000 cards read once, at 5,000 a second) against the shop's
# own cache with room for every card: the example's model (Zipf exponent 1, 20,000 requests
# a second, 30 s insertion expiry, Poisson arrivals). A card is resident with probability
# lam*T/(1+lam*T), so the export misses, and fills, the others. Calculated, not simulated.
N, RATE, T, CARD = 50000, 20000, 30.0, 1172
H = sum(1 / k for k in range(1, N + 1))
lam = [RATE / (k * H) for k in range(1, N + 1)]
resident = sum(l * T / (1 + l * T) for l in lam)
fills = N - resident
base_fills = sum(l / (1 + l * T) for l in lam)
print(f"resident before the export: {resident:,.0f} cards, {resident * CARD / 2**20:.1f} MiB")
print(f"export fills (cards not resident when read): {fills:,.0f}, about {fills / 10:,.0f} a second for 10 s")
print(f"customer fills: {base_fills:,.0f} a second; with the export: {base_fills + fills / 10:,.0f} a second against the 2,000 allowance")
print(f"most cards resident during the export: {N:,} ({N * CARD / 2**20:.1f} MiB), under a 64 MiB maxmemory, so nothing is evicted")
# Work saved per KiB, and the room a 24,664-byte list shares with tail cards.
lst, p7, tail = 400 * 0.150, 250.7 * (250.7 * T / (1 + 250.7 * T)) * 0.017, lam[39999] * (lam[39999] * T / (1 + lam[39999] * T)) * 0.017
print(f"list saves {lst:.1f} s/s in 24,664 B: {lst / (24664 / 1024):.2f} s per KiB")
print(f"P7 saves {p7:.2f} s/s in {CARD} B: {p7 / (CARD / 1024):.2f} s per KiB")
print(f"card 40,000 saves {tail * 1000:.2f} ms/s; 21 such cards {21 * tail * 1000:.1f} ms/s in {21 * CARD:,} B")
print(f"card-fill allowance in database time: 2,000 x 17 ms = {2000 * 0.017:.0f} s of database time a second")
