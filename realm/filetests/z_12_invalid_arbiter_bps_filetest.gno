// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_12_invalid_arbiter_bps
package z_12_invalid_arbiter_bps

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
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	vaultflow.RaiseDispute(cross(cur), id, "Incomplete")

	testing.SetRealm(testing.NewUserRealm(arbiter))
	testing.SetOriginCaller(arbiter)
	vaultflow.ResolveDispute(cross(cur), id, 10001)
}

// Error:
// vaultflow: recipientBps must be between 0 and 10000
