package main

import (
	"context"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"carcass/internal/cert"
	"carcass/internal/domain"
	"carcass/internal/sim"
)

// App expõe ao frontend a estação de inspeção. Hoje ela é servida pelo
// simulador; os métodos abaixo são o contrato que o sistema real deve manter.
type App struct {
	ctx context.Context
	sim *sim.Simulator
}

func NewApp() *App {
	return &App{}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	signer, err := cert.NewSigner()
	if err != nil {
		runtime.LogFatal(ctx, "chave de assinatura: "+err.Error())
		return
	}
	a.sim = sim.New(signer, func(event string, data any) {
		runtime.EventsEmit(ctx, event, data)
	})
	go a.sim.Run(ctx)
}

func (a *App) GetSnapshot() domain.Snapshot                               { return a.sim.Snapshot() }
func (a *App) GetCarcass(id string) *domain.Carcass                       { return a.sim.Carcass(id) }
func (a *App) GetHistory() []domain.CarcassSummary                        { return a.sim.History() }
func (a *App) GetLogs() []domain.LogEntry                                 { return a.sim.Logs() }
func (a *App) GetSystemInfo() domain.SystemInfo                           { return sim.SystemInfo() }
func (a *App) GetActiveModel() string                                     { return a.sim.ActiveModel() }
func (a *App) SetRunning(v bool)                                          { a.sim.SetRunning(v) }
func (a *App) SetSpeed(v float64)                                         { a.sim.SetSpeed(v) }
func (a *App) SetSpecies(species string)                                  { a.sim.SetSpecies(species) }
func (a *App) SetModel(id string)                                         { a.sim.SetModel(id) }
func (a *App) VerifyCertificate(c domain.Certificate) domain.VerifyResult { return a.sim.Verify(c) }
