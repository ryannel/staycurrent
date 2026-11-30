// Race lab: delete-then-commit, commit-then-delete, commit-then-crash, and
// commit-then-delete when the key has just expired. Disposable local Redis and
// PostgreSQL. Fill = one statement reading price and revision, then pg_sleep
// for the rest of the modelled fill time (snapshot taken at statement start).
package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"math/rand"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

const key = "product:v1:north:P7:en-GB:GBP"

type card struct {
	Price    int `json:"price_pence"`
	Revision int `json:"revision"`
}

func main() {
	rate := flag.Float64("rate", 250, "requests per second")
	fillMs := flag.Int("fill", 20, "modelled fill ms")
	gapMs := flag.Int("gap", 40, "delete-to-commit gap ms in delete-first")
	trials := flag.Int("trials", 50, "trials per scenario")
	flag.Parse()
	ctx := context.Background()
	rdb := redis.NewClient(&redis.Options{Network: "unix", Addr: "/var/tmp/sc-redis/r.sock"})
	pool, err := pgxpool.New(ctx, "host=/var/tmp/sc-pglab port=55432 user=postgres dbname=postgres pool_max_conns=50")
	if err != nil {
		panic(err)
	}
	fill := func() {
		var c card
		err := pool.QueryRow(ctx, "select price_pence, revision from products, pg_sleep($1) where id='P7'", float64(*fillMs)/1000).Scan(&c.Price, &c.Revision)
		if err != nil {
			return
		}
		b, _ := json.Marshal(c)
		rdb.Set(ctx, key, b, 30*time.Second)
	}
	read := func() {
		if _, err := rdb.Get(ctx, key).Result(); err == redis.Nil {
			fill()
		}
	}
	commit := func() {
		pool.Exec(ctx, "update products set revision=revision+1, price_pence=case when price_pence=2000 then 2200 else 2000 end where id='P7'")
	}
	warm := func() {
		var c card
		pool.QueryRow(ctx, "select price_pence, revision from products where id='P7'").Scan(&c.Price, &c.Revision)
		b, _ := json.Marshal(c)
		rdb.Set(ctx, key, b, 30*time.Second)
	}
	scenarios := map[string]func(){
		"delete-then-commit": func() { rdb.Del(ctx, key); time.Sleep(time.Duration(*gapMs) * time.Millisecond); commit() },
		"commit-then-delete": func() { commit(); rdb.Del(ctx, key) },
		"commit-then-crash":  func() { commit() },
		"expired-then-commit-then-delete": func() {
			rdb.Del(ctx, key) // models expiry 10 ms before the write
			time.Sleep(10 * time.Millisecond)
			commit()
			rdb.Del(ctx, key)
		},
	}
	for _, name := range []string{"delete-then-commit", "commit-then-delete", "commit-then-crash", "expired-then-commit-then-delete"} {
		stale, ttlSum := 0, 0.0
		for t := 0; t < *trials; t++ {
			warm()
			stop := make(chan struct{})
			var wg sync.WaitGroup
			wg.Add(1)
			go func() { // Poisson arrivals
				defer wg.Done()
				for {
					select {
					case <-stop:
						return
					case <-time.After(time.Duration(rand.ExpFloat64() / *rate * float64(time.Second))):
						wg.Add(1)
						go func() { defer wg.Done(); read() }()
					}
				}
			}()
			time.Sleep(100 * time.Millisecond)
			scenarios[name]()
			time.Sleep(300 * time.Millisecond)
			close(stop)
			wg.Wait()
			var src int
			pool.QueryRow(ctx, "select revision from products where id='P7'").Scan(&src)
			v, err := rdb.Get(ctx, key).Bytes()
			if err == nil {
				var c card
				json.Unmarshal(v, &c)
				if c.Revision < src {
					stale++
					ttlSum += rdb.PTTL(ctx, key).Val().Seconds()
				}
			}
		}
		avg := 0.0
		if stale > 0 {
			avg = ttlSum / float64(stale)
		}
		fmt.Printf("%-34s stale after 0.3 s: %d/%d trials; mean remaining TTL of stale entries %.1f s\n", name, stale, *trials, avg)
	}
}
