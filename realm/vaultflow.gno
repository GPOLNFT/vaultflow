package vaultflow

import (
	"chain"
	"chain/banker"
	"chain/runtime"
	"strconv"
	"strings"
	"time"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nt/ufmt/v0"
)

const (
	DefaultDenom       = "ugnot"
	MaxBps       int64 = 10000
)

type Milestone struct {
	Label    string
	Amount   int64
	Released bool
}

type Escrow struct {
	ID           int64
	Title        string
	TokenDenom   string
	Client       address
	Recipient    address
	Arbiter      address
	Total        int64
	Released     int64
	Refunded     int64
	DeadlineUnix int64
	Disputed     bool
	Cancelled    bool
	Milestones   []*Milestone
}

type SplitRecipient struct {
	Address address
	Bps     int64
}

type RevenueSplit struct {
	ID               int64
	Title            string
	TokenDenom       string
	Creator          address
	Recipients       []*SplitRecipient
	TotalDistributed int64
	TxCount          int64
}

var (
	escrows          = avl.NewTree()
	splits           = avl.NewTree()
	nextEscrowID     int64
	nextSplitID      int64
	totalVolumeUgnot int64
)

func CreateEscrow(
	cur realm,
	recipient address,
	arbiter address,
	title string,
	tokenDenom string,
	deadlineDays int64,
	milestoneLabels string,
	milestoneAmounts string,
) int64 {
	runtime.AssertOriginCall()

	if !recipient.IsValid() {
		panic("vaultflow: invalid recipient address")
	}
	if arbiter != "" && !arbiter.IsValid() {
		panic("vaultflow: invalid arbiter address")
	}
	title = strings.TrimSpace(title)
	if title == "" {
		panic("vaultflow: title cannot be empty")
	}
	if strings.TrimSpace(tokenDenom) == "" {
		tokenDenom = DefaultDenom
	}

	labels := strings.Split(milestoneLabels, ",")
	amtStrs := strings.Split(milestoneAmounts, ",")
	if len(labels) == 0 || len(labels) != len(amtStrs) {
		panic("vaultflow: milestone labels and amounts must match")
	}

	milestones := make([]*Milestone, 0, len(labels))
	var expectedTotal int64
	for i := range labels {
		lbl := strings.TrimSpace(labels[i])
		if lbl == "" {
			panic("vaultflow: milestone label cannot be empty")
		}
		amt, err := strconv.ParseInt(strings.TrimSpace(amtStrs[i]), 10, 64)
		if err != nil || amt <= 0 {
			panic("vaultflow: milestone amount must be a positive integer")
		}
		expectedTotal += amt
		milestones = append(milestones, &Milestone{
			Label:    lbl,
			Amount:   amt,
			Released: false,
		})
	}

	sent := banker.OriginSend()
	funded := sent.AmountOf(DefaultDenom)
	if tokenDenom == DefaultDenom && funded < expectedTotal {
		panic(ufmt.Sprintf("vaultflow: insufficient ugnot sent (got %d, need %d)", funded, expectedTotal))
	}

	var deadlineUnix int64
	if deadlineDays > 0 {
		deadlineUnix = time.Now().Unix() + (deadlineDays * 86400)
	}

	caller := runtime.PreviousRealm().Address()
	nextEscrowID++
	e := &Escrow{
		ID:           nextEscrowID,
		Title:        title,
		TokenDenom:   tokenDenom,
		Client:       caller,
		Recipient:    recipient,
		Arbiter:      arbiter,
		Total:        expectedTotal,
		DeadlineUnix: deadlineUnix,
		Milestones:   milestones,
	}

	escrows.Set(formatID(e.ID), e)
	totalVolumeUgnot += expectedTotal

	if tokenDenom == DefaultDenom && funded > expectedTotal {
		excess := funded - expectedTotal
		b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
		b.SendCoins(runtime.CurrentRealm().Address(), caller, chain.Coins{{Denom: DefaultDenom, Amount: excess}})
	}

	return e.ID
}

func ReleaseMilestone(cur realm, escrowID int64, milestoneIndex int) {
	runtime.AssertOriginCall()

	e := mustGetEscrow(escrowID)
	caller := runtime.PreviousRealm().Address()
	if caller != e.Client {
		panic("vaultflow: only the escrow client can release milestones")
	}
	if e.Cancelled || e.Disputed {
		panic("vaultflow: escrow is cancelled or under dispute")
	}
	if milestoneIndex < 0 || milestoneIndex >= len(e.Milestones) {
		panic("vaultflow: milestone index out of range")
	}

	m := e.Milestones[milestoneIndex]
	if m.Released {
		panic("vaultflow: milestone already released")
	}

	m.Released = true
	e.Released += m.Amount

	if e.TokenDenom == DefaultDenom {
		b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
		b.SendCoins(runtime.CurrentRealm().Address(), e.Recipient, chain.Coins{{Denom: DefaultDenom, Amount: m.Amount}})
	}
}

