package bench

import (
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"testing"
)

type Product struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	PricePence  int      `json:"price_pence"`
	Currency    string   `json:"currency"`
	Revision    int      `json:"revision"`
	Summary     string   `json:"summary"`
	ImageURL    string   `json:"image_url"`
	Badges      []string `json:"badges"`
	StockLabel  string   `json:"stock_label"`
	Breadcrumbs []string `json:"breadcrumbs"`
}
type Env struct {
	Schema  int               `json:"schema"`
	Context map[string]string `json:"context"`
	Kind    string            `json:"kind"`
	Product *Product          `json:"product"`
}

// A card padded to about 1,000 bytes, the example record's invented card size.
func card() []byte {
	e := Env{Schema: 1, Context: map[string]string{"shop": "north", "id": "P7", "locale": "en-GB", "currency": "GBP"}, Kind: "product",
		Product: &Product{ID: "P7", Name: "Blue mug", PricePence: 2000, Currency: "GBP", Revision: 1,
			Summary:     strings.Repeat("A stoneware mug with a deep blue glaze. ", 15),
			ImageURL:    "https://images.example/north/P7/blue-mug-640.jpg",
			Badges:      []string{"bestseller", "dishwasher-safe"},
			StockLabel:  "In stock",
			Breadcrumbs: []string{"Kitchen", "Mugs and cups", "Mugs"}}}
	b, _ := json.Marshal(e)
	return b
}

func TestSize(t *testing.T) { t.Logf("card bytes %d", len(card())) }

func BenchmarkLocalMapHit(b *testing.B) {
	var mu sync.RWMutex
	m := map[string]*Env{}
	for i := 0; i < 50000; i++ {
		m[fmt.Sprintf("product:v1:north:P%d:en-GB:GBP", i)] = &Env{}
	}
	k := "product:v1:north:P7:en-GB:GBP"
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		mu.RLock()
		_ = m[k]
		mu.RUnlock()
	}
}

func BenchmarkDecodeCard(b *testing.B) {
	raw := card()
	for i := 0; i < b.N; i++ {
		var e Env
		if err := json.Unmarshal(raw, &e); err != nil {
			b.Fatal(err)
		}
	}
}

func BenchmarkLocalMapHitParallel(b *testing.B) {
	var mu sync.RWMutex
	m := map[string]*Env{}
	for i := 0; i < 50000; i++ {
		m[fmt.Sprintf("product:v1:north:P%d:en-GB:GBP", i)] = &Env{}
	}
	k := "product:v1:north:P7:en-GB:GBP"
	b.ResetTimer()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			mu.RLock()
			_ = m[k]
			mu.RUnlock()
		}
	})
}
