// Builds a static, sharded positional index of the OpenITI Arabic corpus.
// One preferred version per book (first in vendor/openiti/catalog.js).
// The browser downloads only the shards of the searched words. See js/fulltext.js for the reader.
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"math/bits"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"runtime/debug"
	"sort"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"
)

const (
	SHARDS   = 4096
	BIGBYTES = 48 << 10 // postings larger than this live in their own files
	CHUNK    = 1 << 20  // postings per big chunk
	BLOCK    = 128      // gaps per Rice block
)

type book struct {
	id, vid, file string
	year          int
	base          uint32
	tokens, pages int
	repo          int
}
type parsed struct {
	terms []string
	toks  []uint32 // local term id
	pos   []uint32 // position inside the book
	span  uint32
	table []byte
	pages int
	err   error
}

func check(e error) {
	if e != nil {
		panic(e)
	}
}
func putv(b []byte, v uint64) []byte {
	for v >= 128 {
		b = append(b, byte(v)|128)
		v >>= 7
	}
	return append(b, byte(v))
}

// >0 letter to keep, 0 = ignorable mark inside a word, -1 = separator
func fold(r rune) rune {
	switch {
	case r >= 0x64B && r <= 0x65F, r == 0x670, r == 0x640, r >= 0x610 && r <= 0x61A,
		r >= 0x6D6 && r <= 0x6ED && r != 0x6DD && r != 0x6DE && r != 0x6E9, r >= 0x200B && r <= 0x200F, r == 0xFEFF:
		return 0
	case r == 'أ', r == 'إ', r == 'آ', r == 'ٱ':
		return 'ا'
	case r == 'ى', r == 'ی':
		return 'ي'
	case r == 'ة':
		return 'ه'
	case r == 'ک':
		return 'ك'
	case r >= 0x621 && r <= 0x63A, r >= 0x641 && r <= 0x64A, r >= 0x671 && r <= 0x6D3:
		return r
	}
	return -1
}

func parse(raw []byte) (p parsed) {
	start := 0
	if i := bytes.Index(raw, []byte("#META#Header#End#")); i >= 0 {
		start = i + len("#META#Header#End#")
	}
	ids := make(map[string]uint32, 4096)
	pos := uint32(0)
	word := make([]byte, 0, 64)
	flush := func() {
		if len(word) == 0 {
			return
		}
		if len(word) <= 60 {
			id, ok := ids[string(word)]
			if !ok {
				id = uint32(len(p.terms))
				s := string(word)
				ids[s] = id
				p.terms = append(p.terms, s)
			}
			p.toks = append(p.toks, id)
			p.pos = append(p.pos, pos)
		}
		pos++
		word = word[:0]
	}
	pageByte, prevByte := start, 0
	pageTok, prevTok := uint32(0), uint32(0)
	gap := true
	for i := start; i < len(raw); {
		c := raw[i]
		if c < 0x80 {
			if c == 'P' && bytes.HasPrefix(raw[i:], []byte("PageV")) {
				j := i + 5
				v0 := j
				for j < len(raw) && raw[j] >= '0' && raw[j] <= '9' {
					j++
				}
				if j > v0 && j < len(raw) && raw[j] == 'P' {
					k := j + 1
					for k < len(raw) && raw[k] >= '0' && raw[k] <= '9' {
						k++
					}
					if k > j+1 {
						flush()
						vol, _ := strconv.Atoi(string(raw[v0:j]))
						pg, _ := strconv.Atoi(string(raw[j+1 : k]))
						p.table = putv(p.table, uint64(pageTok-prevTok))
						p.table = putv(p.table, uint64(pageByte-prevByte))
						p.table = putv(p.table, uint64(vol))
						p.table = putv(p.table, uint64(pg))
						p.pages++
						prevTok, prevByte = pageTok, pageByte
						pageTok, pageByte = pos, k
						i = k
						continue
					}
				}
			}
			flush()
			if c == '\n' && !bytes.HasPrefix(raw[i+1:], []byte("~~")) {
				if !gap {
					pos++
					gap = true
				}
			}
			i++
			continue
		}
		r, n := utf8.DecodeRune(raw[i:])
		i += n
		switch f := fold(r); {
		case f > 0:
			word = utf8.AppendRune(word, f)
			gap = false
		case f < 0:
			flush()
		}
	}
	flush()
	if p.pages == 0 { // no page markers at all: a single page 0
		p.table = putv(p.table, 0)
		p.table = putv(p.table, uint64(start))
		p.table = putv(p.table, 0)
		p.table = putv(p.table, 0)
		p.pages = 1
	}
	p.table = putv(p.table, uint64(len(raw))) // file length closes the last page
	p.span = pos + 8
	return
}

