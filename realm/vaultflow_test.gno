package vaultflow

import (
	"chain"
	"strings"
	"testing"
)

func TestCreateSplitAndRender(cur realm, t *testing.T) {
	testing.SetOriginCaller(address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"))

	id := CreateSplit(
		cross,
		"Core Team Revenue",
		DefaultDenom,
		"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5,g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj",
		"6000,4000",
	)
	if id != 1 {
		t.Fatalf("expected split id 1, got %d", id)
	}

	out := Render("")
	if !strings.Contains(out, "Core Team Revenue") {
		t.Fatalf("expected Render output to include split title, got: %s", out)
	}
}

func TestEscrowAndArbiterDispute(cur realm, t *testing.T) {
	client := address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	freelancer := address("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj")
	arbiter := address("g1edq40928u2a5satrlxzagqqa5m6vmuze0euc8p")

	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: DefaultDenom, Amount: 1000000}})

	id := CreateEscrow(cross, freelancer, arbiter, "Security Audit", DefaultDenom, 14, "Phase 1,Phase 2", "400000,600000")
	if id != 1 {
		t.Fatalf("expected escrow id 1, got %d", id)
	}

	ReleaseMilestone(cross, id, 0)
	RaiseDispute(cross, id)

	testing.SetOriginCaller(arbiter)
	ResolveDispute(cross, id, 5000)

	e := mustGetEscrow(id)
	if e.Released != 700000 || e.Refunded != 300000 {
		t.Fatalf("unexpected dispute settlement: released=%d refunded=%d", e.Released, e.Refunded)
	}
}
