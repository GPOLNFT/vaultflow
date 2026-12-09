// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_06_unauthorized_release
package z_06_unauthorized_release

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.IssueCoins(client, chain.Coins{{Denom: vaultflow.Denom, Amount: 1_000_000}})
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")

	testing.SetRealm(testing.NewUserRealm(freelancer))
	testing.SetOriginCaller(freelancer)
	vaultflow.ReleaseMilestone(cross(cur), id, 0)
}

// Error:
// vaultflow: only the escrow client can release milestones