// Shard key: drops common proclitics so that و/ف/ب/ك/ل/ال variants share a shard
func key(w string) string {
	r := []rune(w)
	if len(r) >= 5 && (r[0] == 'و' || r[0] == 'ف') {
		r = r[1:]
	}
	has := func(a ...rune) bool {
		for i, x := range a {
			if i >= len(r) || r[i] != x {
				return false
			}
		}
		return true
	}
	bkl := len(r) > 0 && (r[0] == 'ب' || r[0] == 'ك' || r[0] == 'ل')
	switch {
	case len(r) >= 5 && (has('ا', 'ل') || has('ل', 'ل')):
		r = r[2:]
	case len(r) >= 6 && bkl && r[1] == 'ا' && r[2] == 'ل':
		r = r[3:]
	case len(r) >= 5 && bkl:
		r = r[1:]
	}
	return string(r)
}
func shard(w string) int {
	h := fnv.New32a()
	h.Write([]byte(key(w)))
	return int(h.Sum32() % SHARDS)
}

// Rice-coded gaps. Each block: byte k, then BLOCK codes (unary quotient of 1s ended by 0, then k low bits, LSB first)
func encode(ps []uint32) []byte {
	out := make([]byte, 0, len(ps)*3/2+8)
	prev := uint32(0)
	gaps := make([]uint32, BLOCK)
	for s := 0; s < len(ps); s += BLOCK {
		e := s + BLOCK
		if e > len(ps) {
			e = len(ps)
		}
		g := gaps[:e-s]
		sum := uint64(0)
		for i := range g {
			g[i] = ps[s+i] - prev
			prev = ps[s+i]
			sum += uint64(g[i])
		}
		k0 := bits.Len64(sum / uint64(len(g)))
		best, bk := uint64(1<<62), 0
		for k := k0 - 3; k <= k0+1; k++ {
			if k < 0 || k > 31 {
				continue
			}
			c := uint64(0)
			for _, x := range g {
				c += uint64(x>>uint(k)) + 1 + uint64(k)
			}
			if c < best {
				best, bk = c, k
			}
		}
		k := uint(bk)
		out = append(out, byte(k))
		acc, n := uint64(0), uint(0)
		put := func(v uint64, l uint) {
			acc |= v << n
			n += l
			for n >= 8 {
				out = append(out, byte(acc))
				acc >>= 8
				n -= 8
			}
		}
		for _, x := range g {
			q := x >> k
			for q >= 16 {
				put(0xFFFF, 16)
				q -= 16
			}
			put(uint64(1)<<q-1, uint(q)+1)
			put(uint64(x)&(1<<k-1), k)
		}
		if n > 0 {
			out = append(out, byte(acc))
		}
	}
	return out
}

func git(dir string, stdin string, a ...string) string {
	var out []byte
	var err error
	for try := 0; try < 4; try++ {
		c := exec.Command("git", a...)
		c.Dir = dir
		c.Stderr = os.Stderr
		if stdin != "" {
			c.Stdin = strings.NewReader(stdin)
		}
		if out, err = c.Output(); err == nil {
			return string(out)
		}
	}
	panic(fmt.Sprint(a, err))
}

