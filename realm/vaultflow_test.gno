package vaultflow_test

import (
	"chain"
	"chain/banker"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func balanceOf(addr address) int64 {
	return banker.NewReadonlyBanker().GetCoins(addr).AmountOf(vaultflow.Denom)
}

func TestEscrowLifecycleAndBalances(cur realm, t *testing.T) {
	pkgAddr := chain.PackageAddress("gno.land/r/gpolnft/vaultflow")
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")

	testing.IssueCoins(client, chain.Coins{{Denom: vaultflow.Denom, Amount: 10_000_000}})
	testing.IssueCoins(pkgAddr, chain.Coins{{Denom: vaultflow.Denom, Amount: 10_000_000}})

	// 1. Comma-safe v2: milestone labels + excess ugnot refund
	testing.SetOriginCaller(client)
	testing.SetRealm(testing.NewUserRealm(client))
	clientBeforeExcess := balanceOf(client)
	pkgBeforeExcess := balanceOf(pkgAddr)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 1000}})
	idComma := vaultflow.CreateEscrow(
		cross(cur),
		freelancer,
		arbiter,
		"Comma Safe",
		"Desc",
		7,
		"v2:Design, Wireframe\nFinal, Audit",
		"200,300",
	)
	if idComma <= 0 {
		t.Fatalf("expected positive escrow ID for v2 labels")
	}
	if got := pkgBeforeExcess - balanceOf(pkgAddr); got != 500 {
		t.Fatalf("expected 500 ugnot excess refunded from realm, got %d", got)
	}
	if got := balanceOf(client) - clientBeforeExcess; got != 500 {
		t.Fatalf("expected +500 excess refund to client, got %d", got)
	}

	// 2. Multi-milestone escrow + SubmitMilestone + ReleaseMilestone + CancelAndRefund
	balBefore := balanceOf(freelancer)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 1_000_000}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Gno Audit", "Full review", 14, "Phase 1,Phase 2", "400000,600000")
	if id <= 0 {
		t.Fatalf("expected positive escrow ID, got %d", id)
	}

	testing.SetOriginCaller(freelancer)
	testing.SetRealm(testing.NewUserRealm(freelancer))
	vaultflow.SubmitMilestone(cross(cur), id, 0)

	testing.SetOriginCaller(client)
	testing.SetRealm(testing.NewUserRealm(client))
	vaultflow.ReleaseMilestone(cross(cur), id, 0)
	if got := balanceOf(freelancer) - balBefore; got != 400000 {
		t.Fatalf("expected freelancer balance +400000 ugnot, got +%d", got)
	}

	clientBalBeforeRefund := balanceOf(client)
	refunded := vaultflow.CancelAndRefund(cross(cur), id)
	if refunded != 600000 {
		t.Fatalf("expected 600000 refunded, got %d", refunded)
	}
	if got := balanceOf(client) - clientBalBeforeRefund; got != 600000 {
		t.Fatalf("expected client refund +600000 ugnot, got +%d", got)
	}

	// 3. Dispute flow + 50/50 arbiter ruling
	testing.SetOriginCaller(client)
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 1_000_000}})
	id2 := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Dispute Case", "Desc", 7, "Full", "1000000")
	vaultflow.RaiseDispute(cross(cur), id2, "Deliverable incomplete")

	flBeforeDispute := balanceOf(freelancer)
	clBeforeDispute := balanceOf(client)
	testing.SetOriginCaller(arbiter)
	testing.SetRealm(testing.NewUserRealm(arbiter))
	vaultflow.ResolveDispute(cross(cur), id2, 5000)
	if got := balanceOf(freelancer) - flBeforeDispute; got != 500000 {
		t.Fatalf("expected freelancer dispute payout +500000, got +%d", got)
	}
	if got := balanceOf(client) - clBeforeDispute; got != 500000 {
		t.Fatalf("expected client dispute refund +500000, got +%d", got)
	}

	// 4. Full recipient dispute resolution renders as Resolved and sanitizes pipes
	testing.SetOriginCaller(client)
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 200_000}})
	id3 := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Pipe | Title", "Line1\nLine2", 7, "M1|Part", "200000")
	vaultflow.RaiseDispute(cross(cur), id3, "Reason | Check")
	testing.SetOriginCaller(arbiter)
	testing.SetRealm(testing.NewUserRealm(arbiter))
	vaultflow.ResolveDispute(cross(cur), id3, 10000)
	rendered := vaultflow.Render("")
	if !strings.Contains(rendered, "Pipe / Title") || !strings.Contains(rendered, "| Resolved |") {
		t.Fatalf("expected sanitized title and Resolved status in Render output, got:\n%s", rendered)
	}
}

func TestRevenueSplitAndDustSafety(cur realm, t *testing.T) {
	pkgAddr := chain.PackageAddress("gno.land/r/gpolnft/vaultflow")
	creator := testutils.TestAddress("creator")
	a := testutils.TestAddress("recA")
	b := testutils.TestAddress("recB")

	testing.IssueCoins(creator, chain.Coins{{Denom: vaultflow.Denom, Amount: 5_000_000}})
	testing.IssueCoins(pkgAddr, chain.Coins{{Denom: vaultflow.Denom, Amount: 5_000_000}})
	testing.SetOriginCaller(creator)
	testing.SetRealm(testing.NewUserRealm(creator))

	aBefore := balanceOf(a)
	bBefore := balanceOf(b)
	sid := vaultflow.CreateSplit(cross(cur), "Team Split", string(a)+","+string(b), "5000,5000")
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 1001}})
	dist := vaultflow.DistributeSplit(cross(cur), sid)
	if dist != 1001 {
		t.Fatalf("expected 1001 distributed, got %d", dist)
	}
	if gotA := balanceOf(a) - aBefore; gotA != 501 {
		t.Fatalf("expected recA +501 ugnot (with dust), got +%d", gotA)
	}
	if gotB := balanceOf(b) - bBefore; gotB != 500 {
		t.Fatalf("expected recB +500 ugnot, got +%d", gotB)
	}

	rendered := vaultflow.Render("")
	if !strings.Contains(rendered, "VaultFlow 3.0") || !strings.Contains(rendered, "## Escrow Milestones") || !strings.Contains(rendered, "## Split Recipients") {
		t.Fatalf("expected Render output to contain VaultFlow 3.0, Escrow Milestones, and Split Recipients")
	}
}
