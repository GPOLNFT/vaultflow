package vaultflow

import (
	"chain"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
)

func expectPanic(t *testing.T, name string, fn func()) {
	t.Helper()
	defer func() {
		if r := recover(); r == nil {
			t.Fatalf("expected panic in %s, but none occurred", name)
		}
	}()
	fn()
}

func TestEscrowLifecycleAndSecurity(t *testing.T) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	stranger := testutils.TestAddress("stranger")

	testing.SetOriginCaller(client)
	testing.IssueCoins(client, chain.Coins{{Denom: Denom, Amount: 10_000_000}})

	// 1. Insufficient funds must panic
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 100}})
	expectPanic(t, "insufficient funds", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	})

	// 2. Zero amount must panic
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1000}})
	expectPanic(t, "zero amount", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", 7, "M1", "0")
	})

	// 3. Invalid recipient must panic
	expectPanic(t, "invalid recipient", func() {
		CreateEscrow(cross, "", arbiter, "Audit", "Desc", 7, "M1", "500")
	})

	// 4. Successful escrow creation
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1_000_000}})
	id := CreateEscrow(cross, freelancer, arbiter, "Gno Audit", "Full review", 14, "Phase 1,Phase 2", "400000,600000")
	if id <= 0 {
		t.Fatalf("expected positive escrow ID, got %d", id)
	}

	// 5. Unauthorized release by freelancer must panic
	testing.SetOriginCaller(freelancer)
	expectPanic(t, "unauthorized release", func() {
		ReleaseMilestone(cross, id, 0)
	})

	// 6. Freelancer submits milestone, client releases
	SubmitMilestone(cross, id, 0)
	testing.SetOriginCaller(client)
	ReleaseMilestone(cross, id, 0)

	// 7. Double release of same milestone must panic
	expectPanic(t, "double release", func() {
		ReleaseMilestone(cross, id, 0)
	})

	// 8. Cancel and refund remaining
	refunded := CancelAndRefund(cross, id)
	if refunded != 600000 {
		t.Fatalf("expected 600000 refunded, got %d", refunded)
	}

	// 9. Double refund must panic
	expectPanic(t, "double refund", func() {
		CancelAndRefund(cross, id)
	})

	// 10. Dispute flow + unauthorized arbiter + valid arbiter ruling
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1_000_000}})
	id2 := CreateEscrow(cross, freelancer, arbiter, "Dispute Case", "Desc", 7, "Full", "1000000")
	RaiseDispute(cross, id2, "Deliverable incomplete")

	testing.SetOriginCaller(stranger)
	expectPanic(t, "unauthorized arbiter", func() {
		ResolveDispute(cross, id2, 5000)
	})

	testing.SetOriginCaller(arbiter)
	ResolveDispute(cross, id2, 5000)

	// Second resolution must panic
	expectPanic(t, "double arbiter resolution", func() {
		ResolveDispute(cross, id2, 5000)
	})
}

func TestRevenueSplitAndDustSafety(t *testing.T) {
	creator := testutils.TestAddress("creator")
	a := testutils.TestAddress("recA")
	b := testutils.TestAddress("recB")

	testing.SetOriginCaller(creator)
	testing.IssueCoins(creator, chain.Coins{{Denom: Denom, Amount: 5_000_000}})

	// Invalid sum != 10000
	expectPanic(t, "invalid bps sum", func() {
		CreateSplit(cross, "Bad Split", string(a)+","+string(b), "6000,3000")
	})

	// Invalid recipient address
	expectPanic(t, "invalid split recipient", func() {
		CreateSplit(cross, "Bad Addr", ","+string(b), "5000,5000")
	})

	// Valid split + distribution
	sid := CreateSplit(cross, "Team Split", string(a)+","+string(b), "5000,5000")
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1001}})
	dist := DistributeSplit(cross, sid)
	if dist != 1001 {
		t.Fatalf("expected 1001 distributed, got %d", dist)
	}

	if !strings.Contains(Render(""), "VaultFlow 2.0") {
		t.Fatalf("expected Render output to contain VaultFlow 2.0")
	}
}
