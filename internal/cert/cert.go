// Package cert emite e verifica o certificado digital de qualidade
// C = {ID, espécie, classe, score, timestamp, origem, assinatura}.
// A assinatura é Ed25519 sobre o SHA-256 de um payload canônico.
package cert

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"

	"carcass/internal/domain"
)

type Signer struct {
	priv  ed25519.PrivateKey
	pub   ed25519.PublicKey
	KeyID string
}

// NewSigner gera uma chave efêmera. Em produção a chave viria de um HSM ou
// de armazenamento seguro da planta.
func NewSigner() (*Signer, error) {
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return nil, err
	}
	sum := sha256.Sum256(pub)
	return &Signer{priv: priv, pub: pub, KeyID: hex.EncodeToString(sum[:4])}, nil
}

// payload fixa a ordem e o formato dos campos assinados.
type payload struct {
	ID         string         `json:"id"`
	CarcassID  string         `json:"carcassId"`
	Species    domain.Species `json:"species"`
	Class      int            `json:"class"`
	ClassLabel string         `json:"classLabel"`
	Score      string         `json:"score"`
	Timestamp  int64          `json:"timestamp"`
	Origin     string         `json:"origin"`
	Model      string         `json:"model"`
	Simulated  bool           `json:"simulated"`
}

func canonical(c domain.Certificate) []byte {
	b, _ := json.Marshal(payload{
		ID:         c.ID,
		CarcassID:  c.CarcassID,
		Species:    c.Species,
		Class:      c.Class,
		ClassLabel: c.ClassLabel,
		Score:      fmt.Sprintf("%.4f", math.Round(c.Score*1e4)/1e4),
		Timestamp:  c.Timestamp,
		Origin:     c.Origin,
		Model:      c.Model,
		Simulated:  c.Simulated,
	})
	return b
}

func (s *Signer) Issue(c *domain.Carcass, ts int64) *domain.Certificate {
	out := &domain.Certificate{
		ID:         "CQ-" + c.ID,
		CarcassID:  c.ID,
		Species:    c.Species,
		Class:      c.Result.Class,
		ClassLabel: c.Result.ClassLabel,
		Score:      c.Result.Confidence,
		Timestamp:  ts,
		Origin:     c.Origin,
		Model:      c.Result.Model,
		Simulated:  true,
		PublicKey:  hex.EncodeToString(s.pub),
		KeyID:      s.KeyID,
	}
	sum := sha256.Sum256(canonical(*out))
	out.PayloadSHA256 = hex.EncodeToString(sum[:])
	out.Signature = hex.EncodeToString(ed25519.Sign(s.priv, sum[:]))
	return out
}

// Verify recalcula o hash a partir dos campos recebidos (possivelmente
// adulterados) e confere a assinatura contra a chave pública da estação.
func (s *Signer) Verify(c domain.Certificate) domain.VerifyResult {
	sum := sha256.Sum256(canonical(c))
	recomputed := hex.EncodeToString(sum[:])
	sig, err := hex.DecodeString(c.Signature)
	res := domain.VerifyResult{Recomputed: recomputed, HashMatch: recomputed == c.PayloadSHA256}
	if err == nil && len(sig) == ed25519.SignatureSize {
		res.SignatureValid = ed25519.Verify(s.pub, sum[:], sig)
	}
	res.Valid = res.HashMatch && res.SignatureValid
	switch {
	case res.Valid:
		res.Detail = "Payload íntegro e assinatura Ed25519 válida para a chave " + s.KeyID
	case !res.HashMatch:
		res.Detail = "Conteúdo divergente do payload assinado — certificado adulterado"
	default:
		res.Detail = "Assinatura não corresponde à chave pública da estação"
	}
	return res
}
