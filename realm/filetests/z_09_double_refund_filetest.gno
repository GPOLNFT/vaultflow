// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_09_double_refund
package z_09_double_refund

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	pkgAddr := chain.PackageAddress("gno.land/r/gpolnft/vaultflow")
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.IssueCoins(pkgAddr, chain.Coins{{Denom: vaultflow.Denom, Amount: 1_000_000}})
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
	vaultflow.CancelAndRefund(cross(cur), id)
	vaultflow.CancelAndRefund(cross(cur), id)
}

// Error:
// vaultflow: escrow is already closed or disputed