func RaiseDispute(cur realm, escrowID int64) {
	runtime.AssertOriginCall()

	e := mustGetEscrow(escrowID)
	caller := runtime.PreviousRealm().Address()
	if caller != e.Client && caller != e.Recipient {
		panic("vaultflow: only client or recipient can raise a dispute")
	}
	if e.Arbiter == "" {
		panic("vaultflow: no arbiter configured for this escrow")
	}
	if e.Cancelled || e.Released == e.Total {
		panic("vaultflow: escrow already settled")
	}
	e.Disputed = true
}

func ResolveDispute(cur realm, escrowID int64, recipientBps int64) {
	runtime.AssertOriginCall()

	e := mustGetEscrow(escrowID)
	caller := runtime.PreviousRealm().Address()
	if caller != e.Arbiter {
		panic("vaultflow: only the assigned arbiter can resolve disputes")
	}
	if !e.Disputed {
		panic("vaultflow: escrow is not in dispute")
	}
	if recipientBps < 0 || recipientBps > MaxBps {
		panic("vaultflow: recipientBps must be between 0 and 10000")
	}

	remaining := e.Total - e.Released
	toRecipient := (remaining * recipientBps) / MaxBps
	toClient := remaining - toRecipient

	e.Disputed = false
	e.Cancelled = true
	e.Released += toRecipient
	e.Refunded += toClient

	if e.TokenDenom == DefaultDenom {
		b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
		realmAddr := runtime.CurrentRealm().Address()
		if toRecipient > 0 {
			b.SendCoins(realmAddr, e.Recipient, chain.Coins{{Denom: DefaultDenom, Amount: toRecipient}})
		}
		if toClient > 0 {
			b.SendCoins(realmAddr, e.Client, chain.Coins{{Denom: DefaultDenom, Amount: toClient}})
		}
	}
}

func ClaimAfterDeadline(cur realm, escrowID int64) int64 {
	runtime.AssertOriginCall()

	e := mustGetEscrow(escrowID)
	caller := runtime.PreviousRealm().Address()
	if caller != e.Recipient {
		panic("vaultflow: only recipient can claim after deadline")
	}
	if e.DeadlineUnix <= 0 || time.Now().Unix() < e.DeadlineUnix {
		panic("vaultflow: deadline has not passed yet")
	}
	if e.Cancelled || e.Disputed {
		panic("vaultflow: escrow is cancelled or disputed")
	}

	remaining := e.Total - e.Released
	if remaining <= 0 {
		panic("vaultflow: nothing remaining to claim")
	}

	for _, m := range e.Milestones {
		m.Released = true
	}
	e.Released = e.Total

	if e.TokenDenom == DefaultDenom {
		b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
		b.SendCoins(runtime.CurrentRealm().Address(), e.Recipient, chain.Coins{{Denom: DefaultDenom, Amount: remaining}})
	}
	return remaining
}

func CancelAndRefund(cur realm, escrowID int64) int64 {
	runtime.AssertOriginCall()

	e := mustGetEscrow(escrowID)
	caller := runtime.PreviousRealm().Address()
	if caller != e.Client {
		panic("vaultflow: only the escrow client can cancel")
	}
	if e.Cancelled || e.Disputed {
		panic("vaultflow: escrow is cancelled or disputed")
	}

	remaining := e.Total - e.Released
	if remaining <= 0 {
		panic("vaultflow: no funds remaining to refund")
	}

	e.Cancelled = true
	e.Refunded = remaining

	if e.TokenDenom == DefaultDenom {
		b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
		b.SendCoins(runtime.CurrentRealm().Address(), e.Client, chain.Coins{{Denom: DefaultDenom, Amount: remaining}})
	}
	return remaining
}

