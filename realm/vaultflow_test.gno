package vaultflow

import (
	"chain"
	"chain/banker"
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

func balanceOf(addr address) int64 {
	b := banker.NewBanker(banker.BankerTypeReadonly, cross)
	return b.GetCoins(addr).AmountOf(Denom)
}

func TestEscrowLifecycleSecurityAndBalances(t *testing.T) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	stranger := testutils.TestAddress("stranger")

	testing.SetOriginCaller(client)
	testing.IssueCoins(client, chain.Coins{{Denom: Denom, Amount: 10_000_000}})

	// 1. Insufficient GNOT must panic
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 100}})
	expectPanic(t, "insufficient funds", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	})

	// 2. Integer overflow in milestone totals must panic
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1000}})
	expectPanic(t, "integer overflow", func() {
		CreateEscrow(cross, freelancer, arbiter, "Overflow", "Desc", 7, "M1,M2", "9223372036854775800,100")
	})

	// 3. Zero amount must panic
	expectPanic(t, "zero amount", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", 7, "M1", "0")
	})

	// 4. Invalid recipient must panic
	expectPanic(t, "invalid recipient", func() {
		CreateEscrow(cross, "", arbiter, "Audit", "Desc", 7, "M1", "500")
	})

	// 4b. Negative or oversized deadlineDays must panic
	expectPanic(t, "negative deadlineDays", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", -1, "M1", "500")
	})
	expectPanic(t, "oversized deadlineDays", func() {
		CreateEscrow(cross, freelancer, arbiter, "Audit", "Desc", 5000, "M1", "500")
	})

	// 4c. Comma-safe v2: milestone labels support commas inside names
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 500}})
	idComma := CreateEscrow(cross, freelancer, arbiter, "Comma Safe", "Desc", 7, "v2:Design, Wireframe\nFinal, Audit", "200,300")
	if idComma <= 0 {
		t.Fatalf("expected positive escrow ID for v2 labels")
	}

	// 5. Successful escrow creation
	balBefore := balanceOf(freelancer)
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1_000_000}})
	id := CreateEscrow(cross, freelancer, arbiter, "Gno Audit", "Full review", 14, "Phase 1,Phase 2", "400000,600000")
	if id <= 0 {
		t.Fatalf("expected positive escrow ID, got %d", id)
	}

	// 6. Invalid milestone index must panic
	expectPanic(t, "invalid milestone index negative", func() {
		ReleaseMilestone(cross, id, -1)
	})
	expectPanic(t, "invalid milestone index oob", func() {
		ReleaseMilestone(cross, id, 99)
	})

	// 7. Unauthorized release by freelancer must panic
	testing.SetOriginCaller(freelancer)
	expectPanic(t, "unauthorized release", func() {
		ReleaseMilestone(cross, id, 0)
	})

	// 8. ClaimAfterDeadline before deadline must panic
	expectPanic(t, "claim before deadline", func() {
		ClaimAfterDeadline(cross, id)
	})

	// 9. Freelancer submits milestone once (duplicate submit panics), client releases + verify real balance transfer
	SubmitMilestone(cross, id, 0)
	expectPanic(t, "duplicate submit milestone", func() {
		SubmitMilestone(cross, id, 0)
	})
	testing.SetOriginCaller(client)
	ReleaseMilestone(cross, id, 0)
	if got := balanceOf(freelancer) - balBefore; got != 400000 {
		t.Fatalf("expected freelancer balance +400000 ugnot, got +%d", got)
	}

	// 10. Double release of same milestone must panic
	expectPanic(t, "double release", func() {
		ReleaseMilestone(cross, id, 0)
	})

	// 11. Cancel and refund remaining + verify double refund panics
	clientBalBeforeRefund := balanceOf(client)
	refunded := CancelAndRefund(cross, id)
	if refunded != 600000 {
		t.Fatalf("expected 600000 refunded, got %d", refunded)
	}
	if got := balanceOf(client) - clientBalBeforeRefund; got != 600000 {
		t.Fatalf("expected client refund +600000 ugnot, got +%d", got)
	}
	expectPanic(t, "double refund", func() {
		CancelAndRefund(cross, id)
	})

	// 12. Dispute flow + unauthorized arbiter + invalid recipientBps + valid arbiter ruling
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1_000_000}})
	id2 := CreateEscrow(cross, freelancer, arbiter, "Dispute Case", "Desc", 7, "Full", "1000000")
	expectPanic(t, "empty dispute reason", func() {
		RaiseDispute(cross, id2, "   ")
	})
	RaiseDispute(cross, id2, "Deliverable incomplete")

	testing.SetOriginCaller(stranger)
	expectPanic(t, "unauthorized arbiter", func() {
		ResolveDispute(cross, id2, 5000)
	})

	testing.SetOriginCaller(arbiter)
	expectPanic(t, "invalid recipientBps negative", func() {
		ResolveDispute(cross, id2, -1)
	})
	expectPanic(t, "invalid recipientBps over 10000", func() {
		ResolveDispute(cross, id2, 10001)
	})

	flBeforeDispute := balanceOf(freelancer)
	clBeforeDispute := balanceOf(client)
	ResolveDispute(cross, id2, 5000)
	if got := balanceOf(freelancer) - flBeforeDispute; got != 500000 {
		t.Fatalf("expected freelancer dispute payout +500000, got +%d", got)
	}
	if got := balanceOf(client) - clBeforeDispute; got != 500000 {
		t.Fatalf("expected client dispute refund +500000, got +%d", got)
	}

	// Second resolution must panic
	expectPanic(t, "double arbiter resolution", func() {
		ResolveDispute(cross, id2, 5000)
	})

	// 13. Full recipient dispute resolution renders as Resolved (not Refunded) and sanitizes pipes
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 200_000}})
	id3 := CreateEscrow(cross, freelancer, arbiter, "Pipe | Title", "Line1\nLine2", 7, "M1|Part", "200000")
	RaiseDispute(cross, id3, "Reason | Check")
	testing.SetOriginCaller(arbiter)
	ResolveDispute(cross, id3, 10000)
	rendered := Render("")
	if !strings.Contains(rendered, "Pipe / Title") || !strings.Contains(rendered, "| Resolved |") {
		t.Fatalf("expected sanitized title and Resolved status in Render output, got:\n%s", rendered)
	}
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

	// Duplicate recipient address must panic
	expectPanic(t, "duplicate split recipient", func() {
		CreateSplit(cross, "Dup Split", string(a)+","+string(a), "5000,5000")
	})

	// Overflow-safe mulDivBps verification
	if got := mulDivBps(9_000_000_000_000_000_000, 5000); got != 4_500_000_000_000_000_000 {
		t.Fatalf("expected overflow-safe 50%% split, got %d", got)
	}

	// Valid split + distribution + real balance verification (501 + 500 = 1001)
	aBefore := balanceOf(a)
	bBefore := balanceOf(b)
	sid := CreateSplit(cross, "Team Split", string(a)+","+string(b), "5000,5000")
	testing.SetOriginSend(chain.Coins{{Denom: Denom, Amount: 1001}})
	dist := DistributeSplit(cross, sid)
	if dist != 1001 {
		t.Fatalf("expected 1001 distributed, got %d", dist)
	}
	if gotA := balanceOf(a) - aBefore; gotA != 501 {
		t.Fatalf("expected recA +501 ugnot (with dust), got +%d", gotA)
	}
	if gotB := balanceOf(b) - bBefore; gotB != 500 {
		t.Fatalf("expected recB +500 ugnot, got +%d", gotB)
	}

	rendered := Render("")
	if !strings.Contains(rendered, "VaultFlow 2.0") || !strings.Contains(rendered, "## Escrow Milestones") || !strings.Contains(rendered, "## Split Recipients") {
		t.Fatalf("expected Render output to contain VaultFlow 2.0, Escrow Milestones, and Split Recipients")
	}
}
