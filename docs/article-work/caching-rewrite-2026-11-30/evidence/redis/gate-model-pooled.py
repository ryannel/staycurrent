exec(open("gate-model.py").read().split("print(\"rate")[0])
def erlang_b(c, a):
    b = 1.0
    for k in range(1, c + 1): b = a * b / (k + a * b)
    return b
print("Erlang B, 2 slots, 1.2 offered:", round(erlang_b(2, 1.2), 3))
print("Erlang B, 40 slots, 24 offered:", round(erlang_b(40, 24), 4))
print("sim 40 shared slots at 1,200/s, no wait:", round(sim(1200, 40, 0, 0, n=400000)[0], 4))
print("sim 40 shared slots at 1,200/s, 20 places 50 ms:", round(sim(1200, 40, 20, 0.05, n=400000)[0], 4))
