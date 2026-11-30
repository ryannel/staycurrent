package bench
import ("encoding/json";"sync";"testing";"fmt")
type Product struct{ID string `json:"id"`;Name string `json:"name"`;PricePence int `json:"price_pence"`;Currency string `json:"currency"`;Revision int `json:"revision"`}
type Ctx struct{Shop,ID,Locale,Currency string}
type Env struct{Schema int `json:"schema"`;Context map[string]string `json:"context"`;Kind string `json:"kind"`;Product *Product `json:"product"`}
var raw=[]byte(`{"schema":1,"context":{"shop":"north","id":"P7","locale":"en-GB","currency":"GBP"},"kind":"product","product":{"id":"P7","name":"Blue mug","price_pence":2000,"currency":"GBP","revision":1}}`)
func BenchmarkLocalMapHit(b *testing.B){ var mu sync.RWMutex; m:=map[string]*Env{}; for i:=0;i<50000;i++{m[fmt.Sprintf("product:v1:north:P%d:en-GB:GBP",i)]=&Env{}}; k:="product:v1:north:P7:en-GB:GBP"; b.RunParallel(func(pb *testing.PB){for pb.Next(){mu.RLock(); _=m[k]; mu.RUnlock()}})}
func BenchmarkDecodeEnvelope(b *testing.B){ for i:=0;i<b.N;i++{var e Env; if err:=json.Unmarshal(raw,&e);err!=nil{b.Fatal(err)}}}