func CreateSplit(cur realm, title string, tokenDenom string, recipientsCSV string, bpsCSV string) int64 {
	runtime.AssertOriginCall()

	title = strings.TrimSpace(title)
	if title == "" {
		panic("vaultflow: split title cannot be empty")
	}
	if strings.TrimSpace(tokenDenom) == "" {
		tokenDenom = DefaultDenom
	}

	addrStrs := strings.Split(recipientsCSV, ",")
	bpsStrs := strings.Split(bpsCSV, ",")
	if len(addrStrs) < 2 || len(addrStrs) != len(bpsStrs) {
		panic("vaultflow: provide at least 2 recipients with matching basis points")
	}

	recs := make([]*SplitRecipient, 0, len(addrStrs))
	var sumBps int64
	for i := range addrStrs {
		a := address(strings.TrimSpace(addrStrs[i]))
		if !a.IsValid() {
			panic("vaultflow: invalid recipient address in split")
		}
		bps, err := strconv.ParseInt(strings.TrimSpace(bpsStrs[i]), 10, 64)
		if err != nil || bps <= 0 {
			panic("vaultflow: basis points must be positive")
		}
		sumBps += bps
		recs = append(recs, &SplitRecipient{Address: a, Bps: bps})
	}

	if sumBps != MaxBps {
		panic(ufmt.Sprintf("vaultflow: basis points must sum to %d (got %d)", MaxBps, sumBps))
	}

	caller := runtime.PreviousRealm().Address()
	nextSplitID++
	s := &RevenueSplit{
		ID:         nextSplitID,
		Title:      title,
		TokenDenom: tokenDenom,
		Creator:    caller,
		Recipients: recs,
	}
	splits.Set(formatID(s.ID), s)
	return s.ID
}

func DistributeSplit(cur realm, splitID int64) int64 {
	runtime.AssertOriginCall()

	s := mustGetSplit(splitID)
	sent := banker.OriginSend()
	amount := sent.AmountOf(DefaultDenom)
	if amount <= 0 {
		panic("vaultflow: must send positive ugnot to distribute")
	}

	b := banker.NewBanker(banker.BankerTypeRealmSend, cur)
	realmAddr := runtime.CurrentRealm().Address()

	var distributed int64
	payouts := make([]int64, len(s.Recipients))
	for i, r := range s.Recipients {
		share := (amount * r.Bps) / MaxBps
		payouts[i] = share
		distributed += share
	}

	if remainder := amount - distributed; remainder > 0 {
		payouts[0] += remainder
	}

	for i, r := range s.Recipients {
		if payouts[i] > 0 {
			b.SendCoins(realmAddr, r.Address, chain.Coins{{Denom: DefaultDenom, Amount: payouts[i]}})
		}
	}

	s.TotalDistributed += amount
	s.TxCount++
	totalVolumeUgnot += amount
	return amount
}

func GetStats() string {
	return ufmt.Sprintf("escrows=%d,splits=%d,volume_ugnot=%d", nextEscrowID, nextSplitID, totalVolumeUgnot)
}

func Render(path string) string {
	var sb strings.Builder
	sb.WriteString("# VaultFlow v3 — Escrow, Arbiter & Revenue Splitter\n\n")
	sb.WriteString(ufmt.Sprintf("**Escrows:** %d | **Revenue Splits:** %d | **Total Volume:** %d ugnot\n\n", nextEscrowID, nextSplitID, totalVolumeUgnot))

	sb.WriteString("## Active Escrows\n\n")
	if escrows.Size() == 0 {
		sb.WriteString("_No escrows created yet._\n\n")
	} else {
		sb.WriteString("| ID | Title | Token | Released / Total | Arbiter | Status |\n")
		sb.WriteString("|---|---|---|---|---|---|\n")
		escrows.Iterate("", "", func(key string, value any) bool {
			e := value.(*Escrow)
			status := "Active"
			if e.Disputed {
				status = "Disputed"
			} else if e.Cancelled {
				status = "Cancelled"
			} else if e.Released == e.Total {
				status = "Completed"
			}
			sb.WriteString(ufmt.Sprintf("| #%d | %s | %s | %d / %d | `%s` | %s |\n",
				e.ID, e.Title, e.TokenDenom, e.Released, e.Total, e.Arbiter, status))
			return false
		})
		sb.WriteString("\n")
	}

	sb.WriteString("## Revenue Splits\n\n")
	if splits.Size() == 0 {
		sb.WriteString("_No revenue splits created yet._\n")
	} else {
		sb.WriteString("| ID | Title | Token | Recipients | Distributed |\n")
		sb.WriteString("|---|---|---|---|---|\n")
		splits.Iterate("", "", func(key string, value any) bool {
			s := value.(*RevenueSplit)
			sb.WriteString(ufmt.Sprintf("| #%d | %s | %s | %d | %d |\n",
				s.ID, s.Title, s.TokenDenom, len(s.Recipients), s.TotalDistributed))
			return false
		})
	}
	return sb.String()
}

func mustGetEscrow(id int64) *Escrow {
	v, ok := escrows.Get(formatID(id))
	if !ok {
		panic("vaultflow: escrow not found")
	}
	return v.(*Escrow)
}

func mustGetSplit(id int64) *RevenueSplit {
	v, ok := splits.Get(formatID(id))
	if !ok {
		panic("vaultflow: split not found")
	}
	return v.(*RevenueSplit)
}

func formatID(id int64) string {
	s := strconv.FormatInt(id, 10)
	for len(s) < 10 {
		s = "0" + s
	}
	return s
}