func main() {
	catalog, outDir, tmp := os.Args[1], os.Args[2], os.Args[3]
	limit := 0
	if len(os.Args) > 4 {
		limit, _ = strconv.Atoi(os.Args[4])
	}
	debug.SetGCPercent(50)
	check(os.MkdirAll(outDir, 0o755))
	check(os.MkdirAll(tmp, 0o755))
	js, err := os.ReadFile(catalog)
	check(err)
	js = js[bytes.IndexByte(js, '{') : bytes.LastIndexByte(js, '}')+1]
	var cat struct {
		Release string              `json:"release"`
		Books   [][]json.RawMessage `json:"books"`
	}
	check(json.Unmarshal(js, &cat))
	byRepo := map[string][]*book{}
	for _, b := range cat.Books {
		bk := &book{}
		check(json.Unmarshal(b[0], &bk.id))
		check(json.Unmarshal(b[3], &bk.year))
		var vs [][]json.RawMessage
		check(json.Unmarshal(b[5], &vs))
		check(json.Unmarshal(vs[0][0], &bk.vid))
		p := (bk.year + 24) / 25 * 25
		if p < 25 {
			p = 25
		}
		name := fmt.Sprintf("%04dAH", p)
		byRepo[name] = append(byRepo[name], bk)
	}
	var names []string
	for n := range byRepo {
		names = append(names, n)
	}
	sort.Strings(names)

	global := map[string]uint32{}
	var terms []string
	var counts []uint32
	tokF, err := os.Create(filepath.Join(tmp, "tokens"))
	check(err)
	tw := bufio.NewWriterSize(tokF, 1<<20)
	var books []*book
	var repos [][2]string
	var missing []string
	next, total := uint32(0), uint64(0)
	check(os.MkdirAll(filepath.Join(outDir, "p"), 0o755))

	for _, name := range names {
		if limit > 0 && len(books) >= limit {
			break
		}
		dir := filepath.Join(tmp, name)
		os.RemoveAll(dir)
		git(tmp, "", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/OpenITI/"+name+".git", name)
		sha := strings.TrimSpace(git(dir, "", "rev-parse", "HEAD"))
		have := map[string]bool{}
		for _, f := range strings.Split(git(dir, "", "-c", "core.quotepath=off", "ls-tree", "-r", "--name-only", "HEAD"), "\n") {
			have[f] = true
		}
		var todo []*book
		var paths strings.Builder
		for _, b := range byRepo[name] {
			base := "data/" + strings.SplitN(b.id, ".", 2)[0] + "/" + b.id + "/" + b.id + "." + b.vid
			for _, ext := range []string{"", ".mARkdown", ".completed", ".inProgress"} {
				if have[base+ext] {
					b.file = base + ext
					break
				}
			}
			if b.file == "" {
				missing = append(missing, b.id+"."+b.vid)
				continue
			}
			todo = append(todo, b)
			paths.WriteString("/" + b.file + "\n")
			if limit > 0 && len(books)+len(todo) >= limit {
				break
			}
		}
		if len(todo) == 0 {
			os.RemoveAll(dir)
			continue
		}
		git(dir, paths.String(), "sparse-checkout", "set", "--no-cone", "--stdin")
		git(dir, "", "checkout", "-q")
		repos = append(repos, [2]string{name, sha})

		res := make([]chan parsed, len(todo))
		for i := range res {
			res[i] = make(chan parsed, 1)
		}
		sem := make(chan struct{}, runtime.NumCPU()*2)
		go func() {
			for i, b := range todo {
				sem <- struct{}{}
				go func(i int, b *book) {
					raw, e := os.ReadFile(filepath.Join(dir, b.file))
					var p parsed
					if e != nil {
						p.err = e
					} else {
						p = parse(raw)
					}
					res[i] <- p
				}(i, b)
			}
		}()
		var buf [8]byte
		for i, b := range todo {
			p := <-res[i]
			<-sem
			check(p.err)
			b.base, b.tokens, b.pages, b.repo = next, len(p.toks), p.pages, len(repos)-1
			m := make([]uint32, len(p.terms))
			for j, t := range p.terms {
				g, ok := global[t]
				if !ok {
					g = uint32(len(terms))
					terms = append(terms, t)
					counts = append(counts, 0)
					global[t] = g
				}
				m[j] = g
			}
			for j, t := range p.toks {
				g, at := m[t], next+p.pos[j]
				counts[g]++
				buf[0], buf[1], buf[2], buf[3] = byte(g), byte(g>>8), byte(g>>16), byte(g>>24)
				buf[4], buf[5], buf[6], buf[7] = byte(at), byte(at>>8), byte(at>>16), byte(at>>24)
				tw.Write(buf[:])
			}
			check(os.WriteFile(filepath.Join(outDir, "p", strconv.Itoa(len(books))+".bin"), p.table, 0o644))
			next += p.span
			total += uint64(len(p.toks))
			books = append(books, b)
		}
		os.RemoveAll(dir)
		fmt.Println(name, "books", len(books), "tokens", total, "terms", len(terms))
	}
	check(tw.Flush())
	global = nil
	runtime.GC()

	off := make([]uint64, len(terms)+1)
	for i, c := range counts {
		off[i+1] = off[i] + uint64(c)
	}
	postings := make([]uint32, total)
	cur := append([]uint64(nil), off[:len(terms)]...)
	_, err = tokF.Seek(0, 0)
	check(err)
	rd := bufio.NewReaderSize(tokF, 1<<20)
	var buf [8]byte
	for i := uint64(0); i < total; i++ {
		for n := 0; n < 8; {
			m, e := rd.Read(buf[n:])
			check(e)
			n += m
		}
		g := uint32(buf[0]) | uint32(buf[1])<<8 | uint32(buf[2])<<16 | uint32(buf[3])<<24
		postings[cur[g]] = uint32(buf[4]) | uint32(buf[5])<<8 | uint32(buf[6])<<16 | uint32(buf[7])<<24
		cur[g]++
	}
	tokF.Close()
	os.Remove(tokF.Name())

	byShard := make([][]uint32, SHARDS)
	for i, t := range terms {
		s := shard(t)
		byShard[s] = append(byShard[s], uint32(i))
	}
	for i := 0; i < 16; i++ {
		check(os.MkdirAll(filepath.Join(outDir, "s", fmt.Sprintf("%x", i)), 0o755))
		check(os.MkdirAll(filepath.Join(outDir, "b", fmt.Sprintf("%x", i)), 0o755))
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	var small, big, bigTerms int64
	jobs := make(chan int)
	for w := 0; w < runtime.NumCPU(); w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for s := range jobs {
				ids := byShard[s]
				sort.Slice(ids, func(a, b int) bool { return terms[ids[a]] < terms[ids[b]] })
				dict := putv(nil, uint64(len(ids)))
				var body []byte
				for _, id := range ids {
					ps := postings[off[id]:off[id+1]]
					dict = putv(dict, uint64(len(terms[id])))
					dict = append(dict, terms[id]...)
					dict = putv(dict, uint64(len(ps)))
					enc := []byte(nil)
					if len(ps) < BIGBYTES*8 {
						enc = encode(ps)
					}
					if enc != nil && len(enc) <= BIGBYTES {
						dict = putv(dict, 0)
						dict = putv(dict, uint64(len(enc)))
						body = append(body, enc...)
						continue
					}
					n := (len(ps) + CHUNK - 1) / CHUNK
					dict = putv(dict, uint64(n))
					dict = putv(dict, uint64(id))
					for c := 0; c < n; c++ {
						e := (c + 1) * CHUNK
						if e > len(ps) {
							e = len(ps)
						}
						bs := encode(ps[c*CHUNK : e])
						check(os.WriteFile(filepath.Join(outDir, "b", fmt.Sprintf("%x", id%16), fmt.Sprintf("%d-%d.bin", id, c)), bs, 0o644))
						dict = putv(dict, uint64(len(bs)))
						mu.Lock()
						big += int64(len(bs))
						mu.Unlock()
					}
					mu.Lock()
					bigTerms++
					mu.Unlock()
				}
				out := putv(nil, uint64(len(dict)))
				out = append(append(out, dict...), body...)
				check(os.WriteFile(filepath.Join(outDir, "s", fmt.Sprintf("%x", s%16), strconv.Itoa(s)+".bin"), out, 0o644))
				mu.Lock()
				small += int64(len(out))
				mu.Unlock()
			}
		}()
	}
	for s := 0; s < SHARDS; s++ {
		jobs <- s
	}
	close(jobs)
	wg.Wait()

	rows := make([][]any, len(books))
	for i, b := range books {
		rows[i] = []any{b.id, b.vid, strings.TrimPrefix(filepath.Base(b.file), b.id+"."+b.vid), b.repo, b.base, b.pages}
	}
	meta, _ := json.Marshal(map[string]any{"format": 1, "release": cat.Release, "shards": SHARDS, "chunk": CHUNK, "block": BLOCK,
		"tokens": total, "terms": len(terms), "end": next, "repos": repos, "books": rows, "missing": missing})
	check(os.WriteFile(filepath.Join(outDir, "meta.json"), meta, 0o644))
	fmt.Printf("DONE books=%d missing=%d tokens=%d terms=%d shardsMB=%d bigMB=%d bigTerms=%d\n", len(books), len(missing), total, len(terms), small>>20, big>>20, bigTerms)
}
