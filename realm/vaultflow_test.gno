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

func TestEscrowLifecycle(cur realm, t *testing.T) {
	client := address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	freelancer := address("g1us8428u2a5satrlxzagqqa5m6vmuze025anjlj")

	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1000000}})

	id := CreateEscrow(cross, freelancer, "Smart Contract Audit", "Design Review,Final Report", "400000,600000")
	if id != 1 {
		t.Fatalf("expected escrow id 1, got %d", id)
	}

	ReleaseMilestone(cross, id, 0)
	e := mustGetEscrow(id)
	if e.Released != 400000 {
		t.Fatalf("expected released 400000, got %d", e.Released)
	}

	refunded := CancelAndRefund(cross, id)
	if refunded != 600000 {
		t.Fatalf("expected refund 600000, got %d", refunded)
	}
	if !e.Cancelled {
		t.Fatalf("expected escrow to be marked cancelled")
	}
}
